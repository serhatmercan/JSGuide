# 07 — Security

Typical attacks on web pages and Node.js servers, and the defence for each. The examples attack only their own code.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [ContentSecurityPolicy.js](ContentSecurityPolicy.js) | policy header, nonces, hashes, `strict-dynamic`, report-only rollout, violation reports | Node.js | CSP `report-to` | [ContentSecurityPolicy.md](ContentSecurityPolicy.md) |
| [CORS.js](CORS.js) | origins, allowlist, preflight, credentials, wrong fixes, `Vary: Origin`, limits of CORS | Node.js | — | [CORS.md](CORS.md) |
| [CSRF.js](CSRF.js) | Fetch Metadata and origin check, signed token, JSON only, session cookie attributes | Node.js | — | [CSRF.md](CSRF.md) |
| [Framing.md](Framing.md) | clickjacking, `frame-ancestors`, `sandbox`, checks for `postMessage`, `window.opener` and the opener policy | — | — | — |
| [Injection.js](Injection.js) | shell commands, program options, file paths, SQL placeholders, query objects, `eval`, `node:vm` | Node.js | `node:sqlite`, Node.js 24.9 | [Injection.md](Injection.md) |
| [NodePermissions.js](NodePermissions.js) | `--permission` and allowed paths, `process.permission`, audit mode, dropping a permission, links, workers and other limits | Node.js | audit mode and `drop`, Node.js 24.20; `drop` experimental | [NodePermissions.md](NodePermissions.md) |
| [Passwords.js](Passwords.js) | `scrypt`, `argon2`, stored parameters, new hash at the login, constant-time comparison, reset tokens | Node.js | `crypto.argon2`, Node.js 24.7; top-level await | [Passwords.md](Passwords.md) |
| [PrototypePollution.js](PrototypePollution.js) | `__proto__` and `constructor` in merges and paths, safe lookups, `--disable-proto`, freezing | Node.js | — | [PrototypePollution.md](PrototypePollution.md) |
| [RegExpDoS.js](RegExpDoS.js) | catastrophic backtracking, measuring growth, safe patterns, length limit, worker with a time limit | Node.js | ES2025 | [RegExpDoS.md](RegExpDoS.md) |
| [SupplyChain.md](SupplyChain.md) | lockfile and `npm ci`, install scripts, audit, provenance, Subresource Integrity, choosing a dependency | — | npm 12 | — |
| [TokenStorage.md](TokenStorage.md) | session cookie or web storage, `__Host-`, session ID or token, rotation, logout, passkeys | — | — | — |
| [UrlValidation.js](UrlValidation.js) | `URL.parse`, checks that fail, open redirect, SSRF: allowlist, redirects, private addresses with `net.BlockList` | Node.js | `URL.parse` | [UrlValidation.md](UrlValidation.md) |
| [WebCrypto.js](WebCrypto.js) | digest, HMAC, AES-GCM and its IV, HKDF, PBKDF2, non-extractable keys, Ed25519 | Node.js, browser | Ed25519, top-level await; `InvalidAccessError`, Node.js 24.18 | [WebCrypto.md](WebCrypto.md) |
| [XSS.js](XSS.js) | sinks, escaping per context, safe URLs, JSON in a page, Sanitizer API, Trusted Types | Browser | Trusted Types, Sanitizer API | [XSS.md](XSS.md) |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Browser` means it needs a page.
- **Version:** the ECMAScript edition or the feature to watch, `—` if there is none. The first line of
  the file and the chapter give the details.
- **Chapter:** the text that explains the why, `—` if there is none.

`XSS.js` needs a page with a `body`. Its last examples switch on Trusted Types for the whole page.

`WebCrypto.js` uses top-level `await`. In a browser, load it with `<script type="module">` from a page over HTTPS or from
`127.0.0.1`.

Back to the [overview](../README.md#topics-covered).
