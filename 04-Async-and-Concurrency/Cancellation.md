# Cancellation with AbortController

Examples: [Cancellation.js](Cancellation.js)

## What it is

A promise cannot be cancelled. JavaScript separates the two sides instead: an `AbortController` belongs to the
code that may cancel, and its `AbortSignal` goes to the operation. `abort()` is a request. The operation
decides how to stop, and then rejects its promise with the reason of the signal.

## When to use it

- The result is no longer needed: the user leaves the page or types the next letter of a search.
- The operation must not take longer than a limit.
- One of several operations failed, and the others are now useless.
- Several event listeners should disappear together.

## How it works

```js
const oController = new AbortController();
fetch(sURL, { signal: oController.signal }).catch(handleError);
oController.abort();  // rejects with a DOMException, name "AbortError"
```

- A signal aborts once. The first reason stays; a used controller cannot be reset.
- `abort()` without an argument sets an `AbortError`. `abort(oReason)` passes your own reason on.
- `AbortSignal.timeout(iMs)` aborts by itself with a `TimeoutError`.
- `AbortSignal.any([oSignalA, oSignalB])` aborts with the first of its signals and takes over the reason.

Your own function supports a signal in four steps:

1. Check at the start: `oSignal?.throwIfAborted()`. An aborted signal fires no event any more.
2. Listen to `abort`, stop the work, reject with `oSignal.reason`.
3. Remove the listener when the work ends normally.
4. Pass the signal on to every call inside that accepts one.

In a loop without such calls, `throwIfAborted()` between two steps is enough.

## Trade-offs

- **Signal or `Promise.race` with a timer:** `race` is shorter and works with any promise, but the operation goes
  on and holds its connection. A signal really stops it, if every layer passes it on.
- **`AbortSignal.timeout()` or `setTimeout` with a controller:** the first is one line, but nobody can stop its
  timer early. For many short operations with long limits, use your own timer and clear it.
- **Reject or return quietly:** rejecting is the standard and keeps `await` honest. The price is that every caller
  must tell a cancellation from a failure.
- **What to do with a write operation:** aborting a request does not undo what the server has already done. Cancel
  reads freely; for writes, ask the server for the state afterwards *(team advice)*.

## Common mistakes

- **A cancellation shown as an error.** Compare with the reason (`oError === oSignal.reason`) or check
  `oError.name`, and keep quiet if you cancelled yourself.
- **Only `AbortError` checked.** A time limit gives `TimeoutError`, and an own reason can be any value.
- **One controller for several searches.** After the first `abort()` every later call rejects at once. Create a
  new controller per operation.
- **The signal ends in the middle.** `load(oSignal)` calls `fetch(sURL)` without it, and the request goes on.
- **The signal passed to `fetch`, then the body read elsewhere.** Reading the body can also reject with the
  reason. Keep it inside the same `try` block.
- **Listeners left on a long-lived signal.** `{ once: true }` removes a listener only if the signal aborts.
  Without `removeEventListener`, each finished operation leaves one behind.
- **`AbortSignal.timeout()` as an alarm clock.** In Node.js 24 and 26 its timer does not keep the process alive:
  with nothing else to do, the process ends before the event.

## Version

- `AbortController`, `AbortSignal` and `fetch` with a signal: Baseline widely available. Node.js has the
  controller since version 15 and a global `fetch` without a flag since version 18.
- `AbortSignal.timeout()`: widely available since 2026-10-18, Node.js 17.3 and later.
- `AbortSignal.any()`: widely available since 2026-09-19, Node.js 20.3 and later.

## Sources

- WHATWG DOM: [Aborting ongoing activities](https://dom.spec.whatwg.org/#aborting-ongoing-activities)
- MDN: [`AbortController`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController),
  [`abort()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort),
  [`AbortSignal`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal),
  [`AbortSignal.abort()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/abort_static),
  [`any()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static),
  [`timeout()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static),
  [`reason`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/reason),
  [`throwIfAborted()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/throwIfAborted),
  [Using the Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
- Node.js: [`AbortController`](https://nodejs.org/api/globals.html#class-abortcontroller),
  [`timers/promises`](https://nodejs.org/api/timers.html#timers-promises-api),
  [`events.addAbortListener()`](https://nodejs.org/api/events.html#eventsaddabortlistenersignal-listener)

## Related files

- [PromiseCombinators.md](PromiseCombinators.md): `Promise.race` as a time limit without cancellation
- [ConcurrencyLimits.md](ConcurrencyLimits.md): one signal stops all workers of a pool
- [WebStreams.md](WebStreams.md): stop a pipe with a signal
- [AsyncErrors.md](AsyncErrors.md): handle the expected error, pass on the rest
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): close at the end of a block, whatever happened
- [Http.js](../05-Browser-Platform/Http.js): requests in the browser
- [AsyncTesting.js](../09-Testing/AsyncTesting.js): testing a cancellation
- [FetchAdvanced.md](../05-Browser-Platform/FetchAdvanced.md): a time limit and an own abort in one request
