# 05 — Browser Platform

The browser: changing the page, events, network, storage, workers and several tabs. Begin with the first six files.

The rows go from the first steps (`DOM.js` to `Http.js`) to the page (`EventModel.js` to `Navigation.js`), the network
(`FetchAdvanced.js` to `ServiceWorker.js`), data (`IndexedDB.js`, `Files.js`) and several tabs and threads
(`PageLifecycle.js` to `CrossContext.js`).

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [DOM.js](DOM.js) | selecting, creating and changing DOM elements | Browser | — | — |
| [BOM.js](BOM.js) | `screen`, `window`, `location`, `history`, `navigator`, clipboard, pop-ups, timers | Browser | — | — |
| [Event.js](Event.js) | adding and removing event listeners, what `removeEventListener` needs, `onclick` | Browser | — | — |
| [Storage.js](Storage.js) | `localStorage` and its limit, `sessionStorage`, cookies and their attributes, IndexedDB | Browser | — | — |
| [AJAX.js](AJAX.js) | `XMLHttpRequest` (legacy), `fetch` | Browser | — | — |
| [Http.js](Http.js) | GET, POST and DELETE requests with `fetch`, an error status, an empty answer, no answer | Browser | — | — |
| [EventModel.js](EventModel.js) | the way of an event, `target` against `currentTarget`, delegation, `once`, `signal`, `passive`, three ways to stop, `CustomEvent`, `composed`, an error in a listener, a real click against `click()` | Browser | — | [EventModel.md](EventModel.md) |
| [DOMUpdates.js](DOMUpdates.js) | live and static lists, attribute against property, `dataset`, `<template>` and fragments, `replaceChildren`, `closest`, `textContent` against `innerText`, copies, what a move loses, a list that is updated by key | Browser | — | — |
| [Observers.js](Observers.js) | `IntersectionObserver`, `ResizeObserver` and its loop warning, `MutationObserver` and `takeRecords`, `matchMedia`, what keeps an observer alive | Browser | — | — |
| [Forms.js](Forms.js) | what `FormData` leaves out, several values, files, the pressed button, `requestSubmit()`, the checks and their gaps, own messages for screen readers, dates and numbers, `reset()`, a double submit | Browser | — | — |
| [UIPrimitives.js](UIPrimitives.js) | `<dialog>`: focus, Escape, closing, a question as a promise; popover, `command`, `inert`, top layer, view transitions with a fallback | Browser | popover, `requestClose`, `command`, `closedby`, view transitions | — |
| [WebComponents.js](WebComponents.js) | names, life cycle and moving, clean-up, attribute and property, late definition, shadow DOM, slots, styles from outside, events, focus, a form field with `ElementInternals` | Browser | — | [WebComponents.md](WebComponents.md) |
| [Navigation.js](Navigation.js) | `URL` and `URLSearchParams`, `pushState` and `popstate`, scroll position, hash, links that a router must leave alone, `URLPattern` and a route table, Navigation API with `intercept`, `signal` and entries, title and focus after a change | Browser | Navigation API, `URLPattern` | — |
| [FetchAdvanced.js](FetchAdvanced.js) | status and body errors, `clone()`, progress, a time limit with an own abort, `credentials`, `mode`, `cache`, `redirect`, `keepalive`, `Headers`, `Request`, `FormData` | Browser | `keepalive` | [FetchAdvanced.md](FetchAdvanced.md) |
| [WebSocketAndSSE.js](WebSocketAndSSE.js) | `EventSource`: names, IDs, connecting again and its end, the limit of six connections; `WebSocket`: states, close codes, queue, sign of life, growing pauses, `bufferedAmount`, binary data | Browser | — | — |
| [ServiceWorker.js](ServiceWorker.js) | scope, install, waiting and activate, `skipWaiting` or a question to the user, three strategies, an offline page, what must not be stored, how to get rid of one | Browser | — | [ServiceWorker.md](ServiceWorker.md) |
| [IndexedDB.js](IndexedDB.js) | promises for a request and a transaction, upgrade step by step, a second tab, what "saved" means, a transaction that ends too early, errors, indexes, ranges, pages, cursor, keys and values, quota | Browser | — | [IndexedDB.md](IndexedDB.md) |
| [Files.js](Files.js) | `Blob` and `File`, a large file in parts, object URLs, download, choosing and dropping, checking the first bytes, picture preview, clipboard, origin private file system, `FileReader` (legacy) | Browser | `createWritable`, `ClipboardItem.supports` | — |
| [PageLifecycle.js](PageLifecycle.js) | visible and hidden, `pagehide`, `pageshow` and the back/forward cache, `unload`, `sendBeacon`, a draft, pausing while hidden, `beforeunload` | Browser | — | [PageLifecycle.md](PageLifecycle.md) |
| [WebWorkers.js](WebWorkers.js) | messages, one answer per request, copy and transfer, module workers, errors and rejections, `terminate()` against `close()`, `SharedWorker` | Browser | `SharedWorker` | [WebWorkers.md](WebWorkers.md) |
| [CrossContext.js](CrossContext.js) | `postMessage` with a check of origin, source and shape, `MessageChannel`, `BroadcastChannel`, Web Locks and a deadlock | Browser | — | — |

- **Runs in:** `Browser` means the file needs a page.
- **Version:** the feature that is not widely available yet, `—` if there is none. The date is in the first lines of the
  file.
- **Chapter:** the text that explains the why, `—` if there is none.

Open the page from a local server, for example under `127.0.0.1`. What a file needs there:

- **Only an empty page:** `Storage.js`, `EventModel.js`, `DOMUpdates.js`, `Observers.js`, `Forms.js`, `UIPrimitives.js`,
  `WebComponents.js`, `Navigation.js`, `IndexedDB.js`, `Files.js`, `WebWorkers.js`
- **The elements that it selects:** `DOM.js`, `BOM.js`, `Event.js`, `Http.js`
- **The answers of a server, listed at its top:** `FetchAdvanced.js`, `PageLifecycle.js`, `ServiceWorker.js` (it runs as
  page script and as service worker), `WebSocketAndSSE.js` (also a WebSocket server)
- **A second page on another port, its text is at the top:** `CrossContext.js`
- **The public demo API** `jsonplaceholder.typicode.com`: `AJAX.js`, `Http.js`

**Tested** in Chrome 159, Edge 159 and Firefox 162: each file runs to its end, and its `// =>` comments match the
results, except samples marked `e.g.`, which are not compared. A local server stood in for the demo API. Safari was not
tested. `run_examples.py` does not run these files.

Back to the [overview](../README.md#topics-covered).
