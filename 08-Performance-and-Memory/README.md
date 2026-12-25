# 08 — Performance and Memory

How to measure first, and then where time and memory get lost, in the page and in Node.js.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Benchmarking.js](Benchmarking.js) | warm-up, work that the engine removes, order of the candidates, one process per candidate, variance, coarse clock, a good helper, `timerify` | Node.js | — | [Benchmarking.md](Benchmarking.md) |
| [Complexity.js](Complexity.js) | growth with 4 times the data, hidden loops, `Set` and `Map` as an index, spread in `reduce`, `shift`, binary search | Node.js | — | [Complexity.md](Complexity.md) |
| [EngineBasics.md](EngineBasics.md) | hidden classes, `delete` and dictionary mode, kinds of arrays, many shapes at one place, optimizing and falling back | — | V8 details, Node.js 24 and 26 | — |
| [HttpCaching.js](HttpCaching.js) | `Cache-Control` per kind of response, hashed file names, `ETag` and 304, `Vary`, `no-cache` against `no-store` | Node.js | `immutable` | [HttpCaching.md](HttpCaching.md) |
| [LayoutThrashing.js](LayoutThrashing.js) | forced layout, reading before writing, a queue per picture, `transform`, `contain` | Browser | — | [LayoutThrashing.md](LayoutThrashing.md) |
| [LongLists.js](LongLists.js) | rows in portions, `content-visibility` on groups, virtual rows, and what they break: search, focus, screen readers | Browser | `content-visibility` | [LongLists.md](LongLists.md) |
| [LongTasks.js](LongTasks.js) | work in portions with a time budget, `scheduler.yield` with a fallback, cancelling, observers for long tasks, frames and interactions | Browser | `scheduler`, Long Tasks, Event Timing | [LongTasks.md](LongTasks.md) |
| [Measuring.js](Measuring.js) | `performance.now`, async work, percentiles, cold run, marks and measures, `PerformanceObserver` | Node.js, browser | — | [Measuring.md](Measuring.md) |
| [MemoryLeaks.js](MemoryLeaks.js) | what keeps an object alive: closures, listeners, timers, caches; LRU cache, buffers, heap limit | Node.js | listeners with a signal, Node.js 24.22 | [MemoryLeaks.md](MemoryLeaks.md) |
| [Profiling.md](Profiling.md) | which tool for which question: CPU profile, heap snapshots, garbage collection trace, DevTools | — | — | — |
| [ResourceLoading.js](ResourceLoading.js) | order of scripts, `import()` on demand and on intent, `preload`, `fetchPriority`, lazy pictures, speculation rules | Browser | `fetchPriority`; speculation rules and `prefetch`, limited | [ResourceLoading.md](ResourceLoading.md) |
| [WeakReferences.js](WeakReferences.js) | `WeakMap` for extra data, `WeakSet`, `WeakRef` cache, `FinalizationRegistry`, clean-up that must happen | Node.js | ES2021 | [WeakReferences.md](WeakReferences.md) |
| [WebVitals.md](WebVitals.md) | LCP, INP and CLS, the 75th percentile, field and lab data, which change helps which value | — | — | — |

`LongTasks.js` adds two buttons to the page; click them to see the time until the next picture in the console.

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, browser` means checked in both,
  `Browser` means it needs a page, `—` marks a topic with only a chapter.
- **Version:** the ECMAScript edition or the feature to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if the first column already links it.

Times and memory sizes depend on the computer. The examples compare two ways with each other or show a sample (`e.g.`).

Back to the [overview](../README.md#topics-covered).
