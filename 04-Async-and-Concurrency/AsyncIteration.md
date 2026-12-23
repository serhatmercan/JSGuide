# Async Iteration

Examples: [AsyncIteration.js](AsyncIteration.js)

## What it is

An async iterator is an object whose `next()` returns a promise of `{ value, done }`. `for await...of` calls it
again and again, one step after the other. An async generator (`async function*`) is the easy way to write one:
it may use both `await` and `yield`. The consumer asks for each value, so a slow consumer slows the source down.

## When to use it

- Values arrive over time and their number is unknown: pages of a service, lines of a file, messages.
- The data is too large to hold in memory at once.
- The consumer may stop early, and the source must then release something.
- **Not** for a list of independent operations that are already known. `for await` over `[load(1), load(2)]` is
  no replacement for `Promise.all`, see [PromiseCombinators.md](PromiseCombinators.md).
- **Not** for events where only the latest value counts; a normal listener is simpler.

## How it works

`for await` asks the object for `[Symbol.asyncIterator]()`. If there is none, it takes the normal iterator and
awaits every value. The way out of the loop decides about the cleanup:

| Way out | What the loop does |
|---|---|
| the source is done | nothing more; a generator has already run its `finally` |
| `break`, `return`, `throw` in the body | calls `return()` of the iterator and waits for it |
| `next()` rejects | throws the error, does not call `return()` |

`return()` makes a suspended generator continue as if there were a `return` at its `yield`, so `finally` runs. This is
the place to close files and connections:

```js
async function* readRows(oConnection) {
    try {
        while (await oConnection.hasMore()) yield await oConnection.nextRow();
    } finally {
        await oConnection.close();  // also after a break in the consumer
    }
}
```

An async generator handles its requests in a queue. Two `next()` calls at once do not run in parallel, and a
`return()` waits until the current step has reached a `yield` or the end.

## Trade-offs

- **Pull or push:** iteration gives natural backpressure, because nothing is produced without a request. Events do not
  wait: `events.on()` stores what the loop has not read yet, by default without a limit.
- **Sequential or concurrent:** one step at a time is simple and keeps the order, but the waiting times add up. For
  concurrent work let several workers read one iterator, see [ConcurrencyLimits.md](ConcurrencyLimits.md).
- **Iterable class or generator object:** a generator object can be read once. An object with a generator method
  `async* [Symbol.asyncIterator]()` gives every loop a new start.
- **`Array.fromAsync()` or `Promise.all()`:** the first reads one value after the other and accepts async iterables. The
  second starts everything together. Both hold the whole result in memory.
- **Async iterator or stream:** a stream adds a buffer, locking and piping, see [WebStreams.md](WebStreams.md). An
  iterator is enough inside one program.

## Common mistakes

- **`for await` over an array of running promises.** While the loop waits for the first one, a rejection of the second has
  no handler yet, and Node.js stops. Use `Promise.all`.
- **`next()` by hand without `return()`.** Only the loop closes the iterator by itself. If you leave early, call
  `return()` in `finally`.
- **`return()` as a way to cancel.** It waits behind a pending `await`. Pass an `AbortSignal` to the operation inside the
  generator, see [Cancellation.md](Cancellation.md).
- **An error in `finally` of the generator.** After `break` the consumer gets it. If the body has thrown, the error of the
  body wins and the cleanup error is lost.
- **The event source starts before `events.on()`.** Events before that call are gone. Create the iterator first, then
  start the source.
- **A loop over events without an end.** `on()` never finishes by itself. Give it `close` or a `signal`.
- **`for await` for plain arrays.** It works, but every value costs an extra turn of the microtask queue.

## Performance

Measured on one computer, time per item in a loop over 100,000 items. Two series of 7 runs; the table shows the range of
their medians:

| Loop on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| `for...of` over an array | 17 ns | 15 ns |
| `for await...of` over the same array | 143 to 152 ns | 137 to 147 ns |
| `for await...of` over an async generator | 148 to 176 ns | 126 to 139 ns |

This matters only when the items are already in memory. If a step waits for the network, it disappears.

## Version

- `for await...of` and async generators: ES2018, widely available, in all supported Node.js versions.
- `Array.fromAsync()`: ES2026. Widely available since 2026-07-25; Node.js 24 and 26 have it.
- `events.on()`: Node.js 13.6 and 12.16. Its option `close` came with version 20, and
  `timers/promises` with version 15.

Helpers such as `map()` and `take()` for async iterators are a proposal at stage 2 (2026-12-23), and neither
Node.js 24 nor 26 has them. The helpers for normal iterators exist, but do not await.

## Sources

- ECMAScript: [ForIn/OfBodyEvaluation](https://tc39.es/ecma262/#sec-runtime-semantics-forin-div-ofbodyevaluation-lhs-stmt-iterator-lhskind-labelset),
  [AsyncIteratorClose](https://tc39.es/ecma262/#sec-asynciteratorclose),
  [async-from-sync iterators](https://tc39.es/ecma262/#sec-async-from-sync-iterator-objects),
  [AsyncGenerator objects](https://tc39.es/ecma262/#sec-asyncgenerator-objects),
  [`Array.fromAsync`](https://tc39.es/ecma262/#sec-array.fromasync)
- MDN: [`for await...of`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for-await...of),
  [`async function*`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function*),
  [`AsyncGenerator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AsyncGenerator),
  [`AsyncIterator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AsyncIterator),
  [iteration protocols](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols),
  [`Array.fromAsync()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/fromAsync)
- Node.js: [`events.on()`](https://nodejs.org/api/events.html#eventsonemitter-eventname-options),
  [`timers/promises`](https://nodejs.org/api/timers.html#timers-promises-api)
- TC39: [Async Iterator Helpers](https://github.com/tc39/proposal-async-iterator-helpers),
  [finished proposals](https://github.com/tc39/proposals/blob/main/finished-proposals.md)

## Related files

- [Loop.js](../01-Language-Core/Loop.js): the synchronous loops
- [WebStreams.md](WebStreams.md): streams are async iterables, too
- [ConcurrencyLimits.md](ConcurrencyLimits.md): several workers read one async generator
- [AsyncErrors.md](AsyncErrors.md): where the error of a loop arrives
