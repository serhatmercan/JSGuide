# 05 — Browser Platform

The browser: changing the page, events, network, storage, workers and several tabs. Begin with the first six files.

The rows go from the first steps (`DOM.js` to `Http.js`) to the page (`EventModel.js` to `Navigation.js`), the network
(`FetchAdvanced.js` to `ServiceWorker.js`), data (`IndexedDB.js`, `Files.js`) and several tabs and threads
(`PageLifecycle.js` to `CrossContext.js`).

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [DOM.js](DOM.js) | selecting, creating and changing elements | Browser | — | — |
| [BOM.js](BOM.js) | `window`, `screen`, `location`, `history`, `navigator`, clipboard, pop-ups, timers | Browser | — | — |
| [Event.js](Event.js) | `addEventListener`, `removeEventListener`, `onclick` | Browser | — | — |
| [Storage.js](Storage.js) | `localStorage`, `sessionStorage`, cookies, first steps with IndexedDB | Browser | — | — |
| [AJAX.js](AJAX.js) | `XMLHttpRequest` (legacy), `fetch` | Browser | — | — |
| [Http.js](Http.js) | GET, POST and DELETE with `fetch`, error status, empty answer, no answer | Browser | — | — |
| [EventModel.js](EventModel.js) | bubbling and capture, `target`, `currentTarget`, delegation, `once`, `signal`, `passive`, `stopPropagation`, `CustomEvent`, `composed` | Browser | — | [EventModel.md](EventModel.md) |
| [DOMUpdates.js](DOMUpdates.js) | `NodeList`, attribute and property, `dataset`, `<template>`, `DocumentFragment`, `replaceChildren`, `closest`, `cloneNode`, `moveBefore`, list by key | Browser | — | — |
| [Observers.js](Observers.js) | `IntersectionObserver`, `ResizeObserver`, `MutationObserver`, `takeRecords`, `matchMedia` | Browser | — | — |
| [Forms.js](Forms.js) | `FormData`, `submitter`, `requestSubmit`, validation, `setCustomValidity`, error messages for screen readers, `valueAsDate`, double submit | Browser | — | — |
| [UIPrimitives.js](UIPrimitives.js) | `<dialog>`, `showModal`, focus, Escape, popover, `command`, `inert`, top layer, `startViewTransition` | Browser | popover, `requestClose`, `command`, `closedby`, view transitions | — |
| [WebComponents.js](WebComponents.js) | custom elements, life cycle, shadow DOM, slots, `::part`, events, focus, `ElementInternals` | Browser | — | [WebComponents.md](WebComponents.md) |
| [Navigation.js](Navigation.js) | `URL`, `URLSearchParams`, `pushState`, `popstate`, hash, scroll position, `URLPattern`, routes, Navigation API, `intercept`, focus after a change | Browser | Navigation API, `URLPattern` | — |
| [FetchAdvanced.js](FetchAdvanced.js) | error handling, `clone`, progress, `AbortSignal`, `credentials`, `mode`, `cache`, `redirect`, `keepalive`, `Headers`, `Request`, `FormData` | Browser | `keepalive` | [FetchAdvanced.md](FetchAdvanced.md) |
| [WebSocketAndSSE.js](WebSocketAndSSE.js) | `EventSource`, `WebSocket`, reconnecting, close codes, heartbeat, `bufferedAmount`, binary data | Browser | — | — |
| [ServiceWorker.js](ServiceWorker.js) | scope, install, activate, `skipWaiting`, cache strategies, offline page, update, removing one | Browser | — | [ServiceWorker.md](ServiceWorker.md) |
| [IndexedDB.js](IndexedDB.js) | requests as promises, transactions, `onupgradeneeded`, indexes, `IDBKeyRange`, cursor, `durability`, quota, `persist` | Browser | — | [IndexedDB.md](IndexedDB.md) |
| [Files.js](Files.js) | `Blob`, `File`, `slice`, object URLs, download, drag and drop, preview, clipboard, `ClipboardItem`, OPFS, `FileReader` (legacy) | Browser | `createWritable`, `ClipboardItem.supports` | — |
| [PageLifecycle.js](PageLifecycle.js) | `visibilitychange`, `pagehide`, `pageshow`, back/forward cache, `sendBeacon`, `beforeunload`, `unload`, saving a draft | Browser | — | [PageLifecycle.md](PageLifecycle.md) |
| [WebWorkers.js](WebWorkers.js) | `Worker`, `postMessage`, transfer, module workers, errors, `terminate`, `SharedWorker` | Browser | `SharedWorker` | [WebWorkers.md](WebWorkers.md) |
| [CrossContext.js](CrossContext.js) | `postMessage` with a check of `origin`, `MessageChannel`, `BroadcastChannel`, Web Locks, deadlock | Browser | — | — |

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

**Tested:** `python tools/run_browser_examples.py` runs these files in Chrome and Edge, except `WebSocketAndSSE.js`, and
compares their `// =>` comments with the real results. The same comparison in Firefox 162, `WebSocketAndSSE.js`, and
real clicks and keys were tested by hand on 2026-12-29. In Firefox one result of `FetchAdvanced.js` (`keepalive`) can
differ from run to run. Safari was not tested. Details: [Running Examples](../README.md#running-examples).

Back to the [overview](../README.md#topics-covered).
