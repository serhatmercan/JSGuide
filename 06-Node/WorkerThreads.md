# Worker Threads and Cluster

Examples: [WorkerThreads.js](WorkerThreads.js)

## What it is

A worker thread runs JavaScript next to the main thread, with its own event loop and its own heap, but in the same
process. Both sides talk through messages. `cluster` starts several processes that share one port.

## When to use it

- **A worker:** a calculation of more than about 50 ms in a server *(team advice)*, for example parsing, images,
  reports.
- **Not a worker:** waiting for files, databases or other servers. Node.js does that without blocking, and the
  documentation says that workers do not help much there.
- **`cluster`, or several processes behind a proxy:** a server that needs more than one processor core for all its
  requests.
- **A second process:** for foreign programs, code that may crash, or work that needs a memory limit you can rely on.

First look for the simpler way: a better algorithm, a limit for the input, or work in portions, see
[NodeEventLoop.md](NodeEventLoop.md).

## How it works

| | Worker thread | `cluster` process | Child process |
|---|---|---|---|
| Memory | own heap, can share `SharedArrayBuffer` | separate | separate |
| Data | cloned or transferred | JSON; cloned with `serialization: "advanced"` | text; with `fork` like `cluster` |
| Crash | an error ends only the worker; a fatal error ends the process | ends only itself | ends only itself |
| Shares a port | no | yes | no |

**Messages** are cloned as with `structuredClone`: `Map`, `Date` and typed arrays arrive, classes lose their methods,
functions throw `DataCloneError`. With a transfer list the memory moves instead, and the sender keeps an empty buffer.
[SharedMemory.md](../04-Async-and-Concurrency/SharedMemory.md) explains memory that both sides use at the same time.

**The end** comes in three ways: a message with the result, `error` for an uncaught exception or rejection, and `exit`
after everything else. An `exit` without a result is possible, and only `exit` reports it.

**A pool** starts a few workers once and gives them one task after the other. The queue in front of it needs a limit in
a server, otherwise it grows without end. See [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md).

## Trade-offs

- **Size of the pool.** More workers than processor cores do not calculate faster. Leave a core for the main thread, and
  remember that `scrypt` and `zlib` use threads of their own. `os.availableParallelism()` gives a start value *(team
  advice)*.
- **Copy or transfer.** A copy keeps the data on both sides but blocks the sender. A transfer costs almost nothing, but
  works only for `ArrayBuffer` and a few other objects.
- **`cluster` or a manager outside.** `cluster` does not replace dead workers by itself, and sessions in memory are not
  shared. Containers or a service manager solve both for any program *(team advice)*.

## Common mistakes

- **A worker for each request.** Each one costs a start and memory. Under load, hundreds start at the same time. Use a
  pool.
- **Only `message` and `error` handled.** After `process.exit()` or an early end, the promise stays open forever. Listen
  to `exit`, too.
- **`instanceof` with an own error class.** It arrives as `Error`. `name` and own fields such as a code are kept.
- **Large objects sent back and forth.** The clone runs on the main thread and blocks it. Send the path of a file, an
  ID, or a buffer to transfer.
- **A `Buffer` from `Buffer.from()` sent.** Small buffers are views of one shared pool. The whole pool is copied, also
  with bytes of other data in it. Make a copy of its own with `new Uint8Array(oBuffer)`.
- **`resourceLimits` taken as protection.** The example gets `ERR_WORKER_OUT_OF_MEMORY` and goes on. With a loop that
  creates many arrays, the result was different, see below. Use a separate process if the limit matters.
- **`terminate()` in the middle of a write.** It stops at any point, and `finally` does not run. Let the worker finish
  steps that must not be cut.
- **Signals and environment.** Workers get no signals, and `process.env` is a copy.

## Performance

| Median on Windows 11, 8 logical processors | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| start a worker until its first message | 25 ms | 11 ms |
| start and end a Node.js process | 49 ms | 50 ms |
| memory for each idle worker | 11 MB | 8 MB |
| 100 MB copied, until the answer | 59 ms | 65 ms |
| — of it the main thread is blocked | 31 ms | 31 ms |
| 100 MB transferred, until the answer | 1 ms | 2 ms |
| 200,000 small objects copied, until the answer | 103 ms | 120 ms |
| 16 calculations, pool of 1 | 3,631 ms | 3,531 ms |
| 16 calculations, pool of 4 | 1,078 ms | 994 ms |
| 16 calculations, pool of 8 | 584 ms | 709 ms |

Medians of 9 runs for the starts, 7 for the messages and 3 for the calculations; the memory was measured once.

**`resourceLimits` with a tight loop** that creates arrays of 1,000 numbers, 3 runs each on Windows 11:

| Limit | Node.js 24.24 | Node.js 26.15 |
|---|---|---|
| 16 MB | `ERR_WORKER_OUT_OF_MEMORY` 3 times | 2 times; once the worker used 959 MB after 7 s and went on |
| 100 MB | the whole process ended 3 times (`FATAL ERROR`) | 3 times the worker used over 500 MB after 7 s and went on |

**`cluster`**, 40 requests one after the other to 4 processes, one run per version on Windows 11: by default, one
process got all 40. With `cluster.schedulingPolicy = cluster.SCHED_RR`, each got 10. The documentation says that
`SCHED_RR` is the default on all other systems; Linux and macOS were not tested.

## Version

- `worker_threads` is stable. A worker can be used with `await using` since Node.js 24.2, which calls `terminate()`.
  Use 24.5.0 or later: before, the worker went on without an error if a closure used the variable.

> ⚠️ **VERSION-DEPENDENT: `worker_threads.locks` and `postMessageToThread()`.** Experimental in Node.js 24 and 26 (read
> 2026-12-24).

## Sources

- Node.js: [`worker_threads`](https://nodejs.org/api/worker_threads.html) and
  [`cluster`](https://nodejs.org/api/cluster.html) (both complete),
  [`AsyncResource` for a worker pool](https://nodejs.org/api/async_context.html#using-asyncresource-for-a-worker-thread-pool)
- Node.js guide: [Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)

## Related files

- [NodeEventLoop.md](NodeEventLoop.md): how to see that the loop is blocked, and the other thread pool
- [SharedMemory.md](../04-Async-and-Concurrency/SharedMemory.md): `SharedArrayBuffer` and `Atomics`
- [WebWorkers.md](../05-Browser-Platform/WebWorkers.md): workers in a page
- [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md): queues with a limit
- [Process.md](Process.md): exit codes and signals
- [AsyncContext.md](AsyncContext.md): the context of a task in a pool
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): `await using` with a worker
- [ChildProcess.js](ChildProcess.js): a second process, with its own memory and its own exit code
