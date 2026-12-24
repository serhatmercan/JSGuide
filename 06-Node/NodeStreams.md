# Streams in Node.js

Examples: [NodeStreams.js](NodeStreams.js)

## What it is

A stream hands over data in portions, so a program can work with a file or an answer that is larger than its memory.
`Readable` is a source, `Writable` a destination, `Transform` sits in between, and `Duplex` is both, like a socket.

The important part is not the reading but the brake: a slow destination makes the source wait. This is called
backpressure. [WebStreams.md](../04-Async-and-Concurrency/WebStreams.md) explains the same idea with the standard
classes of the browser. This chapter is about the older classes from `node:stream`, which files, sockets, `zlib` and
HTTP use.

## When to use it

- The size is large, or somebody else decides it: uploads, exports, logs.
- The first bytes should arrive before the last ones exist.
- Data goes through several steps, for example read, compress, send.

For a small file of known size, `readFile` is shorter and faster. Connect streams with `pipeline()` from
`node:stream/promises`. Write an own class only if a generator is not enough.

## How it works

**The buffer.** Each side of a stream has a buffer with a threshold, `highWaterMark`. It counts bytes, or objects in
object mode. At the threshold `write()` returns `false`, and the source should stop until the event `drain`. The chunk
is still accepted: the threshold is a request to the writer, not a limit.

| Way to connect | Brake | Errors | End |
|---|---|---|---|
| `pipeline()` | yes | one promise; all streams are closed | promise |
| `for await` over a source | yes, by the loop | `try` / `catch`; the source is closed | end of the loop |
| `pipe()` | yes | each stream needs its own listener, nothing is closed for you | event `finish` |
| `on("data")` with `write()` | only if you check the result | each stream needs its own listener | events |

**Generators as steps.** `pipeline()` accepts iterables as the source, `async function*` as a step, and an `async`
function as the end. `await` and `yield` do the braking, and an error in the function rejects the promise.

**Own transforms.** `_transform(chunk, encoding, callback)` gets one chunk at a time. The next one comes only after
`callback()`. Pass an error as the first argument instead of throwing it: the documentation calls a throw there
undefined behaviour. `_flush(callback)` runs at the end, for data that is still kept.

**Chunks have no meaning.** Their borders come from the buffer or the network. A character, a line or a JSON object may
be cut in two. Keep the rest and join it with the next chunk, as `splitLines` does.

## Trade-offs

- **Generator or class.** A generator is shorter and has no `callback` to forget. A class has its own buffers for both
  sides and can be passed on as an object.
- **Node.js or web streams.** Web streams run in browsers, too. The Node.js classes are what files and servers offer.
  Stay with one kind, and convert at the border with `toWeb()` and `fromWeb()`. `pipeline()` takes both.
- **A larger `highWaterMark`** means fewer and larger steps, but more memory for every open stream. With 10,000
  connections that counts.
- **A stream cannot be undone.** If the source fails in the middle, the target has a part. Write files to a temporary
  name first, see [FileSystem.md](FileSystem.md). For an answer that has started, see [HttpServer.md](HttpServer.md).

## Common mistakes

- **`pipe()` without error handling.** If the source fails, the target stays open, and a file or a connection with it.
  And without a listener for `error` the process ends.
- **`false` from `write()` ignored.** Everything works in the test and fills the memory under load. The documentation
  even names it as a security problem: a client that does not read decides how much you keep.
- **An own `Transform` that never calls `callback()`.** There is no error and no end; the promise stays open. Every
  branch needs exactly one call. Check the early `return` first.
- **`on("data")` with an `async` function.** The stream does not wait for the promise, so all chunks run at the same
  time, and nobody sees a rejection. Use `for await`.
- **`chunk.toString()` per chunk.** It breaks characters of several bytes. Use `text()`, `setEncoding("utf8")` or
  `TextDecoder` with `{ stream: true }`.
- **Listener added too late.** After `on("data")` or `resume()` the data flows, also when nobody listens any more. Do
  not `await` something between creating the stream and connecting it.
- **`pipeline()` with the answer of a server, then an error page.** `pipeline()` has closed the connection by then, so
  the client sees no page. Check everything that can fail before you connect.
- **No limit.** A stream saves memory, not disk or time. Count the bytes, as `SizeLimit` does.
- **Several ways to read mixed.** Use one of `data`, `readable`, `pipe` and `for await` per stream.

## Performance

SHA-256 of a file of 400 MB, a new process for each run, median of 5:

| On Windows 11, 8 logical processors | Time, Node.js 24.24 | Time, Node.js 26.15 | Highest memory, 24.24 | Highest memory, 26.15 |
|---|---:|---:|---:|---:|
| `readFile`, then hash | 502 ms | 500 ms | 436 MB | 438 MB |
| `pipeline` with `createHash` | 695 ms | 711 ms | 70 MB | 69 MB |

The stream was slower and needed a sixth of the memory. An empty Node.js process already takes about 32 MB.

The same file read into a destination that needs 1 ms or more per chunk: with `write()` and no check, 425 MB were in use
after reading, in both versions. With `pipeline()` the process never used more than 53 MB (24.24) and 58 MB (26.15).

## Version

- `node:stream/promises` exists since Node.js 15, `node:stream/consumers` since 16.7.
- The default `highWaterMark` is 64 KiB, but 16 KiB on Windows. Object mode counts 16 objects. File streams use 64 KiB
  everywhere.

> ⚠️ **VERSION-DEPENDENT: `map()`, `filter()` and the other helpers of `Readable`.** Experimental in Node.js 24 and 26
> (stability 1, read 2026-12-24). The examples use generators instead.

## Sources

- Node.js: [`stream`](https://nodejs.org/api/stream.html) (complete),
  [utility consumers](https://nodejs.org/api/webstreams.html#utility-consumers)
- Node.js guides: [Backpressuring in streams](https://nodejs.org/en/learn/modules/backpressuring-in-streams),
  [How to use streams](https://nodejs.org/en/learn/modules/how-to-use-streams)

## Related files

- [WebStreams.md](../04-Async-and-Concurrency/WebStreams.md): the standard classes, `tee()` and `cancel()`
- [AsyncIteration.md](../04-Async-and-Concurrency/AsyncIteration.md): `for await` and generators
- [FileSystem.md](FileSystem.md): replace a file safely, read line by line
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): find out what stays in memory
- [HttpServer.md](HttpServer.md): bodies, large answers and slow clients
