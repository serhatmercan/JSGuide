# Shared Memory and Atomics

Examples: [SharedMemory.js](SharedMemory.js)

## What it is

A worker is a second JavaScript thread with its own variables and its own event loop. Data reaches it in one of three
ways:

| Way | Call | Afterwards |
|---|---|---|
| Copy | `postMessage(aData)` | both sides have their own data |
| Transfer | `postMessage(aData, [aData.buffer])` | only the receiver has it; the sender's buffer is empty (*detached*) |
| Share | `postMessage(aShared)` over a `SharedArrayBuffer` | both sides see the same bytes |

`Atomics` is a set of functions for shared bytes. Each one is indivisible, and all threads agree on their order. With
`wait` and `notify` a thread can also sleep until another one wakes it.

## When to use it

- **Copy** by default. It is simple, and for small messages the cost does not matter.
- **Transfer** for a large buffer that the sender no longer needs: an image, a file, a block of audio.
- **Share** if several threads work on the same large data again and again, or if a message per step is too slow.
- **Not** for waiting work such as requests or file access. The event loop already does that without threads; workers
  help with calculations.

## How it works

`aCells[0]++` is three steps: read, add, write. Two threads can both read 5 and both write 6. `Atomics.add` does the
three steps as one. It returns the old value, like the other functions that change a cell. Only `Atomics.store()`
returns the new one.

To hand over data, write the data first and then a flag:

```js
aShared[1] = iPrice;            // 1. normal write
Atomics.store(aShared, 0, 1);   // 2. flag
Atomics.notify(aShared, 0);     // 3. wake the reader
```

A reader that sees the flag with `Atomics.load` also sees everything written before it. Without `Atomics` there is
no such promise: compilers and processors may change the order, and a loop on a normal read may never end.

`Atomics.wait(aShared, 0, 0)` sleeps only if the cell still holds 0, so a wake-up between the check and the sleep is not
lost. It blocks the whole thread, including its event loop. `Atomics.waitAsync` returns a promise instead.

In a project a worker lives in its own file, loaded with `new Worker(new URL("./worker.js", import.meta.url))`; the
examples send the code as text only to keep one file per topic.

## Trade-offs

- **Messages or shared memory:** messages cannot race. Shared memory is faster for large data, but every access needs a
  rule about who may write and when. Start with messages *(team advice)*.
- **Transfer or share:** a transfer has one owner at any time, so no race is possible, but only one thread can work.
- **One atomic cell or a mutex:** a counter or a flag needs one `Atomics` call. As soon as two cells must change
  together, you need a lock.
- **Only numbers:** shared memory holds bytes. Objects and strings must be encoded, which can cost more than the copy.
- **A new worker or a pool:** starting a worker takes time and memory. For many short tasks keep a few workers alive,
  see [ConcurrencyLimits.md](ConcurrencyLimits.md) for the queue in front of them.

## Common mistakes

- **`Atomics.load` followed by `Atomics.store` as an increment.** Each call is atomic, the pair is not. Use `add` or a
  `compareExchange` loop.
- **Atomic and normal access mixed for the same cell.** If the two race, the guarantees are gone. Keep separate cells
  for flags and data.
- **`wait` without a loop.** `"ok"` means that somebody called `notify`, not that your condition is true. Check it
  again.
- **`wait` on the main thread.** A browser page throws a `TypeError`. Node.js allows it, but then its event loop stands
  still.
- **A lock without `finally`.** After an error nobody unlocks, and the other threads sleep forever. There is no owner
  and no timeout unless you build one.
- **A view in the transfer list.** Only the `ArrayBuffer` can move, not the `Uint8Array` and not a `SharedArrayBuffer`.
- **A view used after the transfer.** Reads give `undefined`, writes are ignored, and there is no error.
- **A small Node.js `Buffer` in a message.** It is a view of a larger pool. The copy contains the whole pool, and a
  transfer fails. Copy the part first: `new Uint8Array(oBuffer)`.

## Performance

Measured on one computer, time until the worker has answered a message of 64 MB. Two series of 7 runs; the table shows
the range of their medians:

| Message on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| copy | 32 to 41 ms | 34 to 38 ms |
| transfer | 0.9 to 1.2 ms | 0.9 to 1.0 ms |
| share | 0.08 to 0.11 ms | 0.07 ms |

On the same computer a new worker needed 21 to 27 ms (Node.js 24) and 9 to 10 ms (Node.js 26) until its first message,
in two series of 9 runs. One `Atomics.add` took 9 to 10 ns and `aCells[0]++` about 2 ns, in two series of 7 runs without
another thread on the same memory.

## Version

- `SharedArrayBuffer` and `Atomics`: ES2017, widely available, in Node.js without a condition.
- In a browser `SharedArrayBuffer` needs HTTPS (or localhost) and *cross-origin isolation*: the page is sent with the
  headers `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` or
  `credentialless`. Resources from other origins then need permission to load. `crossOriginIsolated` tells whether it
  worked.

> ⚠️ **VERSION-DEPENDENT: `Atomics.waitAsync`.** ES2024, Baseline newly available since 2025-11-11. Node.js 24 and 26
> have it.

- `Atomics.pause()`, a hint for short waiting loops: ES2027, Baseline newly available since 2025-04-01.
- `SharedArrayBuffer` with `maxByteLength` and `grow()`: Baseline newly available since 2024-07-09. It never shrinks.

Shared structs with synchronization primitives are a proposal at stage 2 (2026-12-23).

## Sources

- ECMAScript: [Atomics](https://tc39.es/ecma262/#sec-atomics-object),
  [SharedArrayBuffer](https://tc39.es/ecma262/#sec-sharedarraybuffer-objects),
  [agents](https://tc39.es/ecma262/#sec-agents),
  [memory model](https://tc39.es/ecma262/#sec-memory-model)
- HTML Standard: [structured data](https://html.spec.whatwg.org/multipage/structured-data.html),
  [workers](https://html.spec.whatwg.org/multipage/workers.html),
  [agents](https://html.spec.whatwg.org/multipage/webappapis.html#integration-with-the-javascript-agent-formalism),
  [opener and embedder policies](https://html.spec.whatwg.org/multipage/browsers.html#cross-origin-opener-policies)
- MDN:
  [`SharedArrayBuffer`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer),
  [`Atomics`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics),
  [`wait()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/wait),
  [`waitAsync()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/waitAsync),
  [`notify()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/notify),
  [`add()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/add),
  [`compareExchange()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/compareExchange),
  [structured clone](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm),
  [transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects),
  [`crossOriginIsolated`](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)
- Node.js: [`worker_threads`](https://nodejs.org/api/worker_threads.html)
- web.dev: [cross-origin isolation with COOP and COEP](https://web.dev/articles/coop-coep)
- TC39: [finished](https://github.com/tc39/proposals/blob/main/finished-proposals.md) and
  [active proposals](https://github.com/tc39/proposals/blob/main/README.md)

## Related files

- [WebWorkers.md](../05-Browser-Platform/WebWorkers.md): workers in a page, copy and transfer
- [ConcurrencyLimits.md](ConcurrencyLimits.md): races between two `await` in one thread, and pools
- [EventLoop.md](EventLoop.md): what a blocked thread means, and how to split long work
- [Cancellation.md](Cancellation.md): stop work that nobody needs any more
- [Framing.md](../07-Security/Framing.md): what the opener policy does to windows of other origins
