# Concurrency Limits

Examples: [ConcurrencyLimits.js](ConcurrencyLimits.js)

## What it is

A concurrency limit says how many asynchronous operations may be unfinished at the same time. JavaScript has
no built-in one for promises: a promise is already running when you get it, so the limit must sit in front of the
function call. Three forms are common:

- **Batches**: start N tasks, wait for all of them, start the next N.
- **Pool**: N workers (async functions, not threads) share one list. Each takes the next item as soon as it has
  finished the last one.
- **Limiter** (semaphore): a function `run(work)` that lets N calls through and queues the rest. With a limit
  of 1 it is a mutex.

## When to use it

- One list of work, and each item costs a connection, a file handle or a lot of memory: a pool.
- Calls from different places share one scarce resource: a limiter that all of them import.
- The other side works in packages, for example a bulk request: batches.
- Code reads a value, waits, and writes it back: a limiter with a limit of 1.

A few items with a known maximum need none of this; `Promise.all` is enough.

## How it works

The pool needs no counter. An iterator hands out each item once, so workers can share it:

```js
const oEntries = aItems.entries();
const runWorker = async () => {
    for (const [iIndex, xItem] of oEntries) {
        aResults[iIndex] = await work(xItem);  // the index keeps the order of the input
    }
};
await Promise.all([runWorker(), runWorker()]);
```

This is safe because one thread runs the code: between two `await` nobody else can call `next()`. With an async
generator as source it works too. Its `next()` calls wait in a queue, and an item is created only when a
worker asks for it.

The limiter keeps a counter and a queue of `resolve` functions. The end of a task must wake the next caller
in `finally`, or one error blocks a slot for good.

**Retry with backoff.** A busy server needs less work, not more. `retry()` in the example waits after each failure, and
four things belong to it:

| Part | Why |
|---|---|
| a random pause up to a limit that doubles | clients that failed together do not come back together |
| a last attempt | then the caller gets the error, and nobody waits for ever |
| an `AbortSignal`, also during the pause | no work for a caller who has left |
| only temporary errors, only what may run twice | a wrong password stays wrong, a payment could be made twice |

In HTTP, `GET`, `HEAD`, `PUT` and `DELETE` are *idempotent*: twice has the same effect as once. A `POST` is safe only if
the server recognises the second one, for example by a key that you send. If an answer has the header `Retry-After`,
wait at least that long. After a lost connection, RFC 9110 advises against more than one automatic repeat.

## Trade-offs

- **Batches or pool:** batches are three lines, but every batch lasts as long as its slowest task. A pool keeps all
  slots busy. Use batches only if the tasks take about the same time.
- **Reject at once or wait for the running tasks:** a pool on `Promise.all` tells the caller early, while other
  tasks still write data. Waiting first costs time, but afterwards nothing runs any more. Prefer waiting for
  write operations *(team advice)*.
- **Stop or collect errors:** stop if the results only make sense together. For an import of many rows, catch
  the error of each item and report all of them.
- **Limiter per module or per call:** a limiter created inside a function limits only that call. Ten requests that
  each create a limit of 5 run 50 tasks together.
- **Concurrency or rate:** "5 at the same time" is not "5 per second". With short tasks a pool of 5 can still
  send hundreds of requests per second; a rate limit of a server also needs a clock.
- **Retry around the limiter or inside:** `retry(() => run(load))` gives the slot back during the pause.
  `run(() => retry(load))` keeps it, so everything slows down, which a busy server may need *(team advice)*.
- **The number itself:** measure it. Too low wastes time; too high moves the queue to a place you do not see,
  such as the thread pool of Node.js (4 threads by default, used by `fs`, `zlib` and `dns.lookup()`).

## Common mistakes

- **A limit on promises instead of functions.** `run(load(1))` has already started the request. Pass a function:
  `run(() => load(1))`.
- **The belief that a rejected pool has stopped.** An array iterator has no `return()`, so the other workers go on
  through the whole list. Share an `AbortSignal` and check it before each item.
- **The same code with a generator behaves differently.** Leaving `for...of` closes a generator, and then the other
  workers get no more items. Do not rely on either; stop explicitly.
- **A slot that is freed before the next caller has it.** If the counter goes down first and the waiting caller
  raises it later, a new call can slip in between, and the limit is exceeded.
- **Nested use of one limiter.** A task that waits for `run()` inside `run()` holds a slot while it waits for one. When
  all slots do that, nothing moves again, and there is no error.
- **A limiter as protection across processes.** It lives in one JavaScript thread. Two tabs, workers or servers need
  Web Locks, `Atomics` ([SharedMemory.md](SharedMemory.md)) or a lock in the database.
- **Retries in several layers.** Three attempts each in the page, the service and the database driver can become 27
  calls. Choose one layer *(team advice)*.
- **A thousand tasks in the queue of a limiter.** The tasks are limited, but their closures and data are all in
  memory. For large inputs let a pool read from an iterator.

## Version

- All examples use only features that are widely available. `AbortSignal.any()` needs Node.js 20.3 or later.
- `readable.map(fn, { concurrency })` of Node.js streams is a built-in pool, but still experimental
  (stability 1) in Node.js 26.
- Web Locks (`navigator.locks`): widely available in browsers; experimental in Node.js since 24.5.

A standard semaphore is a proposal at stage 1 ("Concurrency Control", 2026-12-23); its API can still change.

## Sources

- ECMAScript: [`Promise.all`](https://tc39.es/ecma262/#sec-promise.all),
  [ForIn/OfBodyEvaluation](https://tc39.es/ecma262/#sec-runtime-semantics-forin-div-ofbodyevaluation-lhs-stmt-iterator-lhskind-labelset),
  [AsyncGenerator objects](https://tc39.es/ecma262/#sec-asyncgenerator-objects)
- MDN: [`Promise.all()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all),
  [iteration protocols](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols),
  [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API),
  [`LockManager.request()`](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request)
- Node.js: [`readable.map()`](https://nodejs.org/api/stream.html#readablemapfn-options),
  [`UV_THREADPOOL_SIZE`](https://nodejs.org/api/cli.html#uv_threadpool_sizesize),
  [`worker_threads.locks`](https://nodejs.org/api/worker_threads.html#worker_threadslocks)
- IETF: RFC 9110, [idempotent methods](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) and
  [`Retry-After`](https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3)
- TC39: [Concurrency Control](https://github.com/tc39/proposal-concurrency-control)

## Related files

- [PromiseCombinators.md](PromiseCombinators.md): what `Promise.all` does and does not do
- [Cancellation.md](Cancellation.md): the signal that stops the pool
- [AsyncIteration.md](AsyncIteration.md): the async generator that a pool can read from
- [AsyncErrors.md](AsyncErrors.md): handle the error of one item
- [HttpClient.js](../06-Node/HttpClient.js): one repeat after a reset of a reused connection
