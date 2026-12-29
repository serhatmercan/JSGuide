# Token Storage

## What it is

After the login the browser needs a proof for the next requests: a session ID or a token. Whoever has it is the user.
This chapter is about where the browser keeps it, how long it is valid, and what happens when somebody steals it. It has
no example file, because the important part happens in the headers of the server.

## When to use it

- Before you write `localStorage.setItem("token", …)`.
- When you choose between a session on the server and a signed token such as a JWT.
- When you plan logout, "stay logged in", or the end of all sessions after a changed password.

## How it works

Start with a random session ID in a cookie, and keep everything else on the server:

```http
Set-Cookie: __Host-Session=<random value>; Path=/; Secure; HttpOnly; SameSite=Lax
```

| Part | What it does | What it does not stop |
|---|---|---|
| `HttpOnly` | scripts cannot read the cookie | a foreign script in the page that sends requests with it |
| `Secure` | the cookie goes only over HTTPS | reading on the user's computer |
| `SameSite` | leaves the cookie out of many foreign requests | requests from your own subdomains, see [CSRF.md](CSRF.md) |
| `__Host-` | the browser accepts it only with `Secure`, with `Path=/` and without `Domain`, so no subdomain can set it | another port of the same host: cookies ignore ports |
| random value, 128 bits | nobody can guess it | theft of the value |
| end on the server | a stolen value stops working | the time until then |

And the places where a script can hold a token:

| Place | Lives until | Who can read it |
|---|---|---|
| `localStorage` | somebody deletes it | every script of the origin, all tabs |
| `sessionStorage` | the tab is closed | every script of the origin in this tab |
| variable in a module | the page is reloaded | harder to reach, but a foreign script can replace `fetch` and wait |
| worker | the page or the worker ends | not the page, but the page can ask the worker to use the token |

None of them stops [XSS](XSS.md). With `HttpOnly` the attacker can act only while the page is open. With `localStorage`
the token leaves the page and works on another computer until it expires. That is the real difference.

## Trade-offs

- **Session ID or signed token:** a session ID needs a lookup for each request and can be ended at once. A signed token
  needs no lookup, but it stays valid until it expires, unless you keep a list of blocked tokens. Then you have
  the lookup again.
- **Cookie or `Authorization` header:** a cookie can be hidden from scripts but needs a [CSRF](CSRF.md) defence. A
  header needs none, but the script must hold the token.
- **Tokens in the browser or in a backend for the page:** the backend (*backend for frontend*) keeps the OAuth tokens
  and gives the browser only a session cookie. It is one more service, and the safest form for important data.
- **Short or long life:** short limits the damage, long is comfortable. Usual is a limit without activity plus an
  absolute limit, both checked on the server.
- **Passkeys instead of passwords:** the browser uses a passkey only for the website it belongs to, so it cannot be
  typed into a false page. It replaces the password, not the session: after the login you need the cookie again.

## Common mistakes

- **Token in `localStorage` "because of CSRF".** It exchanges a problem with good defences for one hole in any script or
  package that hands over the account.
- **Same session ID before and after the login.** An attacker who has set the ID before is then logged in too (*session
  fixation*). Create a new ID at the login and whenever the rights change.
- **Logout only deletes the cookie.** A copy still works. End the session on the server.
- **Refresh token without rotation.** Give out a new one at each use and refuse the old one. If the old one appears
  again, end the whole chain, because somebody has a copy. Do not extend the absolute limit.
- **Rotation without a plan for two tabs.** Both send the old token at nearly the same time, and the user is logged out.
  Let one tab do the refresh, or accept the old value for a few seconds *(team advice)*.
- **`Domain=shop.example` for convenience.** Every subdomain then receives the cookie.
- **Session ID in the URL or in the log.** Both are copied and kept. Log a hash if you need to connect entries.
- **Session cookie trusted to end with the browser.** Browsers restore sessions. Only the server's limit counts.
- **Personal data in a JWT.** The content is signed, not encrypted. Anyone who has the token can read it.
- **Session IDs stored as plain text.** Who reads the table can use all sessions. Store a SHA-256 hash of the value; a
  slow password hash is not necessary for a long random value.

## Version

- `HttpOnly`, `Secure`, `SameSite`, `__Host-` and web storage: in all current browsers. Safari does not send `Secure`
  cookies to `http://localhost`.
- The prefixes `__Http-` and `__Host-Http-` also guarantee `HttpOnly`, but Safari does not know them yet (read
  2026-12-23).
- Web Authentication (passkeys): widely available since 2024-03-07.
- The cookie rules and the OAuth advice for browser apps come from IETF drafts (versions 22 and 26).

## Sources

- IETF draft (RFC 6265bis):
  [cookie attributes and prefixes](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis-22#section-4.1.2),
  [security considerations](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis-22#section-8)
- IETF draft, OAuth 2.0 for browser-based applications:
  [backend for frontend](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps-26#section-6.1),
  [refresh tokens](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps-26#section-6.3.2.3),
  [token storage](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps-26#section-8)
- RFC 9700: [refresh token protection](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14)
- HTML Standard: [web storage, security](https://html.spec.whatwg.org/multipage/webstorage.html#security-storage)
- W3C, Web Authentication: [introduction](https://w3c.github.io/webauthn/#sctn-intro),
  [benefits](https://w3c.github.io/webauthn/#sctn-rp-benefits),
  [code injection](https://w3c.github.io/webauthn/#sctn-code-injection)
- MDN: [Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies),
  [`Set-Cookie`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie),
  [`localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
- OWASP (read 2026-12-23):
  [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html),
  [HTML5 Security](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)

## Related files

- [Storage.js](../05-Browser-Platform/Storage.js): the storage APIs and `document.cookie`
- [IndexedDB.md](../05-Browser-Platform/IndexedDB.md): a database that every script of the origin can read
- [ServiceWorker.md](../05-Browser-Platform/ServiceWorker.md): its caches also stay on the disk after the logout
- [CSRF.js](CSRF.js): a session cookie, and a token that belongs to the session
