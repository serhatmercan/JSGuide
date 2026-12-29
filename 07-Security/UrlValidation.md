# URL Validation

Examples: [UrlValidation.js](UrlValidation.js)

## What it is

An address from outside decides where something goes. Two attacks use this:

- **Open redirect:** your website sends the *browser* to an address from the request. The link begins with your domain,
  so the user trusts it, and ends on a foreign page, for example a copy of your login.
- **Server-Side Request Forgery (SSRF):** your *server* loads an address that a user has sent. The server reaches
  systems that the user cannot reach: internal services, databases, the metadata service of a cloud.

In both cases the address can be valid and still be wrong. Validation means: is this one of the places I want?

## When to use it

- A parameter such as `next` or `returnUrl` after the login: open redirect.
- An address for a picture, a preview, an import, a webhook or a PDF: SSRF.
- A host name or a path that you put into the address of an internal request: SSRF as well.

You do not need any check if the request contains only a name, and your own list turns it into an address. That is the
best solution for both attacks.

## How it works

**One parser.** `URL.parse()` returns the parts or `null`, `URL.canParse()` returns `true` or `false`. Resolve a
relative address against your own origin, as the browser does, and compare `origin`: scheme, host and port together. A
check on the text sees other parts than the browser:

| Check on the text | Accepts |
|---|---|
| `startsWith("https://shop.example")` | `https://shop.example.evil.example/`, `https://shop.example@evil.example/` |
| `includes("shop.example")` | the name anywhere, for example in the query |
| `endsWith("shop.example")` on the host | `evilshop.example` |
| `startsWith("/")` | `//evil.example`, an address with a host and without a scheme |

**Defences:**

| Defence | How | What it does not stop |
|---|---|---|
| Name instead of an address | a `Map` from name to address on the server | nothing left to check, but new targets need a change |
| Own origin only | resolve, compare `origin`, send the complete `href` | an open redirect on your own website |
| Allowlist of origins | a `Set` with scheme, host and port | a redirect from an allowed host; an allowed host with a changed DNS entry |
| Check each redirect | `redirect: "manual"`, the same check for each `Location`, a limit | a page that redirects with a script, which `fetch` does not run |
| Blocklist at the connection | `http.Agent` with a `net.BlockList`, an own agent for HTTPS | ranges missing in the list; internal services with a public address |
| Network rules | the server may open connections only to certain targets | the targets that are open |

**Why at the connection.** The name in an address says nothing about the target. Its owner can enter an internal address
in DNS, or first a public one for your check and then an internal one for the request (DNS rebinding). The option
`blockList` checks the address that the socket really uses, so there is no time between check and use.

**Forms of an address.** An IPv4 address can also be written as one number, in other number systems or inside an IPv6
address. The URL parser changes numbers to the normal form, so look at `hostname` after the parsing, not at the input.
`BlockList` recognizes IPv4 addresses inside `::ffff:…` when the type is `"ipv6"`.

> ⚠️ **HTTPS needs an own agent.** The Node.js documentation names `blockList` only for `new net.Socket()` and
> `net.createServer()`, not for `http`, `https` or `tls`. `http.Agent` applies it, because its connection is made like
> `net.createConnection()`. `https.Agent` and `tls.connect()` do not: they opened the connection anyway, without a
> warning (own test with Node.js 24.0, 24.24 and 26.15). The class `GuardedAgent` in the example file opens the
> connection itself. Test such a check with an address that must fail.

## Trade-offs

- **Allowlist or blocklist:** the allowlist is stronger and shorter. Use a blocklist only if every public host must be
  possible, as for webhooks, and add network rules.
- **`fetch` or `http.request`:** `fetch` is easier and has `redirect: "manual"`, but it does not take an `http.Agent`,
  so the blocklist needs a dispatcher of the `undici` package *(third-party)*. `http.request` takes the agent and never
  follows redirects.
- **One more hop or no redirects:** if your targets do not need redirects, use `redirect: "error"` and save the loop.
- **Detailed or short error:** "connection refused" and "not allowed" tell an attacker which internal ports are open.
  Log the reason, and answer with one text for all cases *(team advice)*.
- **Separate service:** a small service without access to the internal network can load foreign addresses. This limits
  the damage when a check fails.

## Common mistakes

- **`URL.canParse()` as a security check.** `javascript:alert(1)` and `file:///` can be parsed.
- **Only the first address checked.** `fetch` follows up to 20 redirects without asking you.
- **Path instead of the complete address.** The `pathname` of an own URL can begin with `//` and then leads to another
  host.
- **`check()` without the type.** `check("::1")` is `false`. A name such as `localhost` is `false` too. Ask `net.isIP()`
  first.
- **Name resolved, checked, then used by name.** The request asks DNS again and can get another answer.
- **Blocklist as an option of one request.** A connection that the agent reuses is not checked again. Give the list to
  an own agent.
- **User name in the address accepted.** `https://shop.example@evil.example/` looks like your shop. Refuse `username`
  and `password`.
- **Own headers for foreign hosts.** A request to an address from outside must not carry your internal token.
- **No limits.** Without a time limit and a maximum size, one address can keep your server busy.

## Version

- `URL.canParse()` is widely available. `net.BlockList` and the option `blockList` of a connection work in Node.js 24.0
  and later.
- `blockList.addCIDRs()` and the ready list `BlockList.PRIVATE_RANGES` exist since Node.js 24.21. The list has no range
  for `0.0.0.0`, multicast or `100.64.0.0/10`, so the example uses its own.

> ⚠️ **VERSION-DEPENDENT: `URL.parse()`.** Baseline newly available since 2024-09-16, in Node.js since 22.1. In older
> browsers use `new URL()` in a `try` block.

## Sources

- WHATWG URL Standard, sections read: [security considerations](https://url.spec.whatwg.org/#security-considerations),
  [hosts](https://url.spec.whatwg.org/#hosts-(domains-and-ip-addresses)), [origin](https://url.spec.whatwg.org/#origin),
  [URL rendering](https://url.spec.whatwg.org/#url-rendering), [URL class](https://url.spec.whatwg.org/#url-class)
- RFC 9110: [Redirection 3xx](https://www.rfc-editor.org/rfc/rfc9110#section-15.4); RFC 6890:
  [special-purpose addresses](https://www.rfc-editor.org/rfc/rfc6890#section-2.2)
- MDN: [Server Side Request Forgery](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/SSRF)
- Node.js: [`net.BlockList`](https://nodejs.org/api/net.html#class-netblocklist),
  [`new net.Socket()`](https://nodejs.org/api/net.html#new-netsocketoptions),
  [`agent.createConnection()`](https://nodejs.org/api/http.html#agentcreateconnectionoptions-callback),
  [`tls.connect()`](https://nodejs.org/api/tls.html#tlsconnectoptions-callback),
  [WHATWG URL API](https://nodejs.org/api/url.html#the-whatwg-url-api)
- OWASP (read 2026-12-25):
  [Server-Side Request Forgery Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html),
  [Unvalidated Redirects and Forwards](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)

## Related files

- [XSS.md](XSS.md): addresses in links, and `javascript:`
- [CORS.md](CORS.md): comparing the origin of a request
- [Framing.md](Framing.md): comparing the origin of a message, and windows with foreign pages
- [Injection.md](Injection.md): outside data in paths, commands and queries
- [Navigation.js](../05-Browser-Platform/Navigation.js): `URL`, `URLSearchParams` and routes in the page
- [HttpClient.js](../06-Node/HttpClient.js): agents, connections and time limits
- [HttpServer.md](../06-Node/HttpServer.md): the server that receives the address
