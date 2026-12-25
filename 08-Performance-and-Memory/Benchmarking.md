# Benchmarking

Examples: [Benchmarking.js](Benchmarking.js)

## What it is

A benchmark compares two or more ways to do the same work under conditions that you control. The difficult part is not
the clock. The engine changes the code while it runs, so the two ways easily get different conditions, and the number
then describes the benchmark instead of the code.

How to take a time and describe many of them is in [Measuring.md](Measuring.md). This chapter is about a fair
comparison.

## When to use it

- A profile shows that one function takes a large part of the time, and you have two ways to write it.
- You want to protect a gain: a check that fails when the new way is no longer clearly faster.
- You want to know how a way behaves with more data. Often counting is enough, see [Complexity.md](Complexity.md).

Do not use it to choose a style for the whole code base. A loop that is faster by a few nanoseconds changes nothing if
the function runs ten times per click. Look for the slow function first, see [Profiling.md](Profiling.md).

## How it works

**Warm-up.** V8 starts a function in an interpreter and compiles it to faster machine code in several steps when it runs
often. The first calls therefore measure other code than the later ones. Decide which case you need: a server runs warm
code, a page often runs a function only once. Report the cold run on its own.

**Use every result.** The optimizing compiler removes work without an effect. A loop that calls `Math.sin()` and drops
the result ends up as an empty loop. Store the result outside the function, and be suspicious of times below one
nanosecond per step.

**Order.** The engine learns from every call. While a loop has only called one function, V8 can insert its code into the
loop. After a second function this ends, and the first candidate becomes slower too:

```js
measureCandidate(addOne);  // fast
measureCandidate(addTwo);  // slower
measureCandidate(addOne);  // slower than the first time: the same code
```

There are two answers. Change the order in each round (A B, B A), so that all ways carry the same disadvantage. Or give
each way its own process, so that none sees the other one. Use the second answer when the ways share a helper function
and the difference is small.

**Compare ranges.** Take many rounds, sort them, and look at the middle half of each way. If the two halves overlap, the
answer is "no clear winner". That is a result too: take the more readable way.

**Short work.** A clock moves in steps. In a page, the specification sets them to 100 microseconds or more, or 5 in a
page with cross-origin isolation, and browsers may add random noise. Call the work so often that one measurement takes
many steps, then divide.

## Trade-offs

| Way | Good for | Price |
|---|---|---|
| all ways in one process, changing order | a quick comparison, a large difference | the ways influence each other |
| one process per way | small differences, a shared helper | slower; every process needs its own warm-up |
| `timerify` with a histogram | a real function in a running program | the wrapper costs time in each call |
| load test of the whole service | the answer that users notice | does not show which line is the reason |

- **Median or minimum.** The median describes the normal run. The minimum shows the code with the least disturbance, but
  hides garbage collection that belongs to the way. Take the median, and look at the range *(team advice)*.
- **Checks in a pipeline.** Compare two ways in the same run and demand a large distance, for example three times as
  fast. A fixed limit in milliseconds fails on a busy build computer *(team advice)*.

## Common mistakes

- **The work is optimized away.** The benchmark shows an impossible speed, and both ways look equal.
- **The mean.** One garbage collection moves it. Use the median and show the range.
- **One run.** Repeat the whole program too. Two starts can differ more than two rounds.
- **A busy computer.** Close other programs, connect the power supply, and never run two benchmarks at the same time.
- **Comparing in one process only.** The second way starts with code that the first one has already changed.
- **`Date.now()`.** It has steps of one millisecond, and the system can correct it during the run.
- **Data that never occurs.** A search that always finds the first element, a list with 5 rows, sorted input. Take sizes
  and values from production, without personal data.
- **Ways that do not do the same.** Compare the results first. The faster way often skips a case.
- **Preparation inside the measured part.** Building the `Set` belongs to the time if real code builds it on each call,
  and not if it exists already.
- **One Node.js version.** The winner can change with V8. Write version and computer next to the number, and measure
  again after an upgrade.
- **An old benchmark as a reason.** Advice from an article of 2016 describes the V8 of 2016.

## Performance

Measured with the example file on one computer, five starts per version, one after the other. The table shows the range
of the five ratios:

| Ratio on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| first call to warm call | 125 to 171 | 124 to 207 |
| loop with a used result to loop with a dropped result | 30 to 33 | 28 to 35 |
| `addOne` after another function to `addOne` alone | 4.0 to 5.1 | 3.1 to 3.6 |
| `indexOf` without a match to a match at the front, 500 texts | 33 to 62 | 36 to 48 |

The third row compares a function with itself. Without another function in between, a separate test gave 1.0.

## Version

- The example file runs in Node.js 24 and 26. `toSorted()` belongs to ES2023.
- `performance.timerify()` works in both. The import `timerify` from `node:perf_hooks` exists since Node.js 24.12 and
  25.2.

> ⚠️ **VERSION-DEPENDENT: V8 details.** When V8 optimizes, and what it removes or inserts, is not part of any promise.
> The ratios here belong to the versions named in the table.

## Sources

- W3C: [High Resolution Time](https://w3c.github.io/hr-time/) (section 2 on clocks, and [coarsen time](https://w3c.github.io/hr-time/#dfn-coarsen-time))
- MDN: [`performance.now()`](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now) (security requirements, `Date.now`)
- Node.js: [`createHistogram()`](https://nodejs.org/api/perf_hooks.html#perf_hookscreatehistogramoptions), [`performance.timerify()`](https://nodejs.org/api/perf_hooks.html#performancetimerifyfn-options)
- V8: [Maglev](https://v8.dev/blog/maglev) (the compilers and what they learn while code runs), [Run benchmarks](https://v8.dev/docs/benchmarks) (many runs, fixed processor speed)

## Related files

- [Measuring.md](Measuring.md): clock, percentiles, marks
- [Profiling.md](Profiling.md): find the function that is worth a benchmark
- [Complexity.md](Complexity.md): growth instead of time
- [ChildProcess.js](../06-Node/ChildProcess.js): starting the process for each candidate
- [EngineBasics.md](EngineBasics.md): what V8 watches while code runs, and why it gets slower or faster
