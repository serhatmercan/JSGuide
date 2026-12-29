# Fetch: Options and Answers

Examples: [FetchAdvanced.js](FetchAdvanced.js)

## What it is

`fetch()` has two steps. The promise resolves when the headers are there. The body arrives afterwards, and reading it is
a second promise. Most mistakes come from mixing up the two, or from expecting that a promise which resolves means
success.

## When to use it

- Every request of a page. [Http.js](Http.js) has the basic form.
- The options of this chapter when you need a time limit, progress, cookies for another origin, or a request that
  survives the end of the page.
- Not for progress of an *upload*: `fetch` does not report it, `XMLHttpRequest` does.

## How it works

Four things can go wrong, and each one shows up at another place:

| What happened | Where you see it |
|---|---|
| the server said no | `ok` is `false`, `status` says why; no exception |
| no answer, CORS, wrong call | `fetch()` rejects with a `TypeError` without a reason |
| time limit or cancellation | `TimeoutError` or `AbortError`, also while reading the body |
| the body is not what you expect | `json()` rejects with a `SyntaxError`, also for 204 |

```js
const oSignal = AbortSignal.any([AbortSignal.timeout(5000), oUserSignal]);
const oResponse = await fetch("/api/orders", { signal: oSignal });
if (!oResponse.ok) throw new Error(`Status ${oResponse.status}`);
const aOrders = await oResponse.json();
```

The options that change what is sent or what you get:

| Option | Default | Good to know |
|---|---|---|
| `credentials` | `same-origin` | `include` also allows cookies for other origins, `omit` sends none |
| `mode` | `cors` | `no-cors` gives an *opaque* answer: status 0, no headers, no body |
| `cache` | `default` | `no-store` skips the cache, `reload` renews it, `no-cache` asks the server first |
| `redirect` | `follow` | `error` refuses; `manual` tells only that there was one, not where it leads |
| `keepalive` | `false` | goes on after the page is closed; 64 KiB for all running requests together |

**Body types.** The browser sets `Content-Type` for `FormData` and `URLSearchParams`. A JSON text counts as
`text/plain`, so there you set the header yourself.

## Trade-offs

- **`clone()` or read once and pass the value on:** a clone is needed when two places want the body itself, for example
  a cache. It holds everything in memory that the slower reader has not read. Passing the parsed value on costs nothing.
- **Progress in percent or in bytes:** percent needs `Content-Length`, and it is wrong with compression. For another
  origin you cannot even see the compression: CORS shows `Content-Length` to the script, but not `Content-Encoding`.
  Bytes always work.
- **`keepalive` or `sendBeacon()`:** `keepalive` allows other methods, headers and reading the answer. `sendBeacon()` is
  one line and only for `POST`. Both are for small data: MDN names 64 KiB for each. For `keepalive`, the standard counts
  every request until the body of its answer has ended.
- **Your own function or a library:** a function of twenty lines covers status, JSON and a time limit. When you add
  retries, look at [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md) first *(team advice)*.
- **A time limit in the page or on the server:** the page stops waiting, but the server may go on. After a write, ask
  for the state before you repeat it *(team advice)*.

## Common mistakes

- **No check of `ok`.** An error page is then taken for data, or it ends in a `SyntaxError` that hides the status.
- **`json()` on every answer.** 204 has no body. An error page of a proxy is HTML.
- **`mode: "no-cors"` against a CORS error.** The error message is gone, and so is the answer. Headers that are not
  allowed are dropped without a word.
- **`Content-Type: multipart/form-data` set by hand.** The boundary is missing, and the server cannot split the parts.
- **`credentials: "include"` and still no cookie.** For another website the cookie also needs `SameSite=None` and
  `Secure`, see [CSRF.md](../07-Security/CSRF.md). Some browsers block or separate third-party cookies in any case.
- **Every `TypeError` reported as "you are offline".** A `GET` with a body or a CORS problem looks the same. The console
  of the browser has the details, your code does not.
- **An abort shown as an error.** The user has cancelled on purpose. Say nothing.
- **A `Request` object used twice.** Its body can be sent once. Send a `clone()`.
- **`Cookie` or `Host` set as a header.** The browser ignores it.
- **The signal forgotten while reading.** If the body is read outside the `try`, the time limit ends in an unhandled
  rejection.

## Version

- `fetch`, `Request`, `Response`, `Headers` and the options in the table except `keepalive`: widely available.
  `AbortSignal.any()` since 2026-09-19, `AbortSignal.timeout()` since 2026-10-18.

> ⚠️ **VERSION-DEPENDENT: `keepalive`.** Baseline newly available since 2024-11-26 (Firefox 133 was the last).

> ⚠️ **VERSION-DEPENDENT: a stream as request body** (with `duplex: "half"`). Baseline newly available since 2026-12-14.
> MDN names HTTP/2 or HTTP/3 as a condition. Own test over HTTP/1.1, 2026-12-28: Chrome and Edge 159 reject with a
> `TypeError`, Firefox 162 sends it. A stream cannot be sent a second time after a redirect.

## Sources

- WHATWG Fetch: [Request class](https://fetch.spec.whatwg.org/#request-class),
  [Response class](https://fetch.spec.whatwg.org/#response-class),
  [`keepalive` limit](https://fetch.spec.whatwg.org/#concept-http-network-or-cache-fetch),
  [headers that CORS shows](https://fetch.spec.whatwg.org/#cors-safelisted-response-header-name)
- MDN: [Using the Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch),
  [`RequestInit`](https://developer.mozilla.org/en-US/docs/Web/API/RequestInit),
  [`Response.clone()`](https://developer.mozilla.org/en-US/docs/Web/API/Response/clone),
  [`Response.type`](https://developer.mozilla.org/en-US/docs/Web/API/Response/type),
  [`Request.cache`](https://developer.mozilla.org/en-US/docs/Web/API/Request/cache),
  [`Request.mode`](https://developer.mozilla.org/en-US/docs/Web/API/Request/mode),
  [third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies),
  [using `FormData`](https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest_API/Using_FormData_Objects)

## Related files

- [Http.js](Http.js): a class for error answers, and a page that uses it
- [Cancellation.md](../04-Async-and-Concurrency/Cancellation.md): signals in your own functions
- [WebStreams.md](../04-Async-and-Concurrency/WebStreams.md): reading a body in parts, and backpressure
- [CORS.md](../07-Security/CORS.md): what the server must allow for `include`
- [HttpCaching.md](../08-Performance-and-Memory/HttpCaching.md): the headers behind the `cache` option
- [RuntimeValidation.md](../11-TypeScript-Interop/RuntimeValidation.md): checking the data of an answer
- [HttpClient.js](../06-Node/HttpClient.js): requests in Node.js
