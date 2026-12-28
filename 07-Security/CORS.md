# Cross-Origin Resource Sharing (CORS)

Examples: [CORS.js](CORS.js)

## What it is

A script may send requests to another origin, but the browser does not let it read the response. This rule is called the
*same-origin policy*. An origin is the scheme, the host and the port. With CORS headers a server makes an exception:
it names the origins that may read its responses. CORS opens a door. It is not a protection that you add.

## When to use it

- Your page and your API have different origins, and a script in the page has to read the API.
- A public API or public files that every website may read.
- Not needed when both have the same origin. A proxy under `/api` is often simpler than CORS headers.

## How it works

The browser sends the `Origin` header, the server answers with headers, and the **browser** decides:

1. **Simple request:** `GET`, `HEAD`, or `POST` with a content type that a form can send. It goes out at once. The
   browser only checks whether the script may read the response.
2. **Preflight:** other methods, own headers or `application/json`. The browser first sends `OPTIONS` without
   cookies. The real request follows only if the answer allows it.
3. **Credentials:** with `credentials: "include"` the server must name the origin exactly and send
   `Access-Control-Allow-Credentials: true`. `*` is not enough.

| Measure | What it does not stop |
|---|---|
| no CORS header | the request itself: a simple `POST` still changes data, see [CSRF.md](CSRF.md) |
| list of exact origins | an [XSS](XSS.md) hole in a listed origin: its scripts may read everything too |
| no `Access-Control-Allow-Credentials` | reading of data that needs no login, for example in an internal network |
| strict preflight answer | simple requests, and every client that is not a browser |
| `Vary: Origin` | a wrong list; it only keeps caches from mixing up the answers |

This is what Chrome 159 did with a page and a server on two ports of `127.0.0.1` (own test, 2026-12-23):

| Request of the page | Answer of the server | Script | Server |
|---|---|---|---|
| `GET` | no CORS header | `TypeError` | request arrived |
| `GET` with cookies | exact origin and `true` | reads it | request arrived |
| `GET` with cookies | `*` and `true` | `TypeError` | request arrived, with cookies |
| `GET` with cookies | exact origin and `True` | `TypeError` | request arrived, with cookies |
| `GET` | origin with `/` at the end | `TypeError` | request arrived |
| form `POST` with cookies | no CORS header | `TypeError` | request arrived, with cookies |
| `PUT`, or `POST` with JSON | no CORS header | `TypeError` | only `OPTIONS` arrived |
| `GET` with cookies from a sandboxed frame | `null` and `true` | reads it | request arrived, with the `SameSite=None` cookie |

## Trade-offs

- **`*` or a list:** `*` is right for data that anyone can load without a login, and caches work best with it. As soon
  as the answer depends on a user or on the network, use a list.
- **CORS or a proxy on your own origin:** a proxy needs no preflight, no cookie questions and no list, but it is one
  more part to run.
- **Cookies or a token in a header:** a token in `Authorization` needs no `Allow-Credentials`, but the script has to
  hold the token. See [TokenStorage.md](TokenStorage.md).
- **Long or short `Access-Control-Max-Age`:** a long time saves requests, a short time makes a changed list work sooner.
  Without the header it is 5 seconds, and browsers have their own upper limit.

## Common mistakes

- **`Origin` reflected without a check.** It makes the error message go away. With credentials, every website may then
  read the data of your users.
- **`null` allowed** "for local files". Every website can create a sandboxed frame that sends `Origin: null`.
- **`endsWith("shop.example")` or a loose pattern.** `evil-shop.example` passes. Compare the whole origin.
- **`*` together with credentials.** The browser refuses it. The answer is a list, not reflection.
- **`Vary: Origin` missing,** or sent only for allowed origins. A cache then gives one website the header of another.
  The result is an error that comes and goes.
- **CORS as access control.** Other clients send any `Origin` and read everything. Check the rights in each request.
- **Preflight behind the login.** `OPTIONS` has no cookies, so it gets 401 and the real request never starts.
- **`mode: "no-cors"` as a fix.** The request goes out, but the script gets an empty, unreadable response.
- **Headers missing on errors.** A 500 without CORS headers looks like a CORS error in the page.
- **Own response header is `null`.** Name it in `Access-Control-Expose-Headers`.

## Version

- CORS is widely available. `*` for methods, headers and exposed headers counts only without credentials.
- Browsers differ in the longest `Access-Control-Max-Age` they accept.

## Sources

- Fetch Standard: [CORS protocol](https://fetch.spec.whatwg.org/#http-cors-protocol),
  [CORS protocol and credentials](https://fetch.spec.whatwg.org/#cors-protocol-and-credentials),
  [CORS protocol and HTTP caches](https://fetch.spec.whatwg.org/#cors-protocol-and-http-caches)
- MDN: [CORS guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- web.dev: [Cross-Origin Resource Sharing](https://web.dev/articles/cross-origin-resource-sharing)
- OWASP (read 2026-12-23):
  [CORS Security](https://cheatsheetseries.owasp.org/cheatsheets/CORS_Security_Cheat_Sheet.html)

## Related files

- [Http.js](../05-Browser-Platform/Http.js), [AJAX.js](../05-Browser-Platform/AJAX.js): requests from the page
- [HttpServer.md](../06-Node/HttpServer.md): the server that sends the headers
- [FetchAdvanced.md](../05-Browser-Platform/FetchAdvanced.md): the `credentials` and `mode` options
