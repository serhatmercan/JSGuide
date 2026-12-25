# Node.js Permissions

Examples: [NodePermissions.js](NodePermissions.js)

## What it is

With the option `--permission`, Node.js refuses to read or write files, to start processes and to do some other things,
unless another option allows it. The refused call throws an error with the code `ERR_ACCESS_DENIED`.

**It does not protect against malicious code.** The Node.js documentation calls it a seat belt: it stops trusted code
from doing something by mistake. Code that wants to get out finds a way, and Node.js does not treat this as a security
hole in itself. Foreign code needs a border outside of Node.js: a container, a virtual machine or another user of the
operating system.

## When to use it

- A script works on one folder and must never touch another one: a build step, a clean-up job, an import.
- A service has a path error like in [Injection.md](Injection.md). The allowed folder is then a second line behind the
  check in the code.
- You want to know what a program touches: use the audit mode.

Do not use it to run plugins, uploads or packages that you do not trust.

## How it works

| Option | Allows | What it does not stop |
|---|---|---|
| `--permission` alone | only the start file | environment variables, memory and CPU time; in Node.js 24 also the network |
| `--allow-fs-read=<path>` | reading this file or folder | links in the folder that lead out of it; files that are already open |
| `--allow-fs-write=<path>` | writing there | the same; overwriting everything in the folder |
| `--allow-net` (Node.js 26) | the whole network | any address: there is no list of hosts |
| `--allow-child-process` | starting programs | everything that the other program does |
| `--allow-worker` | worker threads | a worker with its own `execArgv`, which has no limits |
| `--allow-addons`, `--allow-wasi`, `--allow-inspector` | native code, WASI, debugger | native code works outside of all checks |

- **Paths:** use the option once per path. An existing folder includes everything below it. Everything after a `*` is
  ignored, so `/data/*/public` allows all of `/data/`.
- **Asking:** `process.permission.has("fs.read", sPath)` answers with `true` or `false`. Without `--permission` the
  object does not exist.
- **Giving back:** `process.permission.drop("fs.read", sPath)` removes a permission for the rest of the process. The
  path must be the one from the option. What is already open stays open.
- **Audit:** `--permission-audit` refuses nothing and publishes each missing permission on a [diagnostics
  channel](../06-Node/Diagnostics.md), for example `node:permission-model:fs`. With `--permission` at the same time, the
  calls are refused.
- **Child processes:** Node.js passes the options on to a child that is Node.js too, through `NODE_OPTIONS`. Any other
  program has all rights of the user.

A good order for an existing program: run its tests with the audit mode, write down the paths, start it with
`--permission` and only these paths.

## Trade-offs

- **`--permission` or a container:** the option needs no other tool and works on every developer computer. The container
  also limits programs that are not Node.js, the network and the memory. They work well together: the container is the
  border, the option finds mistakes early.
- **`--permission` or a user of the operating system with few rights:** the rights of the user cannot be avoided from
  JavaScript. For a server, start there.
- **Narrow or wide paths:** each package may read its own files, so a narrow list breaks after an update. The folder of
  the program for reading and one data folder for writing is a good start *(team advice)*.
- **`drop()` after the start:** it helps when the program reads its configuration once. It does not replace the options.

## Common mistakes

- **Used as a sandbox.** With `--allow-worker`, one line of code is enough to read every file. The example shows it.
- **Everything allowed to get rid of an error.** `--allow-fs-read=*` with `--allow-child-process` leaves almost nothing
  of the protection.
- **A star in the middle of a path.** It opens the whole folder before it.
- **Links in the allowed folder.** Node.js follows them. Check the folder, above all if users can write into it.
- **Secrets in the environment.** They stay readable. The same is true for a file that `--env-file` reads: Node.js opens
  it before the permission model starts.
- **`node:sqlite` forgotten.** The permission for files is for `node:fs`. In an own test, Node.js 24.24 created a
  database in a folder that was not allowed, Node.js 26.15 refused it.
- **Network taken for closed.** Node.js 24 has no option for it: connections work also with `--permission`.
- **Error swallowed.** A `try` with an empty `catch` around a file access hides `ERR_ACCESS_DENIED`. Log the fields
  `permission` and `resource` of the error.

## Version

- `--permission` with the options for files is stable since Node.js 22.13. The older name was
  `--experimental-permission`.

> ⚠️ **VERSION-DEPENDENT: `--permission-audit` and `process.permission.drop()`.** Since Node.js 24.20. The example file
> needs this version. `drop()` is in active development (stability 1.1, read 2026-12-25).

> ⚠️ **VERSION-DEPENDENT: `--allow-net`.** Not in Node.js 24, which does not limit the network. In Node.js 26 the
> network is closed with `--permission`, so a server needs this option after the update.

> ⚠️ **VERSION-DEPENDENT: the other `--allow-…` options.** Active development (stability 1.1), `--allow-inspector` early
> development (1.0), read 2026-12-25. Child processes get the options since Node.js 24.4.

Security updates of Node.js 24 have closed several holes in this model. Keep the version current.

## Sources

- Node.js: [Permissions](https://nodejs.org/api/permissions.html) (complete)
- Node.js, sections read: [`--permission`](https://nodejs.org/api/cli.html#--permission),
  [`--permission-audit`](https://nodejs.org/api/cli.html#--permission-audit) and the `--allow-…` options on that page,
  [`process.permission`](https://nodejs.org/api/process.html#processpermission)

## Related files

- [Injection.md](Injection.md): paths that come from outside
- [SupplyChain.md](SupplyChain.md): packages, whose code runs with all your rights
- [PrototypePollution.md](PrototypePollution.md): another option for the start, `--disable-proto`
- [ChildProcess.js](../06-Node/ChildProcess.js), [WorkerThreads.md](../06-Node/WorkerThreads.md): what
  `--allow-child-process` and `--allow-worker` open
- [Diagnostics.md](../06-Node/Diagnostics.md): the channel that the audit mode uses
