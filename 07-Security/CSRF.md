# Cross-Site Request Forgery (CSRF)

Examples: [CSRF.js](CSRF.js)

## What it is

The browser adds cookies to a request by itself, also when another website has started the request. That website cannot
read the response, but it does not need to: the server has already changed the data in the name of the user. The
cookie proves who the user is. It does not prove that the user wanted the request.

## When to use it

You need a defence when both are true:

- The server recognizes the user by something that the browser sends by itself: a cookie, HTTP authentication or a
  client certificate.
- The request changes something. Login and logout count too.

An API that reads a token only from the `Authorization` header does not have this problem.

## How it works

| Defence | How | What it does not stop |
|---|---|---|
| Fetch Metadata | reject changes unless `Sec-Fetch-Site` is `same-origin` or `none` | clients without the header: compare `Origin` as a second step |
| Token | a secret value in the form or in a header, tied to the session | a script in your own origin, which can read the token |
| Only JSON or an own header | a form cannot send it, so the browser asks first with a preflight | another origin that your [CORS](CORS.md) headers allow |
| `SameSite` cookie | the browser leaves the cookie out | requests from your subdomains and other ports; `Lax`: `GET` navigations |
| Ask again | password or passkey before an important change | little, but it costs the user time |

No defence in this table stops [XSS](XSS.md). A script in your own page sends requests that look right in every way.

`SameSite` compares *sites*, not origins. `a.shop.example` and `b.shop.example` are one site. This is what Chrome 159
sent to a server on `127.0.0.1` (own test, 2026-12-23):

| Request | `Sec-Fetch-Site` | Cookies that were sent |
|---|---|---|
| form `POST` from another port of `127.0.0.1` | `same-site` | all, also `Strict` |
| form `POST` from a sandboxed frame | `cross-site` | only `None` |
| page with a foreign origin loads a new page in the tab (`GET`) | `cross-site` | all except `Strict` |
| the same page sends a form (`POST`), whole tab | `cross-site` | `None`, and **the cookie without `SameSite`** |
| address opened directly | `none` | all |

The fourth row surprises many: a cookie without the attribute is not the same as `Lax`. Browsers that use `Lax` as the
default may still send a new cookie with a `POST` for about two minutes.

## Trade-offs

- **Fetch Metadata or token:** the header needs a few lines on the server and no change in the page. It arrives only
  over HTTPS or on the local computer, and a proxy may remove it. A token works everywhere, but every form must carry
  it.
- **Token in the session or signed token:** a stored token is simple if you have sessions on the server. A signed token
  needs no storage, but it must contain the session, or a token of one user works for another.
- **New token per request or per session:** per request breaks the back button and a second tab. Per session is enough
  in most cases.
- **`Strict` or `Lax`:** `Strict` also drops the cookie for a normal link from an e-mail, so the user looks logged out.
  One solution is two cookies: `Lax` for reading and `Strict` for changes.
- **Own code or framework:** use the protection of your framework, if it has one *(team advice)*. Know which routes it
  leaves out.

## Common mistakes

- **`SameSite` as the only defence.** One subdomain with a hole or with foreign content is enough. It is a second line.
- **`GET` changes data.** `Lax` cookies come along with a link, and Fetch Metadata checks usually let navigations pass.
- **Method override.** A framework that turns `GET` with `_method=POST` into a change opens the same hole.
- **Missing header accepted.** `if (sOrigin && sOrigin !== sOwn)` lets a request without `Origin` pass. Nothing known
  means no.
- **`same-site` accepted** without thinking about who runs the other subdomains.
- **Cookie compared with a form field** and nothing else. A subdomain can set cookies for the whole domain, so it can
  set both values. Tie the token to the session, and name the cookie with `__Host-`.
- **Content type not checked.** A JSON API that also parses `text/plain` can be called by a form.
- **Token in the URL.** It ends up in logs, in the history and in the `Referer` header.
- **Own origin taken from `Host`** behind a proxy. Write it into the configuration.

## Version

- `Sec-Fetch-Site`: Chrome 76, Firefox 90, Safari 16.4 (read 2026-12-23). `Sec-Fetch-User` is not in Safari, so do not
  build a check on it.
- `SameSite` is widely available. `Lax` as the default is not in every browser: always write the attribute.
- The cookie rules are from the draft that will replace RFC 6265. It is not an RFC yet.

## Sources

- W3C: [Fetch Metadata Request Headers](https://w3c.github.io/webappsec-fetch-metadata/)
- IETF draft (RFC 6265bis):
  [`SameSite`](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis-22#section-5.6.7),
  [security considerations](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis-22#section-8)
- MDN: [Cross-site request forgery](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF),
  [`Sec-Fetch-Site`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site)
- web.dev: [Fetch Metadata](https://web.dev/articles/fetch-metadata),
  [SameSite cookies explained](https://web.dev/articles/samesite-cookies-explained)
- OWASP (read 2026-12-23):
  [Cross-Site Request Forgery Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

## Related files

- [CORS.md](CORS.md): who may read the response
- [Framing.md](Framing.md): your page in a foreign frame, where the user clicks without knowing it
- [AJAX.js](../05-Browser-Platform/AJAX.js), [Http.js](../05-Browser-Platform/Http.js): requests from the page
- [WebSocketAndSSE.js](../05-Browser-Platform/WebSocketAndSSE.js): a WebSocket needs the check of `Origin`, too
- [HttpServer.md](../06-Node/HttpServer.md): methods, status codes and errors of a server
