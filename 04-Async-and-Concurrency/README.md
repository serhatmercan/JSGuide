# 04 — Async and Concurrency

Timers and promises.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Promise.js](Promise.js) | `Promise`, `async` / `await`, `Promise.all` / `allSettled` / `race` | Browser | — | — |
| [Time.js](Time.js) | `setTimeout`, `setInterval` and how to clear them | Node.js, stops | — | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

`Promise.js` uses `document` and the Geolocation API. `Time.js` calls `alert`, which exists only in a browser, so Node.js stops with exit code 1.

Back to the [overview](../README.md#topics-covered).
