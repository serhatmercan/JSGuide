# The Event Loop of Node.js

Examples: [NodeEventLoop.js](NodeEventLoop.js)

## What it is

The event loop runs all JavaScript of a Node.js process in one thread. In each round it goes through fixed phases, and
each phase has its own queue of callbacks. A second group of threads, the thread pool, does work for which the operating
system has no non-blocking way.

[EventLoop.md](../04-Async-and-Concurrency/EventLoop.md) explains tasks and microtasks, which are the same in browsers.
This chapter is about what Node.js adds, and about a server whose loop is blocked.

## When to use it

- A server answers all requests slowly at the same time, also the simple ones.
- The order of `setImmediate`, `setTimeout` and `process.nextTick` matters.
- File access or DNS becomes slow while the processor is busy with hashes or compression.
- You choose between work in portions, a worker thread and a second process.

## How it works

| Phase | Runs |
|---|---|
| pending callbacks | a few system callbacks that were postponed |
| poll | callbacks for input and output; waits here if there is nothing else to do |
| check | `setImmediate` |
| close callbacks | some `close` events |
| timers | `setTimeout`, `setInterval` that are due |

The loop checks the timers once before the first round. From then on they come after the poll phase.

**Between two callbacks**, whatever the phase, Node.js empties two more queues: first `process.nextTick`, then the
microtasks (promises). They do not belong to a phase, and a chain in them stops the loop.

| Where the code runs | Order |
|---|---|
| top level of a CommonJS script | `nextTick`, then promises |
| top level of an ES module | promises, then `nextTick`, because the module itself runs in a microtask |
| any callback | `nextTick`, then promises |
| callback of a file or network operation | `setImmediate`, then `setTimeout(…, 0)` |
| top level, `setTimeout(…, 0)` and `setImmediate` | not defined |

**The thread pool** has 4 threads by default. These calls share it:

- all asynchronous `fs` functions, except for watching files;
- `dns.lookup()`, which most connections by host name use;
- slow functions of `node:crypto` such as `scrypt`, `pbkdf2` and `generateKeyPair`;
- asynchronous compression with `node:zlib`.

Connections over the network do not need the pool. `UV_THREADPOOL_SIZE` changes the size. Set it before the process
starts; a change inside the program is not guaranteed to work.

## Trade-offs

| Way out of long work | Good for | Price |
|---|---|---|
| limit the input | everything that comes from outside | some requests are refused |
| portions with `setImmediate` | loops over many small items | longer in total, data may change in between |
| worker thread | one long calculation | a copy of the data, a pool to manage |
| more threads in the pool | many waiting file operations, enough processor cores | hashes compete for the same cores |

- **Delay or utilization.** `monitorEventLoopDelay` shows how long requests wait. `eventLoopUtilization` shows how close
  the loop is to its limit, before anybody waits. Watch the 99th percentile of the first and the trend of the second
  *(team advice)*.
- **`setImmediate` or `nextTick`.** Take `setImmediate` to give others a turn, and `queueMicrotask` to run something
  right after the current code. The documentation marks `nextTick` as legacy.

## Common mistakes

- **`…Sync` functions in a request.** `readFileSync`, `scryptSync` or `execFileSync` stop all requests, not only their
  own. They are fine while the program starts, and in scripts. `node --trace-sync-io` finds them for files.
- **`JSON.parse` of a large body.** It is one step that nothing can interrupt, and an `async` function around it changes
  nothing. Limit the size of the body first. The same goes for `JSON.stringify` of a large answer.
- **`await` as a pause.** `await` of a finished value is a microtask, so no request gets a turn. The example measures
  the full delay with it.
- **One `setImmediate` per item.** Many tiny steps cost more than they help. Work for a few milliseconds, then pause.
- **Pool forgotten.** Four logins that calculate a hash at the same time, and reading a template waits, too. It looks
  like a slow disk. See [Passwords.md](../07-Security/Passwords.md).
- **`UV_THREADPOOL_SIZE` set to an empty text.** In the test with both versions this gave a pool with a single thread.
- **An order built on `setTimeout(…, 0)`.** Wait for the event or promise you depend on.
- **The average delay watched.** One block of 400 ms disappears in the mean of a minute. Look at the maximum and the
  percentiles.

## Performance

Measured on one computer with 8 logical processors, median of 5 runs, for the requests median of 15:

| Time on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| `JSON.parse`, 1 MB | 5 ms | 4 ms |
| `JSON.parse`, 10 MB | 41 ms | 38 ms |
| `JSON.parse`, 50 MB | 282 ms | 231 ms |
| small request alone | 0.9 ms | 0.8 ms |
| small request while the server parses 10 MB for another one | 26 ms | 16 ms |

`fs.stat` that starts right after 8 `scrypt` calculations:

| Pool on Windows 11 | `fs.stat`, Node.js 24.24 | `fs.stat`, Node.js 26.15 | all 8 done, Node.js 24.24 | all 8 done, Node.js 26.15 |
|---:|---:|---:|---:|---:|
| 1 | 577 ms | 675 ms | 574 ms | 673 ms |
| 4 (default) | 184 ms | 226 ms | 201 ms | 240 ms |
| 8 | 128 ms | 157 ms | 154 ms | 172 ms |
| 16 | 4 ms | 4 ms | 160 ms | 181 ms |

More threads than processors did not make the calculations faster. They only kept a thread free for the file.

## Version

- Since Node.js 20 the timers run after the poll phase. Older descriptions show them only at the start of the round.
- `eventLoopUtilization` can be imported by name from `node:perf_hooks` since Node.js 24.12 and 25.2. Before, it was
  only a method of `performance`.

## Sources

- Node.js guides: [The event loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick),
  [Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop),
  [Blocking and non-blocking](https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking)
- Node.js, sections read: [`process.nextTick()`](https://nodejs.org/api/process.html#processnexttickcallback-args),
  [`queueMicrotask()` or `nextTick()`](https://nodejs.org/api/process.html#when-to-use-queuemicrotask-vs-processnexttick),
  [timers](https://nodejs.org/api/timers.html),
  [`monitorEventLoopDelay()`](https://nodejs.org/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions),
  [`UV_THREADPOOL_SIZE`](https://nodejs.org/api/cli.html#uv_threadpool_sizesize),
  [`--trace-sync-io`](https://nodejs.org/api/cli.html#--trace-sync-io)

## Related files

- [EventLoop.md](../04-Async-and-Concurrency/EventLoop.md): tasks, microtasks and ways to yield
- [LongTasks.md](../08-Performance-and-Memory/LongTasks.md): the same problem in a page
- [Complexity.md](../08-Performance-and-Memory/Complexity.md): why a loop gets slow with more data
- [RegExpDoS.md](../07-Security/RegExpDoS.md): a pattern that blocks the loop
- [Measuring.md](../08-Performance-and-Memory/Measuring.md): percentiles instead of the mean
- [HttpServer.md](HttpServer.md): a limit for the body
- [WorkerThreads.md](WorkerThreads.md): a long calculation next to the main thread
