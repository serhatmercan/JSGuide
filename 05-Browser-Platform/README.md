# 05 — Browser Platform

DOM, browser objects, events, storage and HTTP requests.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [DOM.js](DOM.js) | selecting, creating and changing DOM elements | Browser | — | — |
| [BOM.js](BOM.js) | `screen`, `window`, `location`, `history`, `navigator`, clipboard, pop-ups, timers | Browser | — | — |
| [Event.js](Event.js) | adding and removing event listeners, what `removeEventListener` needs, `onclick` | Browser | — | — |
| [Storage.js](Storage.js) | `localStorage` and its limit, `sessionStorage`, cookies and their attributes, IndexedDB | Browser | — | — |
| [AJAX.js](AJAX.js) | `XMLHttpRequest` (legacy), `fetch` | Browser | — | — |
| [Http.js](Http.js) | GET, POST and DELETE requests with `fetch`, an error status, an empty answer, no answer | Browser | — | — |
| [EventModel.js](EventModel.js) | the way of an event, `target` against `currentTarget`, delegation, `once`, `signal`, `passive`, three ways to stop, `CustomEvent`, `composed`, an error in a listener, a real click against `click()` | Browser | — | [EventModel.md](EventModel.md) |
| [FetchAdvanced.js](FetchAdvanced.js) | status and body errors, `clone()`, progress, a time limit with an own abort, `credentials`, `mode`, `cache`, `redirect`, `keepalive`, `Headers`, `Request`, `FormData` | Browser | `keepalive` | [FetchAdvanced.md](FetchAdvanced.md) |
| [Observers.js](Observers.js) | `IntersectionObserver`, `ResizeObserver` and its loop warning, `MutationObserver` and `takeRecords`, `matchMedia`, what keeps an observer alive | Browser | — | — |
| [PageLifecycle.js](PageLifecycle.js) | visible and hidden, `pagehide`, `pageshow` and the back/forward cache, `unload`, `sendBeacon`, a draft, pausing while hidden, `beforeunload` | Browser | — | [PageLifecycle.md](PageLifecycle.md) |
| [WebWorkers.js](WebWorkers.js) | messages, one answer per request, copy and transfer, module workers, errors and rejections, `terminate()` against `close()`, `SharedWorker` | Browser | `SharedWorker` | [WebWorkers.md](WebWorkers.md) |
| [CrossContext.js](CrossContext.js) | `postMessage` with a check of origin, source and shape, `MessageChannel`, `BroadcastChannel`, Web Locks and a deadlock | Browser | — | — |
| [ServiceWorker.js](ServiceWorker.js) | scope, install, waiting and activate, `skipWaiting` or a question to the user, three strategies, an offline page, what must not be stored, how to get rid of one | Browser | — | [ServiceWorker.md](ServiceWorker.md) |
| [WebSocketAndSSE.js](WebSocketAndSSE.js) | `EventSource`: names, IDs, connecting again and its end, the limit of six connections; `WebSocket`: states, close codes, queue, sign of life, growing pauses, `bufferedAmount`, binary data | Browser | — | — |
| [WebComponents.js](WebComponents.js) | names, life cycle and moving, clean-up, attribute and property, late definition, shadow DOM, slots, styles from outside, events, focus, a form field with `ElementInternals` | Browser | — | [WebComponents.md](WebComponents.md) |
| [IndexedDB.js](IndexedDB.js) | promises for a request and a transaction, upgrade step by step, a second tab, what "saved" means, a transaction that ends too early, errors, indexes, ranges, pages, cursor, keys and values, quota | Browser | — | [IndexedDB.md](IndexedDB.md) |
| [Files.js](Files.js) | `Blob` and `File`, a large file in parts, object URLs, download, choosing and dropping, checking the first bytes, picture preview, clipboard, origin private file system, `FileReader` (legacy) | Browser | `createWritable`, Baseline newly available (2025-09-15) | — |
| [Forms.js](Forms.js) | what `FormData` leaves out, several values, files, the pressed button, `requestSubmit()`, the checks and their gaps, own messages for screen readers, dates and numbers, `reset()`, a double submit | Browser | — | — |
| [DOMUpdates.js](DOMUpdates.js) | live and static lists, attribute against property, `dataset`, `<template>` and fragments, `replaceChildren`, `closest`, `textContent` against `innerText`, copies, what a move loses, a list that is updated by key | Browser | — | — |
| [Navigation.js](Navigation.js) | `URL` and `URLSearchParams`, `pushState` and `popstate`, scroll position, hash, links that a router must leave alone, `URLPattern` and a route table, Navigation API with `intercept`, `signal` and entries, title and focus after a change | Browser | Navigation API, `URLPattern` | — |
| [UIPrimitives.js](UIPrimitives.js) | `<dialog>`: focus, Escape, closing, a question as a promise; popover, `command`, `inert`, top layer, view transitions with a fallback | Browser | popover, `requestClose`, `command`, `closedby`, view transitions | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

The files need an HTML page with the elements they select. `EventModel.js`, `Observers.js`, `PageLifecycle.js`, `WebComponents.js`, `Files.js`, `Forms.js`, `DOMUpdates.js`, `Navigation.js` and `UIPrimitives.js` build their own. `FetchAdvanced.js` and `PageLifecycle.js` need a server with the answers that are listed at their top; open the page under `127.0.0.1`. `CrossContext.js` needs a second page on another port, its text is at the top. `ServiceWorker.js` runs as page script and as service worker, and needs a server with the answers at its top. `WebSocketAndSSE.js` needs such a server, too, and a WebSocket server. `AJAX.js` and `Http.js` call the public demo API `jsonplaceholder.typicode.com`.

**Tested** in Chrome 159, Edge 159 and Firefox 162: each file runs to its end, and its `// =>` comments match the
results, except samples marked `e.g.`, which are not compared. A local server stood in for the demo API. Safari was not
tested. `run_examples.py` does not run these files.

Back to the [overview](../README.md#topics-covered).
