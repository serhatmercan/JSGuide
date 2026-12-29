# Diagnostics

Examples: [Diagnostics.js](Diagnostics.js)

## What it is

Four tools that Node.js brings along to find out what a running program does. They need no debugger and no package:

- **Diagnostics channel:** code publishes a message under a name, other code listens to that name.
- **Diagnostic report:** the state of the process as JSON: stacks, memory, open connections, system.
- **`util.debuglog`:** messages that stay silent until an environment variable switches them on.
- **Process warnings:** hints from Node.js, from packages and from your own code, as an event with a stack.

## When to use it

| Question | Tool |
|---|---|
| How long do requests take, and which ones fail? | channel |
| Why did the process end, or why does it hang? | report |
| What does this part of the program do, only on my computer or only today? | `debuglog` |
| Who still calls the old function? | `util.deprecate` and `--trace-deprecation` |
| Which function needs the time, what fills the memory? | none of these: see [Profiling.md](../08-Performance-and-Memory/Profiling.md) |

They do not replace the log of the application. What the business needs to know belongs there.

## How it works

**Channels.** The sender and the listener share only the name, for example `shop:order:saved`. `publish()` calls the
listeners at once and one after the other, in the same call. An error in a listener does not come back to the sender: it
becomes an `uncaughtException`, and that ends the process.

A `TracingChannel` is a set of five channels for one action. All events of one call get the same object, so a listener
can store the start time there:

| Event | When |
|---|---|
| `start`, `end` | around the synchronous part |
| `asyncStart`, `asyncEnd` | the promise or the callback has a result |
| `error` | the action failed, at once or later |

Node.js publishes on channels of its own, for example `http.server.request.start` and `http.server.response.finish`. A
tool that measures requests can listen there and does not need to replace functions of `node:http`.

**Report.** `process.report.getReport()` returns it as an object, `writeReport()` writes a file. With
`--report-uncaught-exception`, `--report-on-fatalerror` and `--report-on-signal` Node.js writes the file by itself. The
signal does not work on Windows.

**What must not leave the server.** A report is made for the person who operates the process, and it says a lot:

| Part of the report | What can be in it | How to leave it out |
|---|---|---|
| `environmentVariables` | passwords, tokens, connection strings | `--report-exclude-env` |
| `header.networkInterfaces`, `libuv` | the internal network, the other side of each connection | `--report-exclude-network`; IP addresses and ports in `libuv` stay |
| `header.commandLine` | a token that was passed as an argument | no option: do not pass secrets as arguments |
| `javascriptStack.errorProperties` | every property that your code put on the error | no option: keep requests and tokens off errors |
| `header.cwd`, `header.host`, `sharedObjects`, stacks | user names, folders, computer names | no option: choose the fields yourself |

So never send a full report to a browser or into a public ticket. Copy the few fields that you need into a new object.

**Warnings.** `process.emitWarning()` creates the event `warning`. The event always has the stack. The text on stderr
has it only with `--trace-warnings` or `--trace-deprecation`.

## Trade-offs

- **Channel or `EventEmitter`:** an emitter belongs to an object, and you need that object to listen. A channel belongs
  to the whole process and needs only the name. Use channels to watch, not to control the program *(team advice)*.
- **Full or small report:** the environment often explains a crash, but it is the most dangerous part. Leave it out by
  default and log the few harmless settings at the start *(team advice)*.
- **`debuglog` or a log package:** `debuglog` has no levels, no JSON and no target except stderr. For a library this is
  enough and adds no dependency.
- **`--throw-deprecation`:** good in the test run, because an old call fails there. In production it turns a hint into
  an outage.

## Common mistakes

- **Whole messages in the log.** The message of an HTTP channel is the real request, with cookies and `Authorization`.
- **A listener that throws or takes long.** It runs inside the request. Catch errors, collect the values, send them
  later.
- **Message built for nobody.** Ask `hasSubscribers` first when the message costs time. The same is true for `debuglog`:
  the arguments are built also when the log is off, so ask `enabled`.
- **Report in the current folder.** That is the default. Set `--report-directory` to a folder that no web server shows,
  and delete old files.
- **`getReport()` as a health check.** It stops the thread each time, see below.
- **`--no-warnings` in the start script.** It also hides the next warning, which nobody has read. Use
  `--disable-warning` with one code.
- **`NODE_DEBUG=http` in production.** Node.js then prints its own steps to stderr, and warns itself that this can show
  passwords and tokens.

## Performance

Measured on one computer with 8 logical processors, median of 15 runs with 1,000,000 calls, reports median of 21:

| Time on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| channel without a listener, with `hasSubscribers` | 1 ns | 1 ns |
| channel with one small listener | 17 ns | 18 ns |
| `debuglog` that is off | 4 ns | 5 ns |
| `getReport()` | 46 ms | 47 ms |
| `getReport()` without environment and network | 41 ms | 42 ms |

During a report no other request gets an answer. The options make it safer, not much faster.

## Version

- The report, `debuglog` and named channels are stable in Node.js 24 and 26. `--report-exclude-env` exists since 22.13.

> ⚠️ **VERSION-DEPENDENT: `TracingChannel`.** Experimental in Node.js 24, stable in 26 (read 2026-12-25). `runStores()`
> and `bindStore()`, which connect a channel with `AsyncLocalStorage`, are experimental in both.

> ⚠️ **VERSION-DEPENDENT: built-in channels.** The channels of `http`, `net`, `child_process` and other modules are
> experimental (stability 1, read 2026-12-25). Names and messages may change, so test them after an update.

## Sources

- Node.js: [Diagnostics Channel](https://nodejs.org/api/diagnostics_channel.html) (complete),
  [Diagnostic report](https://nodejs.org/api/report.html) (complete)
- Node.js, sections read: [`util.debuglog()`](https://nodejs.org/api/util.html#utildebuglogsection-callback),
  [`util.deprecate()`](https://nodejs.org/api/util.html#utildeprecatefn-msg-code-options),
  [event `warning`](https://nodejs.org/api/process.html#event-warning),
  [`process.emitWarning()`](https://nodejs.org/api/process.html#processemitwarningwarning-options),
  [`process.report`](https://nodejs.org/api/process.html#processreport),
  [`--disable-warning`](https://nodejs.org/api/cli.html#--disable-warningcode-or-type) and the options for warnings and
  reports on the same page

## Related files

- [Process.md](Process.md): `uncaughtException` and the end of a process
- [AsyncContext.md](AsyncContext.md): the request ID that belongs to each message
- [SourceMaps.js](../10-Modules-and-Tooling/SourceMaps.js): stacks of built code that name the source
- [EventEmitter.js](EventEmitter.js): the warning about too many listeners
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): heap snapshots, when the report shows too much memory
