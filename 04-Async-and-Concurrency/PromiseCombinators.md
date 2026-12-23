# Promise Combinators

Examples: [PromiseCombinators.js](PromiseCombinators.js)

## What it is

Four static methods take several promises and return one. They differ in when that one settles and what
it does with a rejection. `Promise.try()` and `Promise.withResolvers()` do not combine anything; they
create the promises that you pass on.

| Method | Fulfills | Rejects | Empty input |
|---|---|---|---|
| `Promise.all` | all fulfilled: array in input order | first rejection, with its reason | fulfills with `[]` |
| `Promise.allSettled` | all settled: array of `{ status, value }` or `{ status, reason }` | never because of an input | fulfills with `[]` |
| `Promise.any` | first fulfilled: its value | all rejected: `AggregateError` with `errors` | rejects |
| `Promise.race` | first settled, if it fulfilled | first settled, if it rejected | stays pending forever |

## When to use it

- **`all`**: you need every result, and one failure makes the rest useless.
- **`allSettled`**: partial success is useful, or you need a report about every item.
- **`any`**: several sources give the same answer, and one is enough.
- **`race`**: the first outcome decides, good or bad, for example a time limit.
- **`Promise.try`**: you call a function that may be synchronous or asynchronous and may throw at once.
- **`Promise.withResolvers`**: an event or another object settles the promise, not the code that creates it.

## How it works

A combinator starts nothing. The operations already run when you call the functions that return the
promises; the combinator only calls `then()` on each one.

```js
await Promise.all([load("A"), load("B")]);  // both run at the same time

for (const sName of ["A", "B"]) {
    await load(sName);                      // B starts after A has ended
}
```

Three consequences:

- The result order of `all` and `allSettled` is the input order, not the order of completion.
- Every input counts as handled. A second rejection after the first one is dropped silently and causes no
  `unhandledRejection`.
- After the result is known, the other operations go on. No combinator cancels anything.

Values that are not promises are allowed; they count as fulfilled.

## Trade-offs

- `all` reports the failure early, but hides what happened to the others. If the operations write data,
  use `allSettled` and look at each result, or you do not know what was saved.
- `allSettled` never forces you to look. A forgotten check of `status` turns errors into missing data.
- `any` gives the answer of the fastest source, but every source gets the load of every call.
- `race` with a timer limits your waiting, not the work. To stop the work you need an `AbortSignal`.
- All four start as many operations as you pass. A thousand items mean a thousand requests at once; limit
  the number that run together *(team advice)*, see [ConcurrencyLimits.md](ConcurrencyLimits.md).

## Common mistakes

- **`await` in a loop for independent work.** The times add up. Start the operations first, then wait for all.
- **Functions instead of promises.** `Promise.all([load])` returns the function itself. Call it: `load()`.
- **Start two promises, then await them one after the other.** If the second one rejects while you wait for
  the first, nobody has a handler yet: Node.js stops. `Promise.all` attaches both handlers at once.
- **`race` where `any` is meant.** The fastest answer is often a quick error.
- **Only `message` of an `AggregateError` in the log.** The real reasons are in `errors`.
- **A time limit without `clearTimeout`.** The timer keeps Node.js running after the result is there.
- **The same long-lived promise in many races.** Each call adds handlers that stay until that promise settles,
  so memory grows. Use a fresh signal or timer per call.
- **An empty array for `race`.** Nothing ever settles, and the code after `await` never runs.

## Version

- `Promise.all`, `Promise.race`: ES2015. `Promise.allSettled`: ES2020. `Promise.any` and `AggregateError`:
  ES2021. All widely available.
- `Promise.withResolvers`: ES2024, widely available.

> ⚠️ **VERSION-DEPENDENT: `Promise.try`.** ES2025, Baseline newly available since 2025-01-07. Node.js 24 and
> 26 have it, Node.js 22 does not. Without it: `new Promise(resolve => resolve(work()))`.

`Promise.allKeyed` and `Promise.allSettledKeyed` take and return an object instead of an array. They are a
stage 3 proposal and exist in neither Node.js 24 nor 26 (2026-12-23).

## Sources

- ECMAScript: [`Promise.all`](https://tc39.es/ecma262/#sec-promise.all),
  [`allSettled`](https://tc39.es/ecma262/#sec-promise.allsettled),
  [`any`](https://tc39.es/ecma262/#sec-promise.any),
  [`race`](https://tc39.es/ecma262/#sec-promise.race),
  [`try`](https://tc39.es/ecma262/#sec-promise.try),
  [`withResolvers`](https://tc39.es/ecma262/#sec-promise.withResolvers)
- MDN: [`Promise`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise),
  [`all()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all),
  [`allSettled()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled),
  [`any()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any),
  [`race()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/race),
  [`try()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/try),
  [`withResolvers()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/withResolvers),
  [Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises),
  [`async function`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function)
- TC39: [finished proposals](https://github.com/tc39/proposals/blob/main/finished-proposals.md),
  [active proposals](https://github.com/tc39/proposals/blob/main/README.md)

## Related files

- [Promise.js](Promise.js): the same methods with browser APIs
- [Cancellation.md](Cancellation.md): stop the operation, not only the waiting
- [ConcurrencyLimits.md](ConcurrencyLimits.md): run many operations, but only a few at a time
- [AsyncIteration.md](AsyncIteration.md): values that arrive one after the other
- [AsyncErrors.md](AsyncErrors.md): where a rejection is caught
- [EventLoop.md](EventLoop.md): when the callbacks run
