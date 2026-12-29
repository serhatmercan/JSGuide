# Profiling

## What it is

A profiler records what a running program does and shows where the time or the memory goes. [Measuring.js](Measuring.js)
answers "how long does this step take?". Profiling answers "which function is it?" and "who holds this object?", without
any change to the code.

## When to use it

Start with the question, because each one has its own tool:

| Question | In the page (Chrome DevTools) | In Node.js |
|---|---|---|
| Which function takes the time? | Performance panel, record | `node --cpu-prof app.js` |
| Which function created the memory in use? | Memory panel, allocation sampling | `node --heap-prof app.js` |
| What keeps growing, and who holds it? | Memory panel, two heap snapshots | `v8.writeHeapSnapshot()`, twice |
| Which elements were removed but stay? | Memory panel, detached elements | — |
| What was in memory before the crash? | — | `node --heapsnapshot-near-heap-limit=2 app.js` |
| Does the garbage collection run too often? | Performance panel with the memory option | `node --trace-gc app.js` |

Do not profile without a complaint or a number. You always find a slowest function, and it may not matter to anybody.

## How it works

**CPU profile.** The profiler looks at the call stack at fixed intervals, in Node.js every millisecond by default. A
function that appears in many samples took much time. Two columns matter:

- *Self time*: in the function itself. A high value names the place to change.
- *Total time*: including everything that it called. A high value with a low self time only leads the way there.

A flame chart shows the same data over the time, a flame graph adds up equal stacks. In both, look for wide bars. Height
is only the depth of the calls.

**Heap snapshot.** It lists every object that can be reached, with two sizes: the *shallow size* of the object itself
and the *retained size* that would become free with it. The *retainers* are the path back to the roots. This path is
the answer you are looking for.

**Finding a leak** takes two snapshots and a comparison:

1. Start the program and use the suspicious function a few times, so that caches and modules are loaded.
2. Take the first snapshot.
3. Repeat the action many times, for example open and close the same view 20 times.
4. Take the second snapshot, load both into the Memory panel and choose *Comparison*.
5. Look for a class whose number grew with the repetitions: 20, 40 or 20,000 more. Then read its retainers.

```js
import { writeHeapSnapshot } from "node:v8";

runAction(1000);
writeHeapSnapshot("before.heapsnapshot");
runAction(5000);
writeHeapSnapshot("after.heapsnapshot");  // OrderRow: 1,000 objects before, 6,000 after
```

**Opening the files.** Load a `.cpuprofile` in the Performance panel (button *Load trace…*) and a `.heapprofile` in the
Memory panel (button *Load profile…*). Files from Node.js 24 and 26 opened there in Chrome 159 *(own test, 2026-12-29)*.
A `.heapsnapshot` belongs into the Memory panel, too.

**A running process.** `node --inspect app.js` opens a port on `127.0.0.1`. Chrome lists the process under
`chrome://inspect` and offers the same panels as for a page.

## Trade-offs

| Tool | Strength | Price |
|---|---|---|
| CPU profile | cheap, shows real shares | misses what is much shorter than the interval; shows no waiting time |
| allocation sampling, `--heap-prof` | cheap enough for a long run | an estimate; says who *created* the memory, not who holds it; freed objects are missing |
| heap snapshot | complete, names the holder | stops the program, needs about twice the memory |
| `--trace-gc` | one line per collection, no tool needed | shows only that there is a problem |
| `--prof` with `--prof-process` | also shows time inside the engine and in C++ | text output, harder to read |

- **Waiting is not in a CPU profile.** A slow database leaves an idle CPU. Measure the steps with
  `performance.measure()` instead.
- **Your computer or production.** A local profile with invented data shows the wrong function. Use real amounts of data,
  or profile one of several servers that may fail *(team advice)*.

## Common mistakes

- **One snapshot read alone.** The biggest entries are normally strings, code and modules that belong there. Only the
  difference between two snapshots shows growth.
- **Snapshot taken too early.** Then the first load of every cache looks like a leak.
- **Classes without a name.** Thousands of plain `Object` entries say nothing. Objects of a class are easy to find.
- **A snapshot in production without a plan.** The process does not answer meanwhile, and may run out of memory. It also
  contains every string in memory: passwords, tokens, customer data. Treat the file like a copy of the database.
- **`--inspect=0.0.0.0`.** Everyone who reaches the port can run code in your process. Keep `127.0.0.1` and use a tunnel.
- **The process was killed.** `--cpu-prof` writes its file at the end of the process. After `process.exit()` or an
  uncaught error the file was there, after a kill from outside it was not (Windows 11, Node.js 24 and 26).
- **`--heap-prof` against frequent collections.** In a test with 3 million short-lived objects, the function that created
  them was missing from the profile. It shows what is still in use at the end. For short-lived objects use `--trace-gc`.
- **Built code without source maps.** The profile then shows functions named `a` and `t`, see
  [SourceMaps.js](../10-Modules-and-Tooling/SourceMaps.js).
- **A fast laptop as the measure for phones.** The Performance panel can slow the CPU down. It is still only a hint.
- **The console holds objects.** What you logged or expanded in DevTools stays in memory. Clear the console first.

## Performance

Measured on one computer. The program ran for about 0.7 seconds, 5 runs each. The small snapshot was taken once, the
large one 3 times:

| On Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| work without a profiler | 721 to 756 ms | 712 to 742 ms |
| the same with `--cpu-prof` | 751 to 810 ms | 740 to 778 ms |
| the same with `--heap-prof` | 725 to 785 ms | 721 to 799 ms |
| heap snapshot, 4 MB heap | 0.14 s | 0.16 s |
| heap snapshot, 73 MB heap with 1 million objects | 6.0 to 8.5 s, 151 MB file | 7.4 to 8.7 s, 151 MB file |

In the median, both profiles cost less than 10 percent here. The snapshot stopped the program for several seconds.

## Version

- `--cpu-prof` and `--heap-prof` are stable since Node.js 22.4, `--heapsnapshot-near-heap-limit` since 24.13.1 and 25.4.
- `--heapsnapshot-signal=SIGUSR2` writes a snapshot when the signal arrives. On Windows, Node.js 24 and 26 stop at the
  start with `Unknown signal: SIGUSR2`. Call `writeHeapSnapshot()` yourself there.
- The names in DevTools change often. The words here follow its documentation (read 2026-12-24).

## Sources

- Node.js: [Profiling](https://nodejs.org/learn/getting-started/profiling),
  [Flame graphs](https://nodejs.org/learn/diagnostics/flame-graphs),
  [Using heap snapshot](https://nodejs.org/learn/diagnostics/memory/using-heap-snapshot),
  [Using heap profiler](https://nodejs.org/learn/diagnostics/memory/using-heap-profiler),
  [Tracing garbage collection](https://nodejs.org/learn/diagnostics/memory/using-gc-traces),
  [command-line options](https://nodejs.org/api/cli.html),
  [`v8.writeHeapSnapshot()`](https://nodejs.org/api/v8.html#v8writeheapsnapshotfilenameoptions)
- Chrome DevTools: [Performance panel](https://developer.chrome.com/docs/devtools/performance),
  [its reference](https://developer.chrome.com/docs/devtools/performance/reference),
  [Node.js in the panel](https://developer.chrome.com/docs/devtools/performance/nodejs),
  [Heap snapshots](https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots),
  [Fix memory problems](https://developer.chrome.com/docs/devtools/memory-problems),
  [Memory terminology](https://developer.chrome.com/docs/devtools/memory-problems/get-started)

## Related files

- [Measuring.md](Measuring.md): the number before the profile
- [MemoryLeaks.md](MemoryLeaks.md): the usual holders and how to release them
- [EventLoop.md](../04-Async-and-Concurrency/EventLoop.md): what a long function blocks
- [LongTasks.md](LongTasks.md): what to do with a task that is too long
- [Benchmarking.md](Benchmarking.md): two ways compared under fair conditions
- [EngineBasics.md](EngineBasics.md): what V8 watches while code runs, and why it gets slower or faster
