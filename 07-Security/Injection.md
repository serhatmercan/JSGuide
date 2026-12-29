# Injection

Examples: [Injection.js](Injection.js)

## What it is

A program builds a text for an interpreter (a shell, a database, the file system, the JavaScript engine) and puts
outside data into it. The interpreter cannot tell which part you wrote, so the data can change the *structure* of the
command. The basic defence is always the same: send the structure and the data separately. In a web page the same
problem is called [XSS](XSS.md).

## When to use it

Look for this problem in every place where a string with outside data goes to:

- `exec()`, `execSync()`, or `spawn()` and `execFile()` with `shell: true`
- an SQL text built with `+` or a template literal
- a file function, `import()` or `require()` with a name from outside
- `eval()`, `new Function()`, `setTimeout()` with a string (browser), or `node:vm`

"Outside" includes values from your own database: someone has entered them there.

## How it works

| Interpreter | Defence | What it does not stop |
|---|---|---|
| Shell | `execFile()` with a list of arguments, no shell | an input that the program reads as an option |
| Program options | `--` before the input, or a fixed list of values | harmful, but valid values; programs that do not know `--` |
| File path | resolve links, check with `path.relative()`, open the resolved path | a folder on the way that is replaced between the check and the opening |
| SQL value | placeholder `?` | a user who reads data of others with a valid ID: check the rights too |
| SQL name, sort direction | choose from a fixed list | a listed column that this user may not see |
| Query object | check the type (`typeof xID === "string"`) before the query | a text that is valid, but belongs to another user |
| JavaScript code | do not run it; `JSON.parse()` for data | wrong values: check the type and the range |

- **Shell:** `exec()` gives the whole text to `/bin/sh` or `cmd.exe`. `execFile()` starts the program directly and gives
  it the arguments as a list, so `&&` has no meaning.
- **File path:** `realpath()` gives the path without links. Open exactly this path. If you check it and then open the
  original one, a link that changes in between leads out again. One gap stays: a real folder on the way can be replaced
  by a link in the same moment. The file functions of Node.js have no option "only below this folder", so nobody else
  may write there *(own test)*.
- **SQL:** `prepare()` compiles the statement before the value is there. The value can no longer become a condition.
- **`node:vm`** separates global variables, not rights. An object that you pass in can lead back to your program. The
  Node.js documentation says not to use it for untrusted code.

## Trade-offs

- **Program or library:** a library function (`fs.rm()` instead of `rm`) has no command line that can go wrong, and it
  works on each system. Start a program only if there is no such function.
- **Fixed list or check of the input:** a fixed list (`Map`) is the strongest solution, because outside data only
  selects. A check with a pattern is needed for free values, but it is easy to get wrong.
- **File name from the user or own ID:** save files under an ID that you create, and keep the original name in
  the database. Then there is no path to check.
- **Query builder or ORM *(third-party)*:** it binds values for you. Its functions for raw SQL have the same problem
  as before.
- **A second layer:** a database user with few rights and [`--permission`](NodePermissions.md) limit the damage. They
  do not remove the mistake.

## Common mistakes

- **Escaping by hand.** Replacing quotes misses other rules of the interpreter, and `cmd.exe` has rules different from
  `sh`. Separate the data instead.
- **`shell: true` added "because it did not work on Windows".** `.bat` and `.cmd` files need a shell there, and with it
  the problem is back. Start the real program, for example `process.execPath` with a script.
- **`path.join()` as protection.** It resolves `..` and leaves the folder. `path.resolve()` even drops the folder if
  the input is an absolute path.
- **`startsWith(sFolder)`.** `/srv/files-old` starts with `/srv/files`.
- **`../` removed from the input.** What is left can form a new `../`, and absolute paths are not covered. Check the
  result, not the input.
- **Placeholder in quotes** (`'?'`). Then it is a text with a question mark, not a placeholder.
- **Placeholder for a column name.** The database sorts by a constant text: no error, but a wrong order.
- **Input check instead of placeholders.** `O'Brien` is a valid name. Checks and placeholders have different tasks.
- **"No SQL, so no injection".** A query parser that builds nested objects, such as `qs` *(third-party)*, turns
  `id[$ne]=1` into `{ id: { $ne: "1" } }`. A database with query objects reads `$ne` as "not equal" and returns all
  other records. A JSON body can contain such an object too. Check that the value is a text.
- **Error text sent to the user.** Messages of the database or the shell can show the structure to an attacker. Log
  them, and send a neutral text.

## Version

> ⚠️ **VERSION-DEPENDENT: `node:sqlite`.** Stability 1.2 (release candidate), so details can still change. The class
> `DatabaseSync` is called `Database` since Node.js 26.11. The old name still works and is the only one in 24.

- An argument list together with `shell: true` is deprecated and prints a warning since Node.js 24 (DEP0190), because
  the arguments are only joined with spaces.
- `createTagStore()`: Node.js 24.9.

## Sources

- Node.js:
  [`child_process.exec()`](https://nodejs.org/api/child_process.html#child_processexeccommand-options-callback),
  [`child_process.execFile()`](https://nodejs.org/api/child_process.html#child_processexecfilefile-args-options-callback),
  [`path.relative()`](https://nodejs.org/api/path.html#pathrelativefrom-to),
  [SQLite](https://nodejs.org/api/sqlite.html), [`node:vm`](https://nodejs.org/api/vm.html),
  [Deprecated APIs](https://nodejs.org/api/deprecations.html),
  [Security best practices](https://nodejs.org/en/learn/getting-started/security-best-practices)
- OWASP (read 2026-12-23):
  [OS Command Injection Defense](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html),
  [SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html),
  [Path Traversal Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Path_Traversal_Prevention_Cheat_Sheet.html),
  [NoSQL Security](https://cheatsheetseries.owasp.org/cheatsheets/NoSQL_Security_Cheat_Sheet.html),
  [Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Injection_Prevention_Cheat_Sheet.html),
  [Node.js Security](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html)

## Related files

- [XSS.md](XSS.md): the same problem in HTML
- [Forms.js](../05-Browser-Platform/Forms.js): checks in the page help the user, they protect nothing
- [ChildProcess.js](../06-Node/ChildProcess.js): all ways to start a program
- [ESModules.js](../10-Modules-and-Tooling/ESModules.js): `import()` with a name from a fixed list
- [Sqlite.js](../06-Node/Sqlite.js): transactions, types and constraints
- [RuntimeValidation.md](../11-TypeScript-Interop/RuntimeValidation.md): the form of the input, no replacement for this
