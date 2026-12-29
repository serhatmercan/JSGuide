# Process, Exit and Shutdown

Examples: [Process.js](Process.js)

## What it is

`process` is the running program seen from outside: its exit code, its environment variables, and the signals and
messages that it receives. A process ends in one of four ways: nothing is left to do, `process.exit()`, an uncaught
error, or an end from outside. Only the first way lets all running work finish.

## When to use it

Decide about the end of the process when

- a script is part of a pipeline that reads the exit code;
- a server is replaced by a new version while requests are running;
- a program writes files or sends data, and a lost last step matters;
- settings come from outside, and a wrong one should stop the start, not the first request.

A short script needs only one of these: an exit code that is not 0 after a failure.

## How it works

Node.js ends when nothing keeps the event loop busy: no timer, no open connection, no running operation. A waiting
promise alone does not count. The events at the end:

| How it ends | `beforeExit` | `exit` | Exit code |
|---|---|---|---|
| nothing left to do | yes | yes | `process.exitCode`, or 0 |
| `process.exit(code)` | no | yes | `code`, or `process.exitCode` |
| uncaught error, unhandled rejection | no | yes | 1 |
| top-level `await` that never settles | yes | yes | 13 |
| ended from outside by a signal | no | no | none, the parent sees the signal |

Listeners for `exit` run synchronously. What they start for later never runs. Listeners for `beforeExit` can start new
work, and then the process goes on.

**Order of a shutdown.** The reason may be a signal or a message, the steps are the same:

1. Ignore a second request to stop.
2. Start a time limit with `unref()`, so that the limit itself does not hold the process.
3. Take no new work: close the server, stop the timers.
4. Finish what is running.
5. Close databases and other connections. The process then ends by itself.

If the process does not end after step 5, something is still open. The time limit hides that, so log it.

**Signals.** `SIGTERM` is the usual request to stop, `SIGINT` comes from Ctrl+C. Without a listener both end the
process. A listener replaces that, so it has to end the process itself.

| On Windows 11, Node.js 24.24 and 26.15 | Result |
|---|---|
| `oChild.kill("SIGTERM")` or `"SIGINT"` on a child process with a listener | ends at once, the listener does not run |
| `process.kill(process.pid, "SIGTERM")` with a listener | ends at once with code 1, the listener does not run |
| a message over the channel to the parent | the listener runs, the shutdown completes |

Linux and macOS were not tested. According to the documentation, the listener does run there, and a process without one
exits with 128 plus the number of the signal. So test a shutdown on the system where the program runs.

## Trade-offs

| Way to end | Good for | Price |
|---|---|---|
| `process.exitCode = 1` | scripts, the normal case | the process stays alive if something was left open |
| throw an error | states that must not happen | code 1 and a stack trace, no message for users |
| `process.exit(1)` | the time limit of a shutdown, the last resort | running work and unwritten output are lost |

- **End or go on after an unknown error.** Ending costs the requests that are running. Going on risks wrong data in all
  later ones. End the process and let a supervisor start a new one. Expected errors belong into `try` / `catch`, where
  they happen; see [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md).
- **`uncaughtExceptionMonitor` or `uncaughtException`.** The monitor only looks: the process still ends with a stack
  trace. Prefer it for logging. The other one takes over the responsibility for the end.
- **Length of the time limit.** It has to be shorter than the patience of the supervisor, which otherwise ends the
  process without any step *(team advice)*.

## Common mistakes

- **`process.exit()` after `console.log()`.** Output may still be on its way. Whether it gets lost depends on the
  target: writes to a pipe are synchronous on Windows and asynchronous on Linux and macOS, for a terminal it is the
  other way round. In the test on Windows 11, 5 MB through a pipe arrived completely. The same script may lose text on
  Linux.
- **`uncaughtException` used to keep running.** The error left some function halfway. The example shows an account that
  is booked but has the old total, and the exit code is 0 as if nothing had happened.
- **`await` in an `exit` listener.** Nothing after the first `await` is reliable. Send the last log line before, or
  write it synchronously.
- **An error in the last resort.** The process ends with code 7 and the first error is easily overlooked. Keep this
  listener to one or two lines.
- **A shutdown that runs twice.** Ctrl+C twice, or `SIGTERM` and `SIGINT`, start the steps again without a guard.
- **`if (process.env.DEBUG)`.** The text `"false"` is true. Compare with `"true"`, and convert numbers.
- **`process.env` read all over the program.** A missing value then shows up in the middle of a request. Read it once at
  the start, check everything, and pass an object on.
- **Values in the error message.** A wrong connection string may contain the password. Name the variable only.
- **`process.env.X = undefined`.** This stores the text `"undefined"`. Use `delete process.env.X`.

## Version

- All examples use stable features that exist in Node.js 24 and 26. Top-level `await` is ES2022 and needs an ES module;
  in browsers it is Baseline newly available since 2026-09-14.
- Assigning something other than a text, number or boolean to `process.env` is deprecated and may become an error.

> ⚠️ **VERSION-DEPENDENT: `--process-timeout`.** Since Node.js 26.11, stability 1.1 (read 2026-12-24). It ends a process
> after a given time with exit code 124. Node.js 24 does not have it.

## Sources

- Node.js, sections read: [process events](https://nodejs.org/api/process.html#process-events),
  [signal events](https://nodejs.org/api/process.html#signal-events),
  [`process.exit()`](https://nodejs.org/api/process.html#processexitcode),
  [`process.exitCode`](https://nodejs.org/api/process.html#processexitcode-1),
  [`process.env`](https://nodejs.org/api/process.html#processenv),
  [`process.kill()`](https://nodejs.org/api/process.html#processkillpid-signal),
  [a note on process I/O](https://nodejs.org/api/process.html#a-note-on-process-io),
  [exit codes](https://nodejs.org/api/process.html#exit-codes)
- Node.js: [environment variables](https://nodejs.org/api/environment_variables.html),
  [error propagation](https://nodejs.org/api/errors.html#error-propagation-and-interception),
  [`--process-timeout`](https://nodejs.org/api/cli.html#--process-timeoutduration)

## Related files

- [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md): errors in promises, before they become the last resort
- [ErrorHandling.md](../01-Language-Core/ErrorHandling.md): where to catch an error, so that it does not end the process
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): the end of a process at its memory limit
- [Injection.md](../07-Security/Injection.md): input that starts another program
- [HttpServer.md](HttpServer.md): closing connections
- [IntegrationTests.js](../09-Testing/IntegrationTests.js): starting and stopping the real program in a test
- [ESModules.md](../10-Modules-and-Tooling/ESModules.md): top-level `await`, and files that wait for each other
- [ChildProcess.js](ChildProcess.js): the other side, a process that starts and ends another one
- [CommandLine.js](CommandLine.js): arguments, `--env-file`, stdin and stdout
- [Diagnostics.md](Diagnostics.md): warnings, and a report when the process fails
