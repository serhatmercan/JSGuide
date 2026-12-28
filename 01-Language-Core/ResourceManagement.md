# Resource Management

Examples: [ResourceManagement.js](ResourceManagement.js)

## What it is

A file, a lock, a timer or a connection must be given back, also when something fails. `using` declares a variable whose
value is closed at the end of its block. The object brings the method for it: `[Symbol.dispose]()`, or
`[Symbol.asyncDispose]()` when closing takes time.

## When to use it

- Something is opened and closed in the same block, and the block has several ways out.
- Two or more resources depend on each other. With `finally` each one needs its own `try`.
- A function opens several things and may fail in between: `DisposableStack` with `move()`.

Not for memory: an object that nobody uses disappears by itself, see
[MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md). To stop work that is still running, take a signal, see
[Cancellation.md](../04-Async-and-Concurrency/Cancellation.md).

## How it works

```js
async function copyFile() {
    await using oSource = await open("a.txt");
    await using oTarget = await open("b.txt", "w");
    // work
}   // closes oTarget, waits, closes oSource, waits
```

**The two words `await` differ.** `await open()` waits for the file. `await using` waits at the *end* of the block.

**What is accepted:**

| Value | `using` | `await using` |
|---|---|---|
| `null`, `undefined` | nothing to close | nothing to close, but still one `await` at the end |
| only `Symbol.dispose` | closes | closes; a promise from this method is not awaited |
| only `Symbol.asyncDispose` | `TypeError` | closes and waits |
| anything else, also a promise | `TypeError` | `TypeError` |

The `TypeError` comes at the declaration, and what was opened before is closed. The method is also read there: replacing
it later has no effect.

**Order.** The last one opened is closed first, one after the other. This happens after `return` has calculated its
value, after `break`, and after an error. In `for (using oFile of aFiles)` each turn closes its own.

**Two errors.** If the block fails and closing fails too, you get a `SuppressedError`: `error` is the later one,
`suppressed` the first, usually the reason. With more failures `suppressed` is itself a `SuppressedError`. `finally`
keeps only the second error. If only closing fails, you get that error unchanged.

**`DisposableStack`** collects what must be closed. It has a `[Symbol.dispose]()` itself, so it works with `using`.

| Method | For |
|---|---|
| `use(oResource)` | an object with the method |
| `adopt(xValue, close)` | a value without it, such as a handle or an `AbortController` |
| `defer(run)` | a step without a value |
| `move()` | hands everything to a new stack and finishes the old one, nothing is closed |

`move()` belongs directly before `return`. Until then an error closes everything, after it the caller is responsible.
`AsyncDisposableStack` does the same for both kinds, and `disposeAsync()` waits.

**Which Node.js objects have it.** Tested with 24.0, 24.24 and 26.15. All rows without a version are in 24.0 too:

| Object | Method | What it does |
|---|---|---|
| `FileHandle` | async | closes the file |
| `fs.Dir`, from 24.1 | both | closes the folder handle |
| `mkdtempDisposable()`, from 24.4; the `Sync` form has the other method | async | removes the folder and its content |
| `setTimeout()`, `setImmediate()` | sync | clears the timer |
| servers of `http`, `http2` and `net` | async | stops new connections and waits for the open ones |
| Node.js streams, also a socket | async | destroys the stream, unwritten data is lost |
| `ChildProcess` | sync | sends `SIGTERM`, does not wait for the end |
| `Worker`, from 24.2 | async | ends the thread |
| `readline` interface, `DatabaseSync` | sync | closes it |
| generators and other iterators | sync | calls `return()`; async generators have the async method |

A file watcher, an `AbortController` and a reader of a web stream have none: use `adopt()`.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| `using` | short, right order, both errors | needs 24.5 or a new browser; closing is invisible in the code |
| `try` with `finally` | works everywhere, visible | one level for each resource, hides the first error |
| a callback, `withFile(run)` | the caller cannot forget it | one more function level, no early `return` from outside |

- **Own class or `adopt()`:** a class that opens something should have the method. For one foreign value, `adopt()` is
  enough *(team advice)*.
- **Keep a `close()` too:** name it, and let `[Symbol.dispose]()` call it. It should accept a second call
  *(team advice)*.

## Common mistakes

- **`const` instead of `using`.** Valid code, and nothing is closed. Nothing warns you, so a review must find it.
- **Returning the resource.** The caller gets a closed object. Return it from a `const`, or use `move()`.
- **`return readAll(oFile)` without `await`** in an `async` function. The file closes while the reading still runs.
- **`using oFile = open(…)`.** The value is a promise: `TypeError`. The opened file then has no owner.
- **`await using` with a write stream.** It destroys the stream. Call `end()` and wait for `finished()` first.
- **`using` directly in a `case`.** `SyntaxError`. Put braces around the content of the `case`.
- **Destructuring.** `using { path } = …` is not allowed. Declare the resource first, then take the fields.
- **At the top of a classic script.** Not allowed. A module and a CommonJS file are fine; there it closes when the file
  has run, not when the program ends.

## Version

> ⚠️ **VERSION-DEPENDENT: `using`, `await using`, `DisposableStack`.** ES2027, Baseline newly available since 2026-12-14
> (read 2026-12-28). Use Node.js 24.5.0 or later. In 24.0 to 24.4 a closure that uses the variable keeps the resource
> open, without an error. These versions also accept `using` directly in a `case`.

- Statements of `node:sqlite` have the method in 24.24 and 26.15, but not in 24.12. The documentation names 26.8, the
  changelog 24.22.

## Sources

- ECMAScript: [DisposeResources](https://tc39.es/ecma262/#sec-disposeresources), [GetDisposeMethod](https://tc39.es/ecma262/#sec-getdisposemethod)
- MDN: [Resource management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Resource_management), [`using`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using), [`await using`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/await_using), [`DisposableStack`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/DisposableStack), [`move()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/DisposableStack/move), [`AsyncDisposableStack`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AsyncDisposableStack), [`SuppressedError`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SuppressedError)
- V8: [Explicit resource management](https://v8.dev/features/explicit-resource-management)
- Node.js: [`fs`](https://nodejs.org/api/fs.html#filehandlesymbolasyncdispose), [`http`](https://nodejs.org/api/http.html#serversymbolasyncdispose), [`stream`](https://nodejs.org/api/stream.html#writablesymbolasyncdispose), [`child_process`](https://nodejs.org/api/child_process.html#subprocesssymboldispose), [`worker_threads`](https://nodejs.org/api/worker_threads.html#workersymbolasyncdispose), [`timers`](https://nodejs.org/api/timers.html#timeoutsymboldispose), [`sqlite`](https://nodejs.org/api/sqlite.html#statementsymboldispose) (the methods named here)
- Baseline: web-features data 3.51.0 (read 2026-12-28)

## Related files

- [ErrorHandling.md](ErrorHandling.md): `finally` and hidden errors
- [Symbols.js](../03-Functions-and-Patterns/Symbols.js): how a symbol gives an object a language feature
- [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md): `return await` in a `try` block
- [WeakReferences.md](../08-Performance-and-Memory/WeakReferences.md): why the garbage collector closes nothing in time
- [FileSystem.md](../06-Node/FileSystem.md), [WorkerThreads.md](../06-Node/WorkerThreads.md): files and threads
