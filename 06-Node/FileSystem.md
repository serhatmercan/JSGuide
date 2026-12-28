# Files and Folders

Examples: [FileSystem.js](FileSystem.js)

## What it is

`node:fs/promises` reads, writes and watches files without blocking the event loop. The functions are simple. The
difficult part is that a file is shared: other programs, and other requests of the same program, change it between two
of your calls, and a program can end in the middle of a write.

## When to use it

- **Files** fit settings, exports, uploads, logs and caches: one writer, or complete replacement.
- **A database** fits data that several requests change. Even a small one brings transactions, which files do not have.
- **The `…Sync` functions** fit scripts and the start of a program. In a running server they stop all requests, see
  [NodeEventLoop.md](NodeEventLoop.md).

## How it works

**Each call stands alone.** The calls run in the thread pool, and only `await` gives them an order. Between two calls
anything can happen. Three patterns follow:

| Instead of | Do | Why |
|---|---|---|
| `access()`, then open | open, and handle the error code | the answer is old when you use it |
| check, then create | write with the flag `wx` | the system checks and creates in one step |
| write in place | write a temporary file, then `rename()` | readers see the old or the new content, never a part |

**Writing in place** first empties the file and then fills it. A reader in between gets nothing or a part, and after a
crash the rest is gone. `replaceFile` in the example file avoids both:

1. Create a temporary file with a random name in the *same* folder.
2. Write everything and flush it to the device (`flush: true`).
3. Rename it to the target. On an error, remove the temporary file.

The Node.js documentation does not promise that `rename()` is one single step on every file system. In the test below no
reader ever saw a part.

**Errors** carry a `code` such as `ENOENT`, the `path` and the `syscall`. The message is for people and contains the
full path, so do not send it to a client.

**Paths** in a program have three starting points: the current folder of the user, a configured folder, or the module
itself. For files that belong to the program use `new URL("./file", import.meta.url)`, which most functions accept
directly.

**Watching** gives hints, not a log. Tested on Windows 11, writing one new file and renaming it:

| Step | Events in Node.js 24.24 | Events in Node.js 26.15 |
|---|---|---|
| write `w.tmp` | `rename`, `change` | `rename`, `change`, `change` |
| rename to `w.txt` | `rename` for both names | `rename` for both names |
| write `w.txt` again | `change`, `change` | `change`, `change` |

The number of events may differ from run to run. Linux and macOS were not tested; the documentation names further
differences, for example that a file which is replaced there is no longer watched. So watch the folder, wait until it is
quiet for a moment, and then read the state again:

```js
let oTimer;
for await (const oChange of watch(sFolder, { signal: oSignal })) {
    clearTimeout(oTimer);  // oChange.filename may be null, so do not depend on it
    oTimer = setTimeout(reloadSettings, 100);
}
```

## Trade-offs

| Way to read | Good for | Price |
|---|---|---|
| `readFile` | files whose size you know and limit | the whole file is in memory |
| `readLines()` on a handle | text, line by line | one line can still be huge |
| a stream | large files, copying, sending | more parts that can fail |

- **Temporary file or in place.** Replacing needs space for both versions and creates a new file: a second hard link
  still shows the old content (tested), and special permissions have to be set again. Appending to a log needs no
  replacement.
- **`flush: true`** asks the system to write to the device. Use it for data that nobody can create again. How much it
  costs depends on the device. The measurements here showed no clear difference for 10 KB.
- **A lock file with `wx`** works between processes, but it stays after a crash. And according to the documentation the
  flag may not work on network drives.

## Common mistakes

- **Every error taken as "file is missing".** `catch { return {}; }` also hides a broken file or a missing permission,
  and the next save overwrites it. Accept `ENOENT` only.
- **`await` forgotten between two steps.** `rename` and `stat` that start together run in any order.
- **The same file changed in parallel.** Ten requests that each add 1 to a counter gave less than 10. Use a queue in one
  process, a database for several.
- **`rename()` without another try on Windows.** While another program has the target open, it fails with `EPERM`. A
  virus scanner or a backup may be that program *(team advice)*.
- **Temporary file in `os.tmpdir()`.** It may be on another drive, and `rename()` does not move between drives there.
  Keep it next to the target *(team advice, not tested)*.
- **`fs.watch` taken as reliable.** Events come twice, come without a name, or do not come on network drives and in some
  virtual machines. Read the state again at intervals if a lost change matters.
- **A handle that is never closed.** Use `finally`. The automatic closing by Node.js is only a safety net with a
  warning.
- **`url.pathname` as a path.** Spaces stay `%20`, and Windows gets `/C:/…`. Use `fileURLToPath()`.
- **Names compared as if all systems were equal.** On the test computer `C.TXT` opened `c.txt`. Most Linux systems see
  two files. Keep the name as it was given.
- **Input from outside in a path.** `path.join` does not keep it inside a folder, see
  [Injection.md](../07-Security/Injection.md).

## Performance

One program replaces a file of 4 MB 150 times, another thread reads it all the time or every 20 ms:

| On Windows 11 | Reader | Partial reads, Node.js 24.24 | Partial reads, Node.js 26.15 | Failed writes, 24.24 | Failed writes, 26.15 |
|---|---|---:|---:|---:|---:|
| write in place | all the time | 190 of 198 | 305 of 311 | 0 | 0 |
| | every 20 ms | 60 of 61 | 50 of 52 | 0 | 0 |
| temporary file and `rename()` | all the time | 0 of 407 | 0 of 402 | 92 | 93 |
| | every 20 ms | 0 of 35 | 0 of 30 | 33 | 29 |
| the same with up to 5 new tries | all the time | 0 of 2,464 | 0 of 2,417 | 2 | 1 |
| | every 20 ms | 0 of 54 | 0 of 36 | 0 | 0 |

All failed writes were `EPERM`. This is an extreme case, but it shows both sides: renaming protects the reader, and on
Windows the writer needs patience.

## Version

- `glob()` exists since Node.js 22. `Array.fromAsync` is ES2026.
- `mkdtempDisposable()` exists since Node.js 24.4. It removes its folder by itself when it is used with `await using`,
  from 24.5.0 on also if a closure uses the variable.

> ⚠️ **VERSION-DEPENDENT: `mkstemp()`.** Since Node.js 26.14, experimental (read 2026-12-24). It creates and opens a
> temporary file in one step. Node.js 24 does not have it.

## Sources

- Node.js, sections read: [promises API](https://nodejs.org/api/fs.html#promises-api),
  [order of operations](https://nodejs.org/api/fs.html#ordering-of-callback-and-promise-based-operations),
  [file system flags](https://nodejs.org/api/fs.html#file-system-flags),
  [thread pool](https://nodejs.org/api/fs.html#threadpool-usage),
  [caveats of `fs.watch()`](https://nodejs.org/api/fs.html#caveats),
  [common system errors](https://nodejs.org/api/errors.html#common-system-errors),
  [`path`: Windows and POSIX](https://nodejs.org/api/path.html#windows-vs-posix),
  [`url.fileURLToPath()`](https://nodejs.org/api/url.html#urlfileurltopathurl-options)
- Node.js guide: [Different file systems](https://nodejs.org/en/learn/manipulating-files/working-with-different-filesystems)

## Related files

- [NodeEventLoop.md](NodeEventLoop.md): the thread pool that all file operations share
- [Process.md](Process.md): a process that ends while it writes
- [Injection.md](../07-Security/Injection.md): paths with input from outside
- [NodeStreams.md](NodeStreams.md): large files in portions
- [Sqlite.js](Sqlite.js): transactions, when several changes must happen together
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): `await using` with a file or a temporary folder
- [CommandLine.js](CommandLine.js): data from stdin instead of a file
