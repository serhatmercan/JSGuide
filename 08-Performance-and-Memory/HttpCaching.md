# HTTP Caching

Examples: [HttpCaching.js](HttpCaching.js)

## What it is

The fastest request is the one that is not sent. With a few response headers the server tells every cache on the way
what it may keep, for how long, and when it has to ask again.

There are two kinds of caches. The **private** cache belongs to one user: the browser. A **shared** cache serves many
users: a CDN or a reverse proxy. A mistake in the first shows an old page. A mistake in the second shows a user the data
of somebody else.

## When to use it

- Always set `Cache-Control`. Without it the cache decides itself how long a response is good.
- Files with a hash in the name: keep them for a year.
- HTML and data under a fixed address: store, but ask each time.
- Personal data: only in the browser, or not at all.

A service worker has its own cache, which your code controls, see
[ServiceWorker.md](../05-Browser-Platform/ServiceWorker.md). This chapter is about the cache that only knows headers.

## How it works

A stored response is **fresh** until its age reaches `max-age`. A fresh response is used without a request. After that
it is **stale**, and the cache asks the server with a condition:

```http
GET /index.html
If-None-Match: "5ecbdfa6"

304 Not Modified
```

`ETag` names the version of the content. If the client already has it, the server answers 304 without a body, and the
stored response counts as fresh again. That saves the transfer, not the round trip.

| Response | `Cache-Control` | Effect |
|---|---|---|
| `app.5ecbdfa6.js` | `max-age=31536000, immutable` | no request for a year; new content gets a new name |
| `index.html` | `no-cache` | stored, but the server is asked each time |
| `/account/orders` | `private, no-cache` | the same, only in the browser |
| token, one-time code, bank data | `no-store` | not stored anywhere |
| news list, prices for display | `max-age=60, stale-while-revalidate=300` | at once from the cache, renewed in the background |

The two parts belong together: the HTML is always checked and names the current files; the files themselves are never
checked. Put the new files on the server before the new HTML, and keep the old ones for a while, because open pages may
still load them *(team advice)*.

**`Vary`** lists the request headers that change the response. The cache keeps the versions apart and uses one only if
these headers are the same. `s-maxage` sets another time for shared caches, for example a CDN that you can clear
yourself.

## Trade-offs

| Decision | Gain | Price |
|---|---|---|
| long `max-age` with a hashed name | no requests at all | needs a build step or a server that creates the names |
| long `max-age` with a fixed name | no requests at all | you cannot take it back: the browser does not ask |
| `no-cache` with `ETag` | always current | one round trip per use |
| `stale-while-revalidate` | fast and nearly current | the user sees the old version once more |
| `no-store` | nothing remains in a cache | every use is a full transfer; can prevent the back/forward cache |

- **`private, no-cache` or `no-store`.** For most personal pages the first is enough. Use `no-store` for what must not
  remain on the device. Neither is encryption or access control.
- **`ETag` from the content or from the file time.** A hash is the same on every server. A time or an inode may differ
  from server to server, and then the 304 never comes *(team advice)*.

## Common mistakes

- **`no-cache` read as "do not cache".** It stores the response and asks before each use. "Do not store" is `no-store`.
- **`max-age` on HTML.** After a release, visitors keep the old page, and with it the old file names, until the time is
  over.
- **No `Cache-Control` at all.** Then a cache may guess, typically 10 percent of the time since `Last-Modified`. A file
  from two years ago stays for weeks.
- **`Vary` missing.** The first language, or the header for the first origin, is given to everyone. See
  [CORS.md](../07-Security/CORS.md) for `Vary: Origin`.
- **`Vary: User-Agent` or `Vary: Cookie`.** There are so many values that hardly any response is used twice. For
  personal content use `private`.
- **Personal data without `private`.** A cookie in the request does not stop a shared cache from storing the response.
- **`no-store` added later.** It does not delete what is already stored under this address.
- **`ETag` or `Vary` forgotten in the 304.** The 304 must carry the same `ETag`, `Vary` and `Cache-Control` as the 200.
- **`fetch` in Node.js expected to cache.** It has no HTTP cache; `cache: "force-cache"` changes nothing. Servers need a
  cache of their own, see [MemoryLeaks.md](MemoryLeaks.md) for its limit.

## Performance

Not times, but requests, which matter more: two calls of `fetch` for the same address from one page, counted by the
server.

| Response header | Chrome 159 | Node.js 24.24 and 26.15 |
|---|---|---|
| `max-age=60` | 1 request | 2 requests |
| `no-cache` with `ETag` | 200, then 304 | not measured |
| `no-store` with `ETag` | 200, then 200 | not measured |
| only `Last-Modified`, from 2024 | 1 request (the browser guesses) | not measured |
| none | 2 requests | not measured |
| `max-age=60`, another language, no `Vary` | 1 request, wrong language | not measured |
| the same with `Vary` | 2 requests, both right | not measured |
| `max-age=1, stale-while-revalidate=60`, after 2.3 s | old response at once, 304 in the background | not measured |

## Version

- `Cache-Control`, `ETag` and `Vary` work in all browsers, `stale-while-revalidate` from Chrome 75, Firefox 68 and
  Safari 14.

> ⚠️ **VERSION-DEPENDENT: `immutable`.** In Firefox and Safari, not in Chrome (read 2026-12-24). It avoids the question
> to the server when the user reloads the page. Other browsers ignore it, so it does no harm.

## Sources

- IETF: [RFC 9111, HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111.html) (sections 3, 4.1, 4.2 and 5.2.2),
  [RFC 9110, HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html) (sections 13.1.2 and 15.4.5),
  [RFC 8246, `immutable`](https://www.rfc-editor.org/rfc/rfc8246.html),
  [RFC 5861, `stale-while-revalidate`](https://www.rfc-editor.org/rfc/rfc5861.html)
- MDN: [HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching),
  [`Cache-Control`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control),
  [`Vary`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary)
- web.dev: [HTTP cache](https://web.dev/articles/http-cache)
- Node.js: [HTTP](https://nodejs.org/api/http.html), [`fetch`](https://nodejs.org/api/globals.html#fetch)

## Related files

- [WebVitals.md](WebVitals.md): what fewer requests change for the user
- [CORS.md](../07-Security/CORS.md): `Vary: Origin`
- [TokenStorage.md](../07-Security/TokenStorage.md): where personal data and tokens belong
- [Http.js](../05-Browser-Platform/Http.js): requests with `fetch`
- [HttpServer.md](../06-Node/HttpServer.md): the server that sends the headers
- [ResourceLoading.md](ResourceLoading.md): the order of the requests that remain
- [ServiceWorker.md](../05-Browser-Platform/ServiceWorker.md): a cache that your code controls
- [Bundling.md](../10-Modules-and-Tooling/Bundling.md): hashed names from a build
