# Higher-Order Functions

Examples: [HigherOrderFunctions.js](HigherOrderFunctions.js)

## What it is

A higher-order function takes a function or returns one. Array methods are the everyday case. This chapter is about the
other one: functions that wrap a function and change *when* or *how often* it runs. Memoization, debounce and throttle
are short to write and easy to get wrong.

## When to use it

| Tool | Question it answers |
|---|---|
| `pipe`, `compose` | several small steps, each with one input and one output |
| currying, configured function | the settings are known now, the data comes later |
| memoization | the same expensive question comes again and again |
| debounce | only the last call of a burst matters: search field, saving a draft |
| throttle | regular updates during a long movement: scrolling, dragging |

Do not wrap a function because you can. A `pipe` of two steps that are used once is harder to read than two lines.

## How it works

All of them use a closure: the returned function keeps the cache, the timer or the settings. **One call of the wrapper
creates one memory.** That is why `debounce()` belongs outside the event handler: inside, each event would get its own
timer.

**Debounce** starts the timer again with each call. As long as calls keep coming, nothing runs. **Throttle** runs at
once and then at most once per interval. A good one remembers the last call and runs it at the end, otherwise the final
position is lost:

```js
savePosition(1);  // runs
savePosition(2);  // remembered
savePosition(3);  // replaces 2, runs after the interval
```

**Memoization** stores the result under a key. The key decides whether the function is right:

- Only the first argument as the key: `add(1, 5)` returns the result of `add(1, 2)`.
- `JSON.stringify()`: the same object with another order of properties gives another key. The other way round, `NaN` and
  `null`, or two different `Set` objects, give the same text and so a wrong result.
- Best: a small function that names the parts that matter.

**Promises in a cache.** Store the promise at once, then two callers share one request. Remove it when it fails.
Otherwise one timeout is the answer for everyone until the restart.

**Time as a parameter.** The examples take the object with `setTimeout` as an argument. A test gives them a clock that
it moves by hand: no waiting, and the same result on a busy computer.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| debounce with a long delay | fewer requests | the page feels slow |
| run at the start *(leading)* | immediate reaction | the last value is missing if there is no run at the end |
| memoize with a limit | bounded memory | the oldest entry may be the one you need, see the LRU cache in [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md) |
| memoize without a limit | simple | a memory leak if keys keep coming |
| currying everywhere | small, reusable parts | stack traces with many unnamed functions |
| own helper | no dependency, 10 lines | your own tests for cancel, `this` and errors |

**Debounce is not enough for a search field.** It reduces requests, but an old answer can still arrive after a new one.
Cancel the old request as well, see [Cancellation.md](../04-Async-and-Concurrency/Cancellation.md).

## Common mistakes

- **Memoizing a function that is not pure.** Results that depend on time, the user or a setting become wrong as soon as
  these change. Data of one user can reach another one if the user is not part of the key.
- **The cached object is changed.** All callers get the same object. Return a copy, or freeze it.
- **No end for cached data.** Prices and permissions need a time limit, not only a size limit *(team advice)*.
- **Memoizing cheap work.** Building the key can cost more than the result. Measure first, see
  [Benchmarking.md](../08-Performance-and-Memory/Benchmarking.md).
- **`debounce()` in the render function.** Each new rendering creates a new timer, so all calls run.
- **No `cancel` when a page is left.** The function runs later and works with elements that are gone.
- **Debounced saving without a last save.** Who closes the page within the delay loses the text.
- **The return value of a debounced function.** It is `undefined`, because the work runs later.
- **`map(parseInt)`.** `map` passes three arguments, and `parseInt` uses the second one as the number base. Wrap
  functions that you did not write for this place.
- **`curry` with default or rest parameters.** `length` does not count them, so the function runs too early.
- **An arrow function as the wrapper of a method.** It loses `this`. Use a regular function and `apply`, see
  [ThisBinding.md](ThisBinding.md).

## Version

- Everything in the example file is widely available.

> ⚠️ **VERSION-DEPENDENT: `Map.prototype.getOrInsertComputed()`.** ES2026, in Node.js 26 but not in 24, Baseline newly
> available (2026-02-14). It replaces the pair of `has` and `set` in a cache.

## Sources

- MDN: [First-class function](https://developer.mozilla.org/en-US/docs/Glossary/First-class_Function),
  [Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures),
  [Debounce](https://developer.mozilla.org/en-US/docs/Glossary/Debounce),
  [Throttle](https://developer.mozilla.org/en-US/docs/Glossary/Throttle)
- Baseline: web-features data 3.51.0 (read 2026-12-25)

## Related files

- [Function.js](Function.js), [Arrow.js](Arrow.js): the syntax
- [Fundamentals.js](../01-Language-Core/Fundamentals.js): a first closure
- [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md): a limit for running work instead of for
  calls
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): caches, listeners and timers that stay
- [ScopeAndClosures.md](../01-Language-Core/ScopeAndClosures.md): how a closure works
- [EventModel.md](../05-Browser-Platform/EventModel.md): input and scroll events, `passive`
