# Web Streams

Examples: [WebStreams.js](WebStreams.js)

## What it is

Web streams process data in pieces (*chunks*) instead of loading everything first. They are a WHATWG standard, so
the same code runs in browsers and in Node.js.

| Class | Role | You write |
|---|---|---|
| `ReadableStream` | source | `start`, `pull`, `cancel` |
| `WritableStream` | destination (*sink*) | `start`, `write`, `close`, `abort` |
| `TransformStream` | a writable and a readable side with a step in between | `start`, `transform`, `flush` |

Node.js has its own, older streams in `node:stream`. They are different classes with the same idea.

## When to use it

- The data is large or endless, and the first part is already useful: downloads, logs, answers of a language model.
- Data goes through several steps: decompress, decode, split into lines, parse.
- The code must run in a browser, too. In code for Node.js only, `node:stream` is the native choice of `fs` and `http`.
- **Not** for small bodies: `await oResponse.json()` is simpler and enough.

## How it works

```js
await oResponse.body
    .pipeThrough(new DecompressionStream("gzip"))
    .pipeThrough(new TextDecoderStream())
    .pipeTo(oSink);
```

Each stream has a queue and a *high water mark*. The difference between the two is `desiredSize`. While it is above
zero, the stream calls `pull()`. At zero or below it asks only if a reader is waiting already. Through a pipe this
signal travels from the slow end to the source. That is *backpressure*, and it keeps the memory small.

Defaults: a queue counts chunks and its high water mark is 1. The readable side of a `TransformStream` has 0.

A pipe also passes on the end and the errors:

| Event | Effect on the other side | Switch it off with |
|---|---|---|
| source ends | sink is closed | `preventClose` |
| source fails | sink is aborted | `preventAbort` |
| sink fails | source is cancelled | `preventCancel` |

The promise of `pipeTo()` rejects with the first error. `pipeThrough()` returns the next stream, not a promise; its
errors arrive at the end of the chain.

A stream with a reader, a writer or a pipe is *locked*: nobody else can use it.

## Trade-offs

- **Pipe or loop:** a pipe handles backpressure, errors and cancellation. A `for await` loop is easier to read for the
  last step. A reader with `read()` gives full control, and you must release and cancel yourself.
- **Small or large high water mark:** a larger queue hides short delays, but costs memory and lets the source work ahead
  for data that nobody may want.
- **Chunks or bytes:** the default queue counts a chunk of 1 MB as one. Use `ByteLengthQueuingStrategy` if the size
  varies.
- **`tee()` or read twice:** `tee()` needs only one request, but the source follows the faster branch. The other one
  buffers everything it has not read. Read both branches at the same time.
- **Web or Node.js streams:** `Readable.fromWeb()` and `Readable.toWeb()` convert between them. Convert once at the
  border of your code, not in every function *(team advice)*.

## Common mistakes

- **`enqueue()` in a loop inside `start()`.** The method never refuses. The whole source lands in memory. Produce in
  `pull()`, or pause the source when `desiredSize` is zero or less.
- **`write()` without `ready`.** `write()` never blocks either. Wait for `oWriter.ready` before each call. Waiting for
  the promise of `write()` works too, but then the queue is never used.
- **One `TextDecoder.decode()` per chunk.** A chunk can end in the middle of a character. Use `TextDecoderStream`.
- **A chunk taken for a line or a message.** The network decides where chunks end. Keep the incomplete rest until the
  next chunk, and send it in `flush()`.
- **Body read twice.** The second read rejects with a `TypeError`. Call `clone()` first, with the memory cost of
  `tee()`.
- **A reader that is simply dropped.** The source goes on holding its connection. Call `cancel()`; `break` in
  `for await` does it for you.
- **`preventCancel` forgotten.** After `break` the stream is over. To go on reading, loop over
  `oStream.values({ preventCancel: true })`.
- **`close()` and `abort()` mixed up.** `close()` first writes what is in the queue; `abort()` throws it away.
- **Only one branch of `tee()` cancelled.** The source goes on, and the promise of the first `cancel()` stays pending
  until the second branch is cancelled as well.

## Version

- The three classes, `pipeTo()`, `tee()`, `TextDecoderStream` and `CompressionStream` with gzip: widely available.
  Node.js has them as globals since version 18, stable since version 21.

> ⚠️ **VERSION-DEPENDENT: `for await` over a `ReadableStream`.** Baseline newly available since 2026-09-14 (Safari 27
> was the last). For older browsers, read with `getReader()` in a loop. Node.js 24 and 26 support it.

- `ReadableStream.from()`: in Node.js since 20.6, in Firefox and Safari, but not in Chrome (2026-12-23).
- Byte streams with your own buffer (`type: "bytes"`, BYOB reader): Baseline newly available since 2026-03-24.
- Moving a `ReadableStream` to a worker with `postMessage`: Baseline newly available since 2026-09-14.

## Sources

- WHATWG: [Streams Standard](https://streams.spec.whatwg.org/), sections
  [Model](https://streams.spec.whatwg.org/#model),
  [`ReadableStream`](https://streams.spec.whatwg.org/#rs-class),
  [`WritableStream`](https://streams.spec.whatwg.org/#ws-class),
  [`TransformStream`](https://streams.spec.whatwg.org/#ts-class),
  [queuing strategies](https://streams.spec.whatwg.org/#qs-api)
- MDN: [Streams API](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API),
  [concepts](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Concepts),
  [readable streams](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_readable_streams),
  [writable streams](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_writable_streams),
  [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream),
  [its constructor](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream/ReadableStream),
  [`from()`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream/from_static),
  [`pipeTo()`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream/pipeTo),
  [`tee()`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream/tee),
  [`TransformStream`](https://developer.mozilla.org/en-US/docs/Web/API/TransformStream),
  [`WritableStreamDefaultWriter`](https://developer.mozilla.org/en-US/docs/Web/API/WritableStreamDefaultWriter)
- Node.js: [Web Streams API](https://nodejs.org/api/webstreams.html),
  [`Readable.fromWeb()`](https://nodejs.org/api/stream.html#streamreadablefromwebreadablestream-options),
  [`Readable.toWeb()`](https://nodejs.org/api/stream.html#streamreadabletowebstreamreadable-options)
- web.dev: [Streams, the definitive guide](https://web.dev/articles/streams)

## Related files

- [AsyncIteration.md](AsyncIteration.md): the loop that reads a stream, and what `break` does
- [Cancellation.md](Cancellation.md): the signal for `pipeTo()`
- [Http.js](../05-Browser-Platform/Http.js): requests whose `body` is a stream
- [FetchAdvanced.md](../05-Browser-Platform/FetchAdvanced.md): progress of a download, a stream as request body
