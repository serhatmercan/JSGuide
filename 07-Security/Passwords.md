# Password Storage

Examples: [Passwords.js](Passwords.js)

## What it is

A server must be able to check a password, but it must not be able to read it. It stores the result of a one-way function
that is slow on purpose and needs a lot of memory. The plan is for the worst day: somebody has a copy of the table. Then
every guess must cost them as much as possible.

## When to use it

- When your application really has its own passwords. A login over an identity provider or passkeys saves you this work and
  this risk.
- Not for random values such as session IDs or reset tokens. Nobody can guess them, so SHA-256 is enough there.
- Not for passwords that you must send to another system. Those are secrets, which belong in a secret store.

## How it works

`scrypt` has three settings: `N` (time and memory), `r` (block size) and `p` (how often it runs). It needs about
`128 * N * r` bytes. Argon2id sets the memory, the number of passes and the lanes separately.

| Function | Smallest setting (OWASP, read 2026-12-24) | Use |
|---|---|---|
| Argon2id | 19 MiB, 2 passes, 1 lane | first choice |
| `scrypt` | `N` = 2¹⁷, `r` = 8, `p` = 1 (128 MiB) | if Argon2id is missing |
| PBKDF2 with SHA-256 | 600,000 rounds | only if a rule such as FIPS demands it |
| bcrypt *(third-party)* | cost 10, at most 72 bytes | old systems |

The stored text contains everything that the check needs, so you can change the settings later:
`$scrypt$ln=17,r=8,p=1$<salt>$<hash>`.

| Defence | What it does | What it does not stop |
|---|---|---|
| slow function with much memory | makes each guess expensive | guessing very common passwords |
| random salt for each user | equal passwords look different, prepared tables are useless | guessing one user's password |
| pepper, a secret outside the database | a stolen table alone cannot be guessed at all | an attacker who can also read the server's secrets |
| `timingSafeEqual` | the time does not show how much was right | differences in the code around it |
| same work for an unknown user | the time does not show who has an account | old hashes with another cost, a different message, a registration form that tells it |
| new hash at the login | old settings disappear step by step | old hashes of users who never come back |
| limit for failed logins | guessing over the login page | guessing with a stolen table |

## Trade-offs

- **Strong or fast:** each login costs time and memory. Four `scrypt` hashes at once needed about 550 MB in an own test.
  Choose the highest setting that your server survives at its busiest hour, and stay well below one second.
- **All threads busy:** `scrypt` and `argon2` run in the thread pool of Node.js, which has four threads. While four hashes
  were running, a simple `fs.stat()` waited about 0.4 seconds (own test). Limit the number of logins at the same time.
- **`scrypt` or `argon2`:** both are built in. Argon2id is the better function, `scrypt` works in every version.
- **Pepper or none:** it helps only if it really lies somewhere else. It is also hard to change: you need the password
  for that, so store the number of the pepper with the hash.
- **Length:** at least 15 characters if the password is the only factor, 8 with a second factor (NIST SP 800-63B-4). Allow
  at least 64. An upper limit is right, because long texts cost work, but say it openly and never cut.

## Common mistakes

- **SHA-256, or SHA-256 with a salt.** It is made to be fast. In the example one `scrypt` takes more than 1,000 times as
  long; on this computer it was about 100,000 times.
- **Passwords encrypted.** Who has the key has all passwords. Nobody needs to read them again, so do not make it possible.
- **Defaults of Node.js used.** `N` is only 2¹⁴. With a higher value you must also raise `maxmem`, or you get an error.
- **Hashes compared with `===`,** or `timingSafeEqual` with different lengths: it throws, and that can crash the request.
- **No `normalize("NFC")`.** The same password from another keyboard has other bytes, and the login fails.
- **bcrypt with long passwords.** It ignores everything after 72 bytes, and one character can have four bytes.
- **Rules for digits and symbols,** or a new password every 90 days. People answer with `Name2026!`. Check against a list of
  known passwords instead.
- **Synchronous functions in a server.** `scryptSync` stops all requests for its whole time.
- **Password in a log,** in an error report or in a URL. The hash does not help then.
- **Old hashes kept.** Wrap a very old hash in the new function at once, and replace it at the next login.
- **Own function.** Prefer the login of your framework, if it uses one of the functions above *(team advice)*.

## Performance

Measured on one computer, median of 7 runs (SHA-256: 501 runs). Two series; the table shows their range:

| Function on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| SHA-256 | 0.003 to 0.004 ms | 0.002 to 0.003 ms |
| `scrypt`, default (`N` = 2¹⁴) | 39 to 41 ms | 43 to 47 ms |
| `scrypt`, `N` = 2¹⁷ | 277 to 301 ms | 329 to 333 ms |
| Argon2id, 19 MiB, 2 passes, 1 lane | 29 to 30 ms | 29 to 30 ms |
| Argon2id, 64 MiB, 3 passes, 4 lanes | 71 to 75 ms | 154 to 161 ms |

## Version

> ⚠️ **VERSION-DEPENDENT: `crypto.argon2()`.** Since Node.js 24.7. Older versions have only `scrypt` and PBKDF2.

- The example file uses top-level `await` (ES2022). Node.js has it in every ES module since 14.8.
- `crypto.scrypt()` exists since Node.js 10.5.
- The settings grow with the hardware. Read the OWASP page again once a year *(team advice)*.

## Sources

- RFC 7914, `scrypt`: [parameters](https://www.rfc-editor.org/rfc/rfc7914.html#section-2),
  [security](https://www.rfc-editor.org/rfc/rfc7914.html#section-14)
- RFC 9106, Argon2: [parameter choice](https://www.rfc-editor.org/rfc/rfc9106.html#section-4),
  [security](https://www.rfc-editor.org/rfc/rfc9106.html#section-7)
- Node.js: [`crypto.scrypt()`](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback),
  [`crypto.argon2()`](https://nodejs.org/api/crypto.html#cryptoargon2algorithm-parameters-callback),
  [`crypto.timingSafeEqual()`](https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b)
- NIST SP 800-63B-4 (read 2026-12-24): [password verifiers](https://pages.nist.gov/800-63-4/sp800-63b.html#passwordver)
- MDN: [Passwords](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Passwords)
- OWASP (read 2026-12-24): [Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Related files

- [TokenStorage.md](TokenStorage.md): what the browser gets after the login
- [ConcurrencyLimits.js](../04-Async-and-Concurrency/ConcurrencyLimits.js): a limit for work at the same time
