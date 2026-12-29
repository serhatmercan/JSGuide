# HTTP Server without a Framework

Examples: [HttpServer.js](HttpServer.js)

## What it is

`node:http` turns connections into pairs of `request` and `response`. Both are streams, see
[NodeStreams.md](NodeStreams.md). Frameworks use the same module, so limits, timeouts and a clean stop are your task
with a framework, too.

## When to use it

- **Without a framework:** a health check, an internal tool, a small service, or a test server.
- **With a framework:** many routes, checked input, uploads, sessions. Writing these yourself costs more than it saves.
- **Behind a proxy:** for a public service. The Node.js guide on security recommends one against slow clients, and it
  can also take over TLS, compression and static files *(the last three are team advice)*.

## How it works

One connection carries many requests, one after the other. Therefore the server must know where a body ends: by
`Content-Length`, or by portions (`Transfer-Encoding: chunked`). It has to read the body to its end or close the
connection after the answer.

**An answer has two parts.** The status and the headers go out first, and nobody can take them back. After that an error
can only be shown by breaking off the connection: `response.destroy()`. The missing end tells the client that the answer
is not complete.

**Four timeouts** protect the server, each against something else:

| Property | Default | Limits | After it |
|---|---|---|---|
| `headersTimeout` | 60 s | the time until all headers are there | 408, connection closed |
| `requestTimeout` | 300 s | the time until the whole request is there | 408, connection closed |
| `keepAliveTimeout` | 5 s | the pause between two requests | connection closed |
| `timeout` | none | silence on the connection, also while you calculate | connection closed |

The first two are checked every 30 seconds (`connectionsCheckingInterval`), so a client may stay a little longer. None
of them limits your own work. For that, use `AbortSignal.timeout()` on the calls you make, see
[Cancellation.md](../04-Async-and-Concurrency/Cancellation.md).

**Stopping** has an order. [Process.md](Process.md) shows it for the process; this is the part of the server:

1. `server.close()` refuses new connections and closes those that are idle at this moment.
2. Running requests get their answer, now with `Connection: close`. Without this header, a connection that was busy
   stays open until the client leaves or `keepAliveTimeout` is over.
3. After a time limit, `server.closeAllConnections()` ends the rest.

## Trade-offs

- **Refuse a large body: read on or close.** RFC 9110 allows both. If you close while the client is still sending, the
  client may never see the 413. In the test, `fetch` reported `ECONNRESET` for a body of 5 MB when the answer had
  `Connection: close`, and 413 when the server read on. Reading on costs bandwidth, but no memory.
- **Short or long `keepAliveTimeout`.** Short frees connections early. Behind a proxy it should be longer than the time
  the proxy keeps its connections. Otherwise the proxy sends a request into a connection that is just closing *(team
  advice)*.
- **Repeat a request.** RFC 9110 allows it without further knowledge only for idempotent methods such as `GET` and
  `PUT`. Say with `503` and `Retry-After` when a client should come back.

## Common mistakes

- **The body read without a limit.** `text(request)` or `data += chunk` lets the client decide how much memory you use.
  Count the bytes. `Content-Length` alone is not enough, because it is missing when a body comes in portions.
- **An `async` handler without `try`.** `http` ignores the promise. A rejection ends the process, or the client waits
  for an answer that never comes. Wrap all handlers in one place, see
  [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md).
- **`oError.message` sent to the client.** It may contain paths, SQL or names of hosts. Log it, and answer with a
  neutral text.
- **`writeHead(500)` after the first `write()`.** It throws `ERR_HTTP_HEADERS_SENT`. Ending with `response.end()`
  instead is worse: the client takes half of the data for all of it.
- **A slow client forgotten.** Without `pipeline()` or a check of `write()`, a client that does not read fills your
  memory.
- **Work that goes on after the client has left.** With `pipeline()`, the source is closed. For other work, listen to
  `close` of the response and check `writableFinished`.
- **`server.close()` and then waiting forever.** Open downloads and event streams never end by themselves. Set a time
  limit.
- **`listen(3000)` without an address.** The server then accepts connections from all networks. Use `127.0.0.1` for
  local tools.
- **`request.url` or `Host` trusted.** Both come from the client. `new URL("//", sBase)` throws, so one request can
  cause a 500. Use `URL.parse()` and check the result for `null`.
- **CORS or CSRF taken as access control.** See [CORS.md](../07-Security/CORS.md) and [CSRF.md](../07-Security/CSRF.md).

## Version

- `server.close()` closes idle connections since Node.js 19. `closeIdleConnections()` is only needed for older versions.
- The documentation (read 2026-12-24) gives two defaults for `keepAliveTimeout`: 5 s for the property and 65 s for the
  option of `createServer`. Node.js 24.24 and 26.15 both used 5 s.
- The documentation says that a request which exceeds `requestTimeout` never reaches your function. In the test it did
  as soon as the headers were complete, and then reading the body failed with `ECONNRESET`.

> ⚠️ **VERSION-DEPENDENT: `request.signal`.** Since Node.js 24.16. It is aborted when the client leaves, so you can pass
> it on to `fetch` or a query. Until 24.20 it was aborted after a normal end, too.

> ⚠️ **VERSION-DEPENDENT: `URL.parse()`, `ReadableStream.from()` and a stream as a request body.** All three are in
> Node.js 24 and 26. In browsers, `URL.parse()` is Baseline newly available since 2024-09-16 and the stream body with
> `duplex` since 2026-12-14. `ReadableStream.from()` is not Baseline, Chrome does not have it (read 2026-12-25).

## Sources

- Node.js, sections read: [`http.Server`](https://nodejs.org/api/http.html#class-httpserver),
  [`http.ServerResponse`](https://nodejs.org/api/http.html#class-httpserverresponse),
  [`http.IncomingMessage`](https://nodejs.org/api/http.html#class-httpincomingmessage),
  [`http.createServer()`](https://nodejs.org/api/http.html#httpcreateserveroptions-requestlistener),
  [`server.listen()` in `net`](https://nodejs.org/api/net.html#serverlisten)
- Node.js guides: [Anatomy of an HTTP transaction](https://nodejs.org/en/learn/http/anatomy-of-an-http-transaction),
  [Security best practices](https://nodejs.org/en/learn/getting-started/security-best-practices) (denial of service)
- RFC 9110: [idempotent methods](https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2),
  [413](https://www.rfc-editor.org/rfc/rfc9110#section-15.5.14),
  [503](https://www.rfc-editor.org/rfc/rfc9110#section-15.6.4)
- RFC 9112: [body length](https://www.rfc-editor.org/rfc/rfc9112#section-6.3),
  [persistent connections](https://www.rfc-editor.org/rfc/rfc9112#section-9.3),
  [closing](https://www.rfc-editor.org/rfc/rfc9112#section-9.6)

## Related files

- [Process.md](Process.md): the signal, the order of the stop, and the exit code
- [HttpCaching.md](../08-Performance-and-Memory/HttpCaching.md): `ETag` and `Cache-Control`
- [ContentSecurityPolicy.md](../07-Security/ContentSecurityPolicy.md): the most important header of a page
- [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md): not more work at once than the server can do
- [AsyncContext.md](AsyncContext.md): a request ID in every log line
- [IntegrationTests.js](../09-Testing/IntegrationTests.js): a server on a free port for each test
- [UnstableTests.md](../09-Testing/UnstableTests.md): why an example here no longer waits a fixed time
- [RuntimeValidation.md](../11-TypeScript-Interop/RuntimeValidation.md): checking the body of a request
- [HttpClient.js](HttpClient.js): the other side, reused connections and the reset at the end of `keepAliveTimeout`
