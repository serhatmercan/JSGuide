# 06 — Node.js

What a program on the server or in the terminal needs from Node.js: the process, its event loop, files and events.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [AsyncContext.js](AsyncContext.js) | `AsyncLocalStorage`: a request ID without passing it on, the context in listeners and queues, `bind` and `snapshot`, `AsyncResource`, `enterWith` against `run` | Node.js | `enterWith` experimental; `Promise.try`, ES2025 | [AsyncContext.md](AsyncContext.md) |
| [Buffers.js](Buffers.js) | encodings, wrong input without an error, a character cut in half, shared memory of `subarray` and `slice`, the pool, `alloc` against `allocUnsafe`, numbers and byte order | Node.js | `allocUnsafe`, Node.js 24.11.1 | — |
| [ChildProcess.js](ChildProcess.js) | `execFile`, `exec` and the shell, `spawn` with streams, exit code and signal, output nobody reads, `env`, a time limit, `AbortSignal`, `fork` with messages, `spawnSync` | Node.js | — | — |
| [CommandLine.js](CommandLine.js) | `parseArgs` and its errors, stdin in a pipe, `readline`, stdout and stderr, exit code, `--env-file` and `loadEnvFile` | Node.js | `--env-file` stable since 24.10 | — |
| [Diagnostics.js](Diagnostics.js) | `diagnostics_channel` and `TracingChannel`, built-in HTTP channels, the diagnostic report and the secrets in it, `debuglog`, warnings with a stack | Node.js | `TracingChannel` experimental in 24, stable in 26; HTTP channels experimental | [Diagnostics.md](Diagnostics.md) |
| [EventEmitter.js](EventEmitter.js) | order of listeners, `error` without a listener, async listeners and `captureRejections`, `once` as a promise, the warning about too many listeners, `EventTarget` | Node.js | — | — |
| [FileSystem.js](FileSystem.js) | error codes, `wx` instead of checking first, lost changes, replacing a file safely, file handles, lines, `glob`, file URLs and paths | Node.js | — | [FileSystem.md](FileSystem.md) |
| [HttpClient.js](HttpClient.js) | connections that `http.Agent` reuses, limits per host, an answer nobody reads, `ECONNRESET` on a reused connection and when to repeat, time limits, differences from `fetch` | Node.js | — | — |
| [HttpServer.js](HttpServer.js) | routes, one place for errors, a body with a size limit, the timeouts, errors after the headers, slow clients and clients that leave, stopping without lost requests | Node.js | `URL.parse`, `ReadableStream.from`, `duplex` | [HttpServer.md](HttpServer.md) |
| [NodeEventLoop.js](NodeEventLoop.js) | phases, `nextTick` against promises, `setImmediate`, a blocked loop and its delay, work in portions, utilization, the thread pool | Node.js | `eventLoopUtilization` | [NodeEventLoop.md](NodeEventLoop.md) |
| [NodeStreams.js](NodeStreams.js) | reading in portions, `pipeline`, `write()` that returns `false` and `drain`, errors with `pipe`, own transforms, characters and lines across chunks, a size limit, web streams | Node.js | — | [NodeStreams.md](NodeStreams.md) |
| [Process.js](Process.js) | exit codes, `exitCode` against `exit()`, `beforeExit` and `exit`, `uncaughtException`, environment variables, graceful shutdown | Node.js | top-level await | [Process.md](Process.md) |
| [Sqlite.js](Sqlite.js) | prepared statements, constraints and `STRICT`, transactions and `await`, types, `Date` and `BigInt`, calls that block the thread | Node.js | `node:sqlite` release candidate; boolean parameters, Node.js 24.21 | — |
| [WorkerThreads.js](WorkerThreads.js) | result, error and exit of a worker, copy and transfer, the buffer pool, a small worker pool, limits for time and memory, `cluster` | Node.js | — | [WorkerThreads.md](WorkerThreads.md) |

Examples that end a process, or depend on its options, start a second Node.js process.

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `—` marks a topic with only a chapter.
- **Version:** the Node.js version or the feature to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is only the example file.

All results come from Windows 11. Where Linux or macOS behave differently, the chapter says so; they were not tested.

Back to the [overview](../README.md#topics-covered).
