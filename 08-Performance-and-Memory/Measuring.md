# Measuring

Examples: [Measuring.js](Measuring.js)

## What it is

Measuring means taking times with a suitable clock, many times, and describing them with numbers that show the slow
cases too. The tools are `performance.now()`, marks and measures with a name, and `PerformanceObserver`, which hands
over the entries that the program or the browser records.

## When to use it

- Before you change code for speed. Without a number before, there is no improvement after.
- In production, for the few steps that users wait for: search, save, first list.
- To check a limit that you have promised, for example "95 percent of the searches under 300 ms".

Do not use it to find out *where* the time goes inside a large program. A profiler shows that without changes to the
code, see [Profiling.md](Profiling.md).

## How it works

**The clock.** `performance.now()` counts milliseconds from `performance.timeOrigin`: the start of the navigation in a
page, the start of the worker or of the Node.js process. The clock never goes back. `Date.now()` is the time of day. The
system may correct it during your measurement, so a duration can be too long, zero or negative.

**The entries.** `performance.mark()` records a moment, `performance.measure()` a period. Both return an entry with
`name`, `startTime`, `duration` and `detail`, and store it in the timeline of the page or process. An observer gets a
copy later, never in the middle of your work.

```js
const fStart = performance.now();
renderList();
performance.measure("list-render", { start: fStart, detail: { Rows: 50 } });
```

**In Node.js** a histogram collects many values without keeping each one. It accepts whole numbers, so record
microseconds or nanoseconds:

```js
import { createHistogram } from "node:perf_hooks";

const oHistogram = createHistogram();
[20, 20, 20, 900].forEach((iTime) => oHistogram.record(iTime));
oHistogram.percentile(50);  // 20
```

## Trade-offs

| Way | Good for | Price |
|---|---|---|
| two calls of `performance.now()` | one place, a quick check | you have to store and send the value yourself |
| `mark` and `measure` | named steps, visible in the developer tools | entries stay in memory until you clear them |
| `PerformanceObserver` | one place that collects everything, also browser entries | asynchronous; the types differ per browser |
| histogram (Node.js) | percentiles over millions of values | not in the browser; you lose the single value |
| profiler | finding the slow function | not for permanent use on every device |

- **Percentile or mean.** Percentiles describe users: 95 percent waited at most this long. The mean is right for cost,
  for example the CPU time of all requests together.
- **Which percentile.** The median shows the normal case, p95 or p99 the slow ones. The higher the percentile, the more
  values you need: with 20 values, p95 is the second slowest request, and p99 is simply the slowest *(team advice)*.
- **More names, more work.** Measure the steps that you would act on, not every function *(team advice)*.

## Common mistakes

- **Mean instead of percentile.** 18 requests of 20 ms and two of about a second give a mean of 113 ms. Nobody waited
  113 ms.
- **A mean of percentiles.** You cannot combine the p95 of two servers. Keep the values or merge the histograms.
- **The first run counted with the others.** It loads, compiles and fills caches. Report it on its own: it is what a new
  visitor gets.
- **`Date.now()` for durations.** Use it for points in time that people or other systems read.
- **`await` forgotten.** `measure(loadOrder)` stops when the promise is *created*. The value is tiny and looks good.
- **One short call measured.** The clock of a page has steps of 0.1 ms. Repeat the call and divide.
- **Only successful calls measured.** Timeouts are the slowest cases. Record the time in `finally`.
- **Marks that are never cleared** in a server. After reading them, call `clearMarks()` and `clearMeasures()`.
- **An observer for a type that the browser does not know.** It stays silent. Check `supportedEntryTypes` first.
- **`type` and `entryTypes` mixed** in one observer. The second call throws. `buffered` works only with `type`.
- **Your own computer as the measure.** Lab numbers compare two versions of the code; only data from real users shows
  what they get. See [WebVitals.md](WebVitals.md).

## Performance

Measured on one computer, median of 11 series with 20,000 calls each. Two runs; the table shows their range:

| One call on Windows 11 | Node.js 24.24 | Node.js 26.15 | Chrome 159 |
|---|---:|---:|---:|
| `performance.now()` | 0.07 µs | 0.05 to 0.07 µs | 0.17 to 0.19 µs |
| `performance.mark()` | 0.17 to 0.18 µs | 0.19 to 0.24 µs | 4.2 to 4.3 µs |
| `performance.measure()` | 0.10 to 0.13 µs | 0.07 to 0.08 µs | 1.1 to 1.9 µs |

A mark per user action costs nothing that a user could notice. A mark per row of a long list can become part of the
problem.

## Version

- Everything in the example file is widely available, the options object of `mark()` and `measure()` included.
- `droppedEntriesCount`, the third argument of the observer callback, is not in all browsers.
- Which entry types exist depends on the browser. Long tasks and layout shifts, for example, come only from browsers
  based on Chromium (read 2026-12-24).

## Sources

- W3C: [High Resolution Time](https://w3c.github.io/hr-time/) (sections 1, 2, 4 and 11),
  [User Timing](https://w3c.github.io/user-timing/) (sections 2 and 3),
  [Performance Timeline](https://w3c.github.io/performance-timeline/) (sections 4 and 5.6)
- MDN: [Performance APIs](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API),
  [High precision timing](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API/High_precision_timing),
  [`performance.now()`](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now),
  [`PerformanceObserver`](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver)
- Node.js: [`perf_hooks`](https://nodejs.org/api/perf_hooks.html) (`mark`, `measure`, `createHistogram`)

## Related files

- [EventLoop.md](../04-Async-and-Concurrency/EventLoop.md): why a timer is later than its delay
- [SharedMemory.md](../04-Async-and-Concurrency/SharedMemory.md): cross-origin isolation, which also gives a finer clock
- [RegExpDoS.js](../07-Security/RegExpDoS.js): growth measured as a ratio instead of a fixed time
- [Profiling.md](Profiling.md): which function takes the time
- [LongTasks.md](LongTasks.md): observers for long tasks and interactions
- [WebVitals.md](WebVitals.md): values from real users
- [NodeEventLoop.md](../06-Node/NodeEventLoop.md): delay and utilization of the event loop
- [Benchmarking.md](Benchmarking.md): two ways compared under fair conditions
