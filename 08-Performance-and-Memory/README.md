# 08 — Performance and Memory

How to measure first, and then where time and memory get lost, in the page and in Node.js.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Measuring.js](Measuring.js) | `performance.now`, async work, percentiles, cold run, marks and measures, `PerformanceObserver` | Node.js, browser | — | [Measuring.md](Measuring.md) |
| [MemoryLeaks.js](MemoryLeaks.js) | what keeps an object alive: closures, listeners, timers, caches; LRU cache, buffers, heap limit | Node.js | — | [MemoryLeaks.md](MemoryLeaks.md) |
| [Profiling.md](Profiling.md) | which tool for which question: CPU profile, heap snapshots, garbage collection trace, DevTools | — | — | — |
| [WeakReferences.js](WeakReferences.js) | `WeakMap` for extra data, `WeakSet`, `WeakRef` cache, `FinalizationRegistry`, clean-up that must happen | Node.js | ES2021 | [WeakReferences.md](WeakReferences.md) |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, browser` means checked in both,
  `Browser` means it needs a page, `—` marks a topic with only a chapter.
- **Version:** the ECMAScript edition or the feature to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if the first column already links it.

Times and memory sizes depend on the computer. The examples compare two ways with each other or show a sample (`e.g.`).

Back to the [overview](../README.md#topics-covered).
