# Long Tasks

Examples: [LongTasks.js](LongTasks.js)

## What it is

The main thread of a page runs your code, handles input and prepares each new picture, one job at a time. A task that
takes longer than 50 ms is a **long task**. The time above 50 ms is its **blocking time**: a click that arrives
meanwhile has to wait.

What the user feels is measured as **Interaction to Next Paint** (INP): the time from a click, tap or key press to the
next picture. It has three parts, and each has its own cause:

| Part | From, to | Typical cause |
|---|---|---|
| input delay | input, first handler starts | another long task is running |
| processing | first handler starts, last handler ends | too much work in your own handlers |
| presentation delay | last handler ends, picture is shown | a large layout, see [LayoutThrashing.md](LayoutThrashing.md) |

[EventLoop.md](../04-Async-and-Concurrency/EventLoop.md) explains how to give the thread back and what each way costs.
This chapter is about when to do it and how to find the task that needs it.

## When to use it

- A click, a key press or scrolling feels late, or the field data shows an INP above 200 ms.
- A loop over many items runs in the page: filtering, grouping, building rows, reading a large file.
- A handler does two things: what the user waits for, and what can come later (saving a draft, statistics).

If the work is long as a whole and needs no DOM, move it to a worker, see
[WebWorkers.md](../05-Browser-Platform/WebWorkers.md). Portions keep the page usable, but they still use
the main thread.

## How it works

**Do less first.** The best portion is work that you do not need. Then decide the order: the visible answer first,
everything else after the next picture.

```js
oButton.addEventListener("click", async () => {
    showSpinner();          // belongs to the next picture
    await waitForPaint();
    await processItems(aRows, updateRow);  // in portions
});
```

**Work with a time budget.** `processItems` looks at the clock after each item and gives the thread back when the budget
is used up. The budget is the longest time that a click waits for the loop, plus one item. A single item of 80 ms stays
a long task; only smaller items help.

**`scheduler.yield()` or a timer.** After `scheduler.yield()` the rest of your function goes before other waiting tasks
of the same priority. After a timer it goes to the end of the queue. `scheduler.postTask()` starts separate jobs with a
priority: `user-blocking`, `user-visible` (default) or `background`.

**Find the slow task.** A `PerformanceObserver` reports three types that answer different questions:

| Type | Question | Tells you |
|---|---|---|
| `longtask` | was the thread blocked? | start and duration, but not which function |
| `long-animation-frame` | which script was it? | function, file, how it was started, time in forced layouts |
| `event` | did a user notice? | the three parts of each interaction, from 16 ms on; default 104 ms |

For a single case on your own computer, a recording in the developer tools shows more, see [Profiling.md](Profiling.md).

## Trade-offs

| Way | Click waits | Price |
|---|---|---|
| one loop | until the end | none, right for work of a few milliseconds |
| portions with a small budget | shortly | more pauses; expensive when only a timer is available |
| portions with a large budget (50 ms) | noticeably, but not badly | hardly any extra time |
| worker | not at all | data is copied; no DOM; more code |
| `requestIdleCallback` | shortly | may come seconds later, so set a `timeout`; not in Safari |

- **Responsive or fast.** Portions make the job longer and the page usable. For work that nobody waits for, that is
  always right. If the user waits for exactly this result, use a larger budget.
- **Consistent or responsive.** During a pause, other handlers run. Work on a copy, and stop when newer input makes the
  result useless: an `AbortSignal`, checked at each item, is enough.

## Common mistakes

- **A pause after every item.** With thousands of small items the pauses can take longer than the work, above all with
  the timer fallback. Pause by time.
- **`await` on something that is already there.** It continues as a microtask, before any click. See EventLoop.md.
- **`forEach` with an `async` callback.** It does not wait, so all items start in the same task. Use `for...of`.
- **The answer after the work.** A text set before a blocking loop is not painted until the loop ends.
- **Waiting only for `requestAnimationFrame`.** In a hidden page it does not run, and the work never starts. Add a
  timer, as `waitForPaint` does. The callback itself runs *before* the picture; the work belongs in the task after it.
- **`isInputPending()`.** web.dev no longer recommends it: it can miss input, and input is not the only reason to pause.
- **A test with `element.click()`.** Event Timing counts only real input. Use the protocol of the developer tools or a
  tool built on it.
- **No entries taken as "no long tasks".** An unknown type stays silent. Check `supportedEntryTypes`, and report "not
  measured" for these browsers.

## Performance

Measured on one computer: a job of 4,000 steps of 0.1 ms and more, and a real click (over the DevTools protocol) while
it runs. Median of nine runs. The API does not report interactions under 16 ms, so where values are missing, the real
median is lower:

| Windows 11, Chrome 159 | Input delay | Click until picture | Whole job | Clicks reported |
|---|---:|---:|---:|---:|
| one loop | 440 ms | 456 ms | 500 ms | 9 of 9 |
| budget 50 ms, `scheduler.yield` | 39 ms | 48 ms | 504 ms | 9 of 9 |
| budget 10 ms, `scheduler.yield` | 8 ms | 24 ms | 505 ms | 7 of 9 |
| budget 50 ms, `setTimeout` | 38 ms | 48 ms | 521 ms | 9 of 9 |
| budget 10 ms, `setTimeout` | 9 ms | 16 ms | 702 ms | 8 of 9 |

With `scheduler.yield()` a small budget is almost free. With the timer fallback the same budget made the job 40 percent
longer, so choose a larger one there.

## Version

> ⚠️ **VERSION-DEPENDENT: `scheduler.yield()` and `scheduler.postTask()`.** `yield` is in Chrome 129 and Firefox 142,
> not in Safari (read 2026-12-24). Keep the fallback.

> ⚠️ **VERSION-DEPENDENT: long tasks and long animation frames.** Only in browsers based on Chromium: `longtask` from
> Chrome 58, `long-animation-frame` from Chrome 123 (read 2026-12-24).

> ⚠️ **VERSION-DEPENDENT: Event Timing.** `interactionId` is Baseline newly available (2025-12-12), in Safari from 26.2.

## Sources

- W3C: [Long Tasks](https://wicg.github.io/longtasks/) (sections 1 to 3),
  [Long Animation Frames](https://w3c.github.io/long-animation-frames/) (sections 1 and 2),
  [Event Timing](https://w3c.github.io/event-timing/) (sections 1 and 2),
  [Prioritized Task Scheduling](https://wicg.github.io/scheduling-apis/) (sections 1 and 2)
- MDN: [`Scheduler.yield()`](https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield),
  [Prioritized Task Scheduling API](https://developer.mozilla.org/en-US/docs/Web/API/Prioritized_Task_Scheduling_API),
  [Long animation frames](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API/Long_animation_frame_timing),
  [`PerformanceEventTiming`](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEventTiming),
  [`requestIdleCallback()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback)
- web.dev: [Optimize long tasks](https://web.dev/articles/optimize-long-tasks),
  [Interaction to Next Paint](https://web.dev/articles/inp), [Optimize INP](https://web.dev/articles/optimize-inp)

## Related files

- [EventLoop.md](../04-Async-and-Concurrency/EventLoop.md): tasks, microtasks and the cost of each way to yield
- [Measuring.js](Measuring.js): observers, percentiles
- [Profiling.md](Profiling.md): recording and reading a profile
- [LayoutThrashing.md](LayoutThrashing.md): when the time goes into the layout
- [WebVitals.md](WebVitals.md): INP next to the other values
- [WebWorkers.md](../05-Browser-Platform/WebWorkers.md): a thread of its own, and when it pays off
