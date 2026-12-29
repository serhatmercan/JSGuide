# Web Workers

Examples: [WebWorkers.js](WebWorkers.js)

## What it is

A worker runs JavaScript in a thread of its own, next to the page. It has its own event loop and its own global object,
but no document. Page and worker share no variables. They send messages, and each message is a copy or a transfer.

## When to use it

- **A calculation that is long as a whole** and needs no DOM: parsing a large file, searching, images, encryption.
- **Not for waiting.** `fetch()`, timers and IndexedDB do not block the page.
- **Not for many tiny tasks.** The messages can cost more than the work.
- First look at the simpler ways: less work, a better algorithm, or portions, see
  [LongTasks.md](../08-Performance-and-Memory/LongTasks.md). Portions are enough if the work needs the DOM or can stop
  early.

## How it works

```js
const oWorker = new Worker(new URL("./report.js", import.meta.url), { type: "module" });

oWorker.addEventListener("message", (oEvent) => showReport(oEvent.data));
oWorker.addEventListener("error", (oEvent) => showProblem(`report.js: ${oEvent.message}`));
oWorker.postMessage({ ID: 1, Task: "report", Data: oBuffer }, [oBuffer]);  // the buffer moves
```

**Messages have no answer by themselves.** Give each request an ID and keep a `Map` of open promises. Reject all of them
when the worker fails or ends, otherwise the page waits forever. For the same reason refuse a call after that: a
terminated worker takes the message without an error, and nobody answers.

**What arrives.** A copy is made as with `structuredClone()`. Objects in the transfer list move, and an `ArrayBuffer` is
empty afterwards.

**Errors** reach the page in different ways:

| In the worker | In the page |
|---|---|
| an exception in a listener | `error` with a message; the worker goes on |
| an unhandled rejection | nothing |
| the file is missing | `error` without a message |
| a message that cannot be read on the other side | `messageerror` there |
| a function or an element in the message | `DataCloneError` at once, at the sender |

**The end.** `terminate()` stops the worker at any point, `finally` does not run. `close()` inside the worker lets the
current code and its microtasks finish, but no timer or message after that.

**A shared worker** belongs to all tabs of one origin. Each connection gets a port. It lives as long as a page is
connected.

## Trade-offs

- **Portions or a worker:** portions stay simple and can touch the page, but they use its thread. A worker leaves the
  page free, and costs a second file, messages and error handling.
- **Copy or transfer:** a copy blocks the sender while it is made. A transfer costs almost nothing, but the sender loses
  the data, and only buffers, streams, ports and a few others can move.
- **One worker or several:** one is enough to keep the page usable. More are faster only if the work can be divided, and
  not beyond the number of processor cores.
- **Shared worker or `BroadcastChannel`:** a shared worker holds one state or one connection for all tabs. If the tabs
  only tell each other something, a channel is simpler, see [CrossContext.js](CrossContext.js).

## Common mistakes

- **A worker for each click.** Each one is loaded, started and kept in memory. Keep one and use it again.
- **A worker that never ends.** The browser may end one that has nothing to do and that nobody can reach. Do not rely on
  it: call `terminate()` when the part of the page goes away.
- **A large object with every message.** The page is blocked while the copy is made. Send it once and keep it in the
  worker, send only the change, or transfer a buffer.
- **Only `error` handled.** An `async` listener that fails tells the page nothing. Catch inside and send the error as an
  answer, or throw it again in `unhandledrejection`.
- **Blob URLs that are not freed.** The text stays in memory until `revokeObjectURL()` or the end of the page. For a
  worker you can call it right after the constructor.
- **A worker file from another origin.** The constructor refuses it. The file must come from your own origin.
- **An address from the user.** The worker runs the code with the rights of your page. Limit it with the directive
  `worker-src`; how to send such a policy is in [ContentSecurityPolicy.md](../07-Security/ContentSecurityPolicy.md).
- **`port.addEventListener()` without `start()`.** The messages wait. `onmessage` starts the port by itself.

## Performance

| Compared | Chrome 159 | Edge 159 | Firefox 162 |
|---|---:|---:|---:|
| start until the first message : one message and its answer | about 180 : 1 | about 210 : 1 | about 270 : 1 |
| 50 MB copied : 50 MB transferred, until the answer | about 60 : 1 | about 50 : 1 | too fast for the clock |
| page blocked by sending 100,000 objects : adding them up in the page | about 20 : 1 | about 20 : 1 | about 20 : 1 |

Conditions: Windows 11, 8 logical processors, browsers without a window, the worker from a Blob URL, so without the time
to load a file. Medians of 15 starts, 11 buffers and 9 lists; the message is the average of 2,000. The mean of two runs,
2026-12-28. Another computer gives other numbers; take only the size of the differences.

**What follows:** the start hardly matters once, but it does for every click. A transfer is nearly free. And a sum over
a list does not belong in a worker, because sending the list costs more than the sum.

## Version

- Workers are widely available, with `type: "module"` since 2025-12-06.

> ⚠️ **VERSION-DEPENDENT: `SharedWorker`.** Baseline newly available since 2026-05-05 (Chrome for Android was the last).

- **Browsers differ:** the message of an `error` event begins with "Uncaught" in Chrome and Edge 159, not in Firefox
  162. An error in a shared worker reached the page as an `error` event only in Firefox 162 (own test).

## Sources

- HTML Standard: [Web workers](https://html.spec.whatwg.org/multipage/workers.html) (lifetime, runtime script errors)
- MDN: [Using web workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers),
  [`Worker()`](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker),
  [`terminate()`](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate),
  [`close()`](https://developer.mozilla.org/en-US/docs/Web/API/DedicatedWorkerGlobalScope/close),
  [`messageerror`](https://developer.mozilla.org/en-US/docs/Web/API/Worker/messageerror_event),
  [transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects),
  [`SharedWorker`](https://developer.mozilla.org/en-US/docs/Web/API/SharedWorker)

## Related files

- [LongTasks.md](../08-Performance-and-Memory/LongTasks.md): portions, and how to find the long task
- [WorkerThreads.md](../06-Node/WorkerThreads.md): workers in Node.js, and a pool
- [SharedMemory.md](../04-Async-and-Concurrency/SharedMemory.md): memory for both sides
- [ESModules.md](../10-Modules-and-Tooling/ESModules.md): `import.meta.url` and other addresses
- [Cloning.js](../02-Data-and-Collections/Cloning.js): what a copy keeps
- [ErrorHandling.md](../01-Language-Core/ErrorHandling.md): errors that are sent as a copy
