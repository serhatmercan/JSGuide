# Event Loop, Tasks and Microtasks

Examples: [EventLoop.js](EventLoop.js)

## What it is

JavaScript runs one piece of code at a time in each thread. The event loop decides which piece comes
next. There are two kinds of waiting work:

- A **task** (also called macrotask) is work from outside the running code: the start of a script, a
  timer that is due, a click, a finished read operation.
- A **microtask** is follow-up work of the running code: the callback of a settled promise, the rest
  of an `async` function after `await`, a function passed to `queueMicrotask()`.

The language specification knows only *jobs* and leaves the scheduling to the host. Browsers and
Node.js both give promise jobs priority over other work, so the order below holds in both.

## When to use it

You always use it. You have to think about it when

- the order of two outputs or state changes surprises you;
- a page or a server stops reacting while a computation runs;
- an API calls its callback sometimes at once and sometimes later;
- many small calls in one turn should become one request.

## How it works

1. Take one task and run it to its end. Nothing can interrupt it.
2. When the call stack is empty, run microtasks until their queue is empty, including those that are
   added meanwhile.
3. Start the next task. In a browser, updating the screen is such a task too. The browser queues it when
   the display can take a new picture, and may skip it.

A browser has several task queues and chooses the next one itself. Only tasks of the same source, for
example two clicks, keep their order. Whether a timer or a click comes first is not defined.

```js
setTimeout(() => console.log("task"), 0);
Promise.resolve().then(() => console.log("microtask"));
console.log("script");  // => script, microtask, task
```

An `async` function runs synchronously up to its first `await`. The rest continues as a microtask, even
if the awaited value is not a promise.

Node.js divides the tasks into phases (timers, I/O, `setImmediate` and others) and has one more queue,
`process.nextTick()`, which it empties before the microtasks. There is one exception: the top level of an ES
module already runs inside a microtask, so there the promises come first. The rules above stay the same. See
[NodeEventLoop.md](../06-Node/NodeEventLoop.md) for the phases.

## Trade-offs

| Way to continue later | Waiting tasks get a turn | Good for |
|---|---|---|
| `queueMicrotask()`, `await null` | no | a consistent order, collecting calls of one turn |
| `setTimeout(resolve, 0)` | yes | splitting long work, works everywhere |
| `setImmediate()` | yes | splitting long work in Node.js |
| `scheduler.yield()` | yes, and the rest of your work goes first | splitting long work in a browser that has it |
| a worker | the thread stays free | computations that are long as a whole |

- Splitting keeps the thread responsive, but the work as a whole takes longer. Yield by elapsed time,
  not after every item. In the browser, a task over 50 ms counts as long.
- Between two chunks other code runs and may change your data. Without a yield nothing can.
- A worker costs a copy of the data in both directions. For small jobs that is more than the job. Large data can
  be transferred or shared instead, see [SharedMemory.md](SharedMemory.md).

## Common mistakes

- **`await` as a pause for the screen.** `await null` is a microtask, so no click and no repaint comes in
  between. A task gives the browser the chance to repaint, but no guarantee: it may run several timers
  first. For work that belongs to the next picture, use `requestAnimationFrame()`.
- **A delay taken as a promise.** `setTimeout(work, 100)` means "not before 100 ms". A busy thread makes
  it later, and browsers slow timers down in background tabs.
- **An endless microtask chain.** A microtask that always queues the next one blocks timers, input and
  I/O like an endless loop.
- **A callback that is sometimes synchronous.** With a cached value the callback runs before the next
  line of the caller, without it after. Always call it later (`queueMicrotask`) or return a promise.
- **An order built on microtask counting.** `return promise` in an `async` function settles later than
  `return await promise`. Wait for the promise you depend on instead.
- **A huge delay.** Above 2,147,483,647 ms (about 24.8 days) the delay does not fit; Node.js uses 1 ms.

## Performance

Measured on one computer, mean time of one step in a loop of 200 steps, median of 5 runs:

| Step on Windows 11 | Node.js 24.24 | Node.js 26.15 | Chrome 159 |
|---|---:|---:|---:|
| `await null` | under 0.001 ms | under 0.001 ms | under 0.001 ms |
| `setImmediate` | 0.003 ms | 0.003 ms | — |
| `scheduler.yield()` | — | — | 0.005 ms |
| `setTimeout(resolve, 0)` | 15.4 ms | 15.4 ms | 4.7 ms |

On this Windows 11 system, a timer of 0 ms is therefore an expensive way to yield after every item. Other
systems were not measured.

The browser value has a second reason. A timer that is started by a timer is nested, and above nesting level 5
the HTML Standard raises a delay under 4 ms to 4 ms. In a chain of 12 timers in Chrome 159, the first six
took 0.0 ms each (rounded) and the others 4.4 to 4.9 ms, with callbacks and with `await` (median of 21 runs).

## Version

- `queueMicrotask()`: Baseline widely available, Node.js 11 and later.

> ⚠️ **VERSION-DEPENDENT: `scheduler.yield()`.** Chrome and Edge 129, Firefox 142, not in Safari
> (2026-12-23). Check for it and fall back to `setTimeout`. Node.js 24 and 26 have no global
> `scheduler`; `node:timers/promises` exports an experimental one.

## Sources

- ECMAScript: [Jobs and host operations to enqueue jobs](https://tc39.es/ecma262/#sec-jobs)
- HTML Standard: [event loop processing model](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model),
  [timers](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers)
- MDN: [JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model),
  [Microtask guide](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide),
  [Microtasks in depth](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide/In_depth),
  [`queueMicrotask()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/queueMicrotask),
  [`setTimeout()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout),
  [`requestAnimationFrame()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame),
  [`await`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await)
- Node.js: [The event loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick),
  [Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop),
  [Timers](https://nodejs.org/api/timers.html),
  [`queueMicrotask()`](https://nodejs.org/api/globals.html#queuemicrotaskcallback)
- web.dev: [Optimize long tasks](https://web.dev/articles/optimize-long-tasks)

## Related files

- [Time.js](Time.js): set and clear timers
- [Promise.js](Promise.js): promises and `async` / `await` in the browser
- [NodeEventLoop.md](../06-Node/NodeEventLoop.md): the phases of Node.js, and a server whose loop is blocked
- [LongTasks.md](../08-Performance-and-Memory/LongTasks.md): when to yield in a page, and how to find the slow task
