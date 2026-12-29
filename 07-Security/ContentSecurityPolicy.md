# Content Security Policy (CSP)

Examples: [ContentSecurityPolicy.js](ContentSecurityPolicy.js)

## What it is

A response header that tells the browser what a page may load and run. It is a second line of defence: if
[escaping](XSS.md) was forgotten somewhere, the injected script does not run. It does not repair the mistake.

## When to use it

- On every HTML response, also on error pages and the login page. A page without the header is not protected.
- `frame-ancestors` against pages that put yours in a frame and mislead the user (*clickjacking*), see
  [Framing.md](Framing.md).
- `require-trusted-types-for 'script'` to enforce Trusted Types, see [XSS.md](XSS.md).

## How it works

A **strict policy** trusts a script because your server marked it, not because of the host it comes from:

```http
Content-Security-Policy: script-src 'nonce-<random>' 'strict-dynamic'; object-src 'none'; base-uri 'none'
```

| Part | Effect | What it does not stop |
|---|---|---|
| nonce | only `<script nonce="…">` with the value of this response runs | injection inside a script that has the nonce |
| hash | only a script with exactly this text runs | the same |
| `'strict-dynamic'` | a trusted script may load more scripts; host lists and `'self'` are ignored | a trusted script that takes the address from outside data |
| `base-uri 'none'` | an injected `<base>` cannot redirect your relative URLs | |
| `object-src 'none'` | no plugins | |

- With a nonce or a hash in the policy, inline event handlers and `javascript:` links do not run. Register handlers
  with `addEventListener()`. `eval()` is blocked too, unless the policy has `'unsafe-eval'`.
- `default-src` is the fallback for the directives that load something. `base-uri`, `form-action` and
  `frame-ancestors` have no fallback: name them.
- Several policies apply at the same time. A resource must pass all of them, so a second header never allows more.

This is what Chrome 159 did with a test page (own test, 2026-12-23):

| Content of the page | No policy | Strict policy | Without `'strict-dynamic'` |
|---|---|---|---|
| inline or external script with the nonce | runs | runs | runs |
| inline or external script without it | runs | blocked | blocked |
| `onerror` attribute, `javascript:` link | runs | blocked | blocked |
| `eval()` | runs | `EvalError` | `EvalError` |
| script element created by a trusted script | runs | runs | blocked |

## Trade-offs

- **Nonce or hash:** a nonce needs a server that renders each response, and the page cannot be stored in a shared
  cache. Hashes suit static files, but every change of the script needs a new header.
- **`'strict-dynamic'` or a list of hosts:** a host list is long, breaks when a provider moves, and allows every script
  on that host, also one that helps an attacker. `'strict-dynamic'` passes the trust on to what your scripts load.
- **Header or `<meta>`:** the header. The element ignores `frame-ancestors`, `sandbox` and reporting, and it does not
  cover what stands before it. Use it only where you cannot set headers.
- **Report-only first or enforce at once:** a new project can start strict. For an existing one, send the new
  policy as report-only next to the old one, and enforce it when the reports are only noise.

## Common mistakes

- **`'unsafe-inline'` in `script-src`** without a nonce or hash. An injected inline script runs, so the policy does
  almost nothing against XSS.
- **A fixed nonce,** or one from `Math.random()`. It must be new for each response and come from a secure generator.
- **A middleware that adds the nonce to every script tag** of the finished HTML. It also marks the injected one.
- **`default-src 'self'` and nothing else.** `<base>`, form targets and frames around your page stay open.
- **A hash for the wrong text.** Every space and line break between the tags counts.
- **Reports trusted.** Anyone can post to that address. Limit the size, and clean the text before you log it.
- **Report-only forgotten.** The header without enforcement protects nobody.
- **CSP as the only defence.** HTML without a script can still show a false form or a misleading link. Without
  `form-action`, an injected form can send its data to another host.

## Version

> ⚠️ **VERSION-DEPENDENT: `report-to` in a CSP.** Baseline newly available since 2026-03-24. Send the deprecated
> `report-uri` as well: browsers that know `report-to` ignore it.

- Nonces, hashes and `frame-ancestors`: widely available. `'strict-dynamic'`: Baseline since 2022-03-14, now widely
  available.
- The two directives send different formats: `report-uri` one object `csp-report` with names such as `blocked-uri`,
  `report-to` a list of reports with names such as `blockedURL`. The reader in the example accepts both.
- Own test, Chrome 159: `report-to` delivered over HTTPS, but not from a page on `http://127.0.0.1`. With both
  directives, only `report-to` got a report. So test the reports over HTTPS.

## Sources

- W3C, Content Security Policy Level 3: [introduction](https://w3c.github.io/webappsec-csp/#intro), [policy delivery](https://w3c.github.io/webappsec-csp/#policy-delivery),
  [reporting](https://w3c.github.io/webappsec-csp/#reporting), [`base-uri`](https://w3c.github.io/webappsec-csp/#directive-base-uri),
  [`form-action`](https://w3c.github.io/webappsec-csp/#directive-form-action),
  [`frame-ancestors`](https://w3c.github.io/webappsec-csp/#directive-frame-ancestors),
  [`report-uri`](https://w3c.github.io/webappsec-csp/#directive-report-uri),
  [matching of inline scripts](https://w3c.github.io/webappsec-csp/#match-element-to-source-list),
  [security](https://w3c.github.io/webappsec-csp/#security-considerations), [authoring](https://w3c.github.io/webappsec-csp/#authoring-considerations)
- MDN: [CSP guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP),
  [`Content-Security-Policy`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy),
  [`script-src`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src),
  [`report-to`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/report-to),
  [`Content-Security-Policy-Report-Only`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy-Report-Only)
- web.dev: [Mitigate XSS with a strict CSP](https://web.dev/articles/strict-csp)
- OWASP (read 2026-12-23): [Content Security Policy](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)
- Node.js: [`crypto.randomBytes()`](https://nodejs.org/api/crypto.html#cryptorandombytessize-callback),
  [`crypto.createHash()`](https://nodejs.org/api/crypto.html#cryptocreatehashalgorithm-options)

## Related files

- [XSS.md](XSS.md): the first line of defence
- [ImportMaps.js](../10-Modules-and-Tooling/ImportMaps.js): an import map is an inline script, too
