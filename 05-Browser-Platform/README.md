# 05 — Browser Platform

DOM, browser objects, events, storage and HTTP requests.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [DOM.js](DOM.js) | selecting, creating and changing DOM elements | Browser | — | — |
| [BOM.js](BOM.js) | `window`, `location`, `history`, `navigator`, clipboard, pop-ups | Browser | — | — |
| [Event.js](Event.js) | adding and removing event listeners | Browser | — | — |
| [Storage.js](Storage.js) | `localStorage`, `sessionStorage`, cookies, IndexedDB | Browser | — | — |
| [AJAX.js](AJAX.js) | `XMLHttpRequest` (legacy), `fetch`, `$.ajax` (needs jQuery) | Browser | — | — |
| [Http.js](Http.js) | GET, POST and DELETE requests with `fetch` | Browser | — | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

The files need an HTML page with the elements they select. `AJAX.js` and `Http.js` call the public demo API `jsonplaceholder.typicode.com`.

Back to the [overview](../README.md#topics-covered).
