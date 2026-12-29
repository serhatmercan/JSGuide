# 04 — Async and Concurrency

The event loop, promises, their combinators, errors, cancellation, concurrency limits, retries, async iteration, web streams, shared memory and timers.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [AsyncErrors.js](AsyncErrors.js) | `try` / `catch` with `await`, `finally`, `cause`, loops, unhandled rejections | Node.js | — | [AsyncErrors.md](AsyncErrors.md) |
| [AsyncIteration.js](AsyncIteration.js) | `for await...of`, async generators, cleanup, `Array.fromAsync`, `events.on`, timers | Node.js | ES2026 | [AsyncIteration.md](AsyncIteration.md) |
| [Cancellation.js](Cancellation.js) | `AbortController`, `AbortSignal.timeout` / `any`, abortable functions, latest wins | Node.js, browser | — | [Cancellation.md](Cancellation.md) |
| [ConcurrencyLimits.js](ConcurrencyLimits.js) | batches, worker pool, limiter (semaphore), mutex, errors in a pool, deadlock, retry with backoff | Node.js | — | [ConcurrencyLimits.md](ConcurrencyLimits.md) |
| [EventLoop.js](EventLoop.js) | order of tasks and microtasks, `await`, `queueMicrotask`, splitting long work | Node.js, browser | — | [EventLoop.md](EventLoop.md) |
| [Promise.js](Promise.js) | `Promise`, `async` / `await`, `Promise.all` / `allSettled` / `race`; for Node.js see `PromiseCombinators.js` | Browser | — | — |
| [PromiseCombinators.js](PromiseCombinators.js) | `Promise.all` / `allSettled` / `any` / `race`, `Promise.try`, `Promise.withResolvers` | Node.js | ES2025 | [PromiseCombinators.md](PromiseCombinators.md) |
| [SharedMemory.js](SharedMemory.js) | copy, transfer or share with a worker, `SharedArrayBuffer`, `Atomics`, wait and notify, mutex | Node.js | ES2024 | [SharedMemory.md](SharedMemory.md) |
| [Time.js](Time.js) | `setTimeout`, `setInterval` and how to clear them | Node.js, stops | — | — |
| [WebStreams.js](WebStreams.js) | `ReadableStream`, `WritableStream`, `TransformStream`, backpressure, `pipeTo`, `tee`, text and gzip | Node.js, browser | — | [WebStreams.md](WebStreams.md) |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Node.js, browser` means checked in both, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

`Promise.js` uses `document` and the Geolocation API. `Time.js` calls `alert`, which exists only in a browser, so Node.js stops with exit code 1.

Back to the [overview](../README.md#topics-covered).
