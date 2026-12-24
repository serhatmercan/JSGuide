# Web Crypto

Examples: [WebCrypto.js](WebCrypto.js)

## What it is

`crypto.subtle` offers cryptography without a package: fingerprints, signatures, encryption and keys. It works in the browser
and in Node.js with the same code. The name is a warning: the functions are correct, but easy to combine in a wrong way,
and a wrong combination gives no error. It only stops protecting you.

## When to use it

- A signed value that comes back later, for example a link that must not be changed (HMAC).
- Data that you store somewhere and only you may read (AES-GCM).
- Encryption in the browser, so that the server never sees the text.
- Not for the way to the server: HTTPS does that. Not for storing passwords: see [Passwords.md](Passwords.md).

## How it works

| Function | What it gives you | What it does not stop |
|---|---|---|
| `digest("SHA-256")` | finds changed data | an attacker who changes the data and the digest |
| HMAC | only owners of the key can sign | an old, valid message that is sent again; one owner pretending to be the other |
| Ed25519 | everybody can check, only one can sign | a false public key: you must get the right one safely |
| AES-GCM | nobody can read or change the data | the length and the time of the message, and old messages |
| HKDF | several keys from one random secret | a weak secret: it is fast, so a password can be guessed |
| PBKDF2 | makes guessing a password slow | a bad password; graphics cards calculate it well |
| non-extractable key | scripts cannot read the key | [XSS](XSS.md): a foreign script can *use* the key while the page is open |

AES-GCM needs an IV, a value of 12 bytes. It may be public, but **the same key must never see the same IV twice**. If it
does, the two messages reveal parts of each other, and an attacker can forge messages. The simple rule: call
`getRandomValues()` in the same function that encrypts, and put the IV in front of the result.

`additionalData` ties a message to its place, for example to the ID of the user. A message that somebody copies to another
row can then not be decrypted.

## Trade-offs

- **HMAC or signature:** HMAC is fast and simple if the same party signs and checks. With two parties use Ed25519, so
  that the checking side cannot sign.
- **Random IV or counter:** random is simple and needs no memory, but only for a limited number of messages for each key.
  NIST allows at most 2³² with one key. A counter does not have this limit, but it must survive every restart.
- **`crypto.subtle` or `node:crypto`:** the first runs everywhere. The second has streams for large files, `scrypt` and
  simple synchronous functions. AES-GCM in Web Crypto needs the whole message in memory.
- **Key in the browser or on the server:** in the browser the server cannot read the data. If the user loses the key, nobody
  can help. The page itself still comes from the server, so the user must trust it anyway.
- **PBKDF2 or Argon2id:** PBKDF2 is the only one of the two in all browsers. On a server use Argon2id or `scrypt`.

## Common mistakes

- **Own constructions.** A hash of the key and the message, "encrypting" with XOR, an own format with three steps: use HMAC,
  AES-GCM or a known protocol.
- **Fixed IV,** or an IV made from the user's ID or from the time.
- **Encryption without a check value,** such as AES-CBC or AES-CTR alone. Others can change the data without the key.
- **Signatures compared with `===`.** Use `verify()`.
- **Error details shown.** A failed `decrypt()` has one meaning: refused. Do not tell the caller why.
- **Same key for two purposes.** Derive one key for each purpose with HKDF and a different `info`.
- **Password used directly as a key,** cut or filled to 32 bytes. Use PBKDF2 with a random salt.
- **Key stored next to the data.** If both are in the same table or in the same `localStorage`, the encryption protects
  against nothing.
- **`Math.random()` for keys, tokens or IVs.** Use `getRandomValues()` or `randomUUID()`.
- **Key without a number.** Store an ID of the key with each message, or you can never change the key.
- **`crypto.subtle` is `undefined`.** The page was opened over `http://` with a host name. It needs a secure context: HTTPS,
  or `127.0.0.1` during development.

## Version

> ⚠️ **VERSION-DEPENDENT: Ed25519.** Baseline newly available since 2025-05-29; in Chrome since version 137. In Node.js 24
> and 26 it is stable.

> ⚠️ **VERSION-DEPENDENT: top-level `await`.** ES2022, Baseline newly available since 2026-09-14 (Safari 27). It works only
> in a module, so load the example file with `<script type="module">`.

- `digest`, HMAC, AES-GCM, HKDF and PBKDF2 are widely available.
- 600,000 rounds for PBKDF2 with SHA-256 is the value of OWASP (read 2026-12-24). It grows over time.

## Sources

- W3C, Web Cryptography API: [advice for authors](https://w3c.github.io/webcrypto/#security-developers),
  [recommendations](https://w3c.github.io/webcrypto/#algorithm-recommendations),
  [`CryptoKey`](https://w3c.github.io/webcrypto/#cryptokey-interface), [AES-GCM](https://w3c.github.io/webcrypto/#aes-gcm)
- MDN: [`SubtleCrypto`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto),
  [`AesGcmParams`](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams),
  [`Pbkdf2Params`](https://developer.mozilla.org/en-US/docs/Web/API/Pbkdf2Params),
  [Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts)
- NIST SP 800-38D: [AES-GCM](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf), sections 8 to 8.3 (IVs)
- Node.js: [Web Crypto API](https://nodejs.org/api/webcrypto.html)
- OWASP (read 2026-12-24): [Cryptographic Storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html),
  [Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Related files

- [Passwords.js](Passwords.js): slow hashes for the login
- [CSRF.js](CSRF.js): HMAC for a token that belongs to a session
