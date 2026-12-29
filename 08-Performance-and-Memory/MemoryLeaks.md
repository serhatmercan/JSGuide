# Memory Leaks

Examples: [MemoryLeaks.js](MemoryLeaks.js)

## What it is

A memory leak is memory that the program no longer needs but still holds, and that grows with every use. JavaScript
frees memory by itself, so a leak is never a forgotten "free". It is a forgotten *reference*: a listener, a timer, a
cache or a variable that still leads to the data.

## When to use it

Think about it when

- a page stays open for hours, or views open and close without a reload;
- a Node.js process grows from day to day and restarts with `heap out of memory`;
- you write anything that lives longer than its data: a cache, an event bus, a module variable, a registry.

A script that runs for two seconds needs none of this. Neither does a page that loads some data once and keeps it.

## How it works

The garbage collection starts at the roots, for example the global object and the running functions, and follows every
reference. What it reaches stays, everything else is freed. Two consequences:

- Cycles are no problem. Two objects that point only to each other are not reachable.
- "I do not use it any more" means nothing to the engine. Only the missing path counts.

V8 divides objects by age. New ones are checked often and cheaply, because most of them die young. What survives twice
moves to the old generation, which is checked seldom and at a higher price. Many short-lived objects are therefore
cheap. A growing old generation is the expensive case, and leaks end up there.

**What holds an object**, typical cases:

| Holder | Lives as long as | Release |
|---|---|---|
| listener on `window`, an event bus, a socket | the target | `removeEventListener`, or one `AbortSignal` per view |
| `setInterval` | until it is cleared | `clearInterval` |
| closure | the function itself | keep only the value you need, not the whole list |
| `Map` or array in a module | the program | a limit, a life time, or a `WeakMap` |
| variable with a DOM node | the variable | set it to `null`, or look the node up again |

**In the page** a removed element is freed only when no variable leads to it. The surprising part is how much one
variable holds. Tested in Chrome 159 with a list of 1,000 rows that was removed from the page:

| Still held by the program | The removed list |
|---|---|
| nothing | freed |
| a listener on one of its own elements | freed |
| the variable with the list | stays |
| a variable with **one single row** | stays, with all 1,000 rows |
| a listener on `window` that uses the list | stays |
| the same listener after `abort()` | freed |

The row knows its parent, and the parent knows all its children.

## Trade-offs

| Cache | Good for | Price |
|---|---|---|
| `Map` without a limit | keys from a small, fixed set (languages, units) | grows forever when users choose the keys |
| `Map` with a limit (LRU) | keys from outside | you have to choose the limit |
| entries with a life time | data that gets old anyway | needs a check when reading, and a limit as well |
| `WeakMap` | extra data for objects that others own | only objects and symbols as keys, no size, no list |

- **Remove by hand or by signal.** One `AbortController` per view removes all its listeners in one call, but
  only those that were added with its signal.
- **A higher heap limit** (`--max-old-space-size`) helps a program that really needs more. A leak only takes longer to
  reach it, and each full collection has more to do.
- **A restart every night** hides a leak. It is acceptable as first aid, together with a ticket *(team advice)*.

## Common mistakes

- **A cache without a limit.** It works in every test, because a test has ten keys.
- **A listener that cannot be removed.** `removeEventListener("click", () => …)` gets a new function and removes
  nothing. Keep the function, or use a signal.
- **`unref()` taken as a release.** It only allows Node.js to end. The timer still runs and still holds its data.
- **An unused variable that stays.** In V8, all closures of one scope share the variables that any of them uses. A small
  callback can hold a big list because of its neighbour. Move one of them into a function of its own.
- **A short part of a huge string kept.** In V8 it may hold the whole text: 20 characters of a text with 20 million held
  19 MB in Node.js 24 and 26. Look at this only when a snapshot shows it.
- **Only `heapUsed` watched.** Buffers and `ArrayBuffer` data lie outside the heap. Watch `rss` and `arrayBuffers`, too.
- **`catch` against missing memory.** At the limit the process ends, without `finally` and without `exit` handlers.
- **One measurement called a leak.** Memory goes up and down all the time. Warm up, repeat the same action many times,
  and compare the values after a collection. Growth that follows the number of repetitions is a leak.
- **`gc()` in production.** It stops the program and repairs nothing. The option is for examinations.

## Version

- All examples use widely available features. The `signal` option of `addEventListener` is among them.
- `performance.measureUserAgentSpecificMemory()` measures the memory of a page. It exists only in browsers based on
  Chromium and needs cross-origin isolation (read 2026-12-24).

> ⚠️ **VERSION-DEPENDENT: listeners with a signal in Node.js.** Before Node.js 24.22 a listener that an abort signal has
> removed is no longer called, but it stays in memory. The example file needs 24.22 for this line.

> ⚠️ **VERSION-DEPENDENT: `using`.** ES2027, Baseline newly available since 2026-12-14. It calls the clean-up of an
> object on every way out of the block, also after `return` or an error. The keyword itself can still be forgotten, and
> nothing warns you. It works correctly from Node.js 24.5.0 on. In 24.0 to 24.4 a closure that uses the variable keeps
> the resource open, without an error. See [ResourceManagement.md](../01-Language-Core/ResourceManagement.md).

## Sources

- MDN: [Memory management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management)
- Node.js: [Memory](https://nodejs.org/learn/diagnostics/memory),
  [Tracing garbage collection](https://nodejs.org/learn/diagnostics/memory/using-gc-traces),
  [command-line options](https://nodejs.org/api/cli.html) (`--expose-gc`, `--max-old-space-size`),
  [`process.memoryUsage()`](https://nodejs.org/api/process.html#processmemoryusage),
  [`timeout.unref()`](https://nodejs.org/api/timers.html#timeoutunref),
  [release notes of 24.5.0](https://nodejs.org/en/blog/release/v24.5.0) (the V8 fix for `using`, `3d750c2aa9ef`)
- V8: [Trash talk: the Orinoco garbage collector](https://v8.dev/blog/trash-talk),
  [Weak references and finalizers](https://v8.dev/features/weak-references) (closures that share variables)
- Chrome DevTools: [Fix memory problems](https://developer.chrome.com/docs/devtools/memory-problems),
  [Memory terminology](https://developer.chrome.com/docs/devtools/memory-problems/get-started)

## Related files

- [Fundamentals.js](../01-Language-Core/Fundamentals.js): closures
- [Cancellation.js](../04-Async-and-Concurrency/Cancellation.js): `AbortController` and signals
- [Event.js](../05-Browser-Platform/Event.js): adding and removing listeners
- [EventModel.md](../05-Browser-Platform/EventModel.md): one listener for many elements, one signal for many listeners
- [Measuring.md](Measuring.md): marks and measures that are never cleared
- [WeakReferences.md](WeakReferences.md): data for an object without holding it
- [Profiling.md](Profiling.md): finding the holder with two snapshots
- [EventEmitter.js](../06-Node/EventEmitter.js): the warning about too many listeners
- [NodeStreams.md](../06-Node/NodeStreams.md): large files in portions
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): `using`
