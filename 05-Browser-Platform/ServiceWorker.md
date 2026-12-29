# Service Worker

Examples: [ServiceWorker.js](ServiceWorker.js)

## What it is

A service worker is a script that stands between your pages and the network. The browser asks it for every request of
the pages that it controls, and it decides: answer from a cache, from the network, or with something of its own. It has
no document, it belongs to an origin and a path, and it lives on when the last page is closed.

## When to use it

- **The page must open without a network**, or with a bad one: tools for use on the way, long forms, a timetable.
- **Push messages**, which arrive when no page is open.
- **Not only to make a page faster.** Good headers do most of it, without a second program that you have to maintain:
  [HttpCaching.md](../08-Performance-and-Memory/HttpCaching.md). That chapter is about the cache of the browser. A
  service worker has caches of its own, which know no `max-age`: nothing in them gets old by itself. But the browser
  can delete all data of an origin, for example when the disk is full, see [IndexedDB.md](IndexedDB.md).
- It needs HTTPS. Only `localhost` and `127.0.0.1` work without it.

## How it works

**The place decides.** `/shop/sw.js` can control `/shop/` and everything below, no more. So the file belongs in the root
folder, or the server allows more with the header `Service-Worker-Allowed`.

| State | What happens | What to do |
|---|---|---|
| `installing` | the browser has found a new or changed file | put the files of this version into a new cache |
| `installed` | it waits while the old version still has pages | nothing, or ask the user |
| `activating` | the old version is gone | delete your old caches |
| `activated` | it gets `fetch` events | answer |
| `redundant` | the installation failed, or a newer one took over | nothing |

**`waitUntil()` holds the browser back** until the promise is settled. If it is rejected in `install`, the new version
is thrown away and the old one stays. So an installation is all or nothing.

**The first visit is not controlled.** A page keeps the state in which it was loaded. The page that registers the
service worker gets one at the next load. `clients.claim()` takes over open pages at once. You rarely need it, because
the page works without it anyway.

**A new version waits.** Two versions at the same time would share caches and databases. So the new one starts when the
last page of the old one is closed. A reload is not enough: the old page is still there while the new one loads.

| Strategy | For | Price |
|---|---|---|
| cache first | files of a version, files with a hash in the name | a change comes only with a new version or name |
| network first | pages, data that must be current | with a slow network the user waits before the old state appears |
| stale while revalidate | lists, pictures of users | the user sees the old state once more, and each use costs a request |
| no answer from you | everything else, every `POST` | none |

**An offline page** is the small solution: store one page at `install`, and show it when a navigation gets no answer.

## Trade-offs

- **`skipWaiting()` at once or a question.** At once, an old page suddenly gets new files, and a part that it loads
  later may be gone. Ask instead: "A new version is ready." After the click send a message, call `skipWaiting()` in the
  service worker, and load the page again at `controllerchange`. At once is fine if old pages work with new files.
- **All files at `install` or only when used.** All means that everything works offline, but each visitor pays for each
  version. Take the frame and the offline page, and store the rest when it is used *(team advice)*.
- **An own service worker or a library.** For an offline page the example is enough. With many files a build step
  should write the list, because a forgotten file is hard to find *(team advice)*.

## Common mistakes

- **Private answers in the cache.** The Cache API does not look at `Cache-Control`. A balance with `no-store` is stored
  like a picture, stays on the disk after the logout, and is there for the next user of the computer. Store only what
  is the same for everyone, and delete the rest at the logout. See [TokenStorage.md](../07-Security/TokenStorage.md).
- **Errors in the cache.** `put()` also takes a 500. Check the status. `add()` and `addAll()` refuse it.
- **Opaque answers in the cache.** For a file of another origin without CORS the status is always 0, so you may store an
  error for ever. The browser also counts a random extra size, so that a page cannot find out the real one: 10 bytes
  counted as 1.0 to 14.6 MB in Chrome and Edge 159, and as 0.2 to 0.8 MB in Firefox 162 (own test, five files each).
  Load such files with `crossorigin="anonymous"`.
- **State in variables.** The browser stops a service worker that has nothing to do, and starts it again for the next
  event. After a stop, a counter in a variable began at 1 again in all three browsers (own test). Use a cache or
  [IndexedDB](IndexedDB.md).
- **All old caches deleted.** `caches.keys()` lists the caches of the complete origin. Delete only names with your own
  prefix.
- **The address of the file changed**, for example `sw-v2.js`. The old service worker may answer with the old page,
  which registers the old file again. Keep the address and change the content.
- **`fetch` in `install` without `cache: "reload"`.** It may take an old file from the HTTP cache into the new version.
- **`respondWith()` after an `await`.** Then it is too late. Call it at once with a promise.

**How to get rid of a broken one.** Deleting the file on the server is not enough: put a version at the same address
that deletes its caches, calls `unregister()` and loads the open pages again. Keep it there for months, because a
visitor may come back late *(team advice)*. The header `Clear-Site-Data: "storage"` also removes service workers,
together with everything else that is stored. For your own tests, a reload with Shift goes past the service worker.

## Version

- Service workers are widely available since 2020-10-30.
- **Update check:** the browser asks for the file when a page of the scope is opened, and compares it byte by byte. The
  HTTP cache is not used for the file itself (`updateViaCache: "imports"`), but it is for `importScripts()`. In the test
  a file with `max-age=3600` was asked for at each `update()`, in all three browsers.

> ⚠️ **VERSION-DEPENDENT: module scripts.** `register(sURL, { type: "module" })` allows `import`. Baseline newly
> available since 2026-01-13. `import()` and a top-level `await` end with a `TypeError` in all three browsers (own
> test).

## Sources

- W3C: [Service Workers](https://w3c.github.io/ServiceWorker/) (lifetime, install, activate, update)
- web.dev: [The service worker lifecycle](https://web.dev/articles/service-worker-lifecycle),
  [The offline cookbook](https://web.dev/articles/offline-cookbook)
- MDN: [`Cache`](https://developer.mozilla.org/en-US/docs/Web/API/Cache),
  [Using service workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers),
  [`register()`](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register),
  [`skipWaiting()`](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/skipWaiting),
  [`put()`](https://developer.mozilla.org/en-US/docs/Web/API/Cache/put),
  [`updateViaCache`](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/updateViaCache),
  [`Clear-Site-Data`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Clear-Site-Data)

## Related files

- [HttpCaching.md](../08-Performance-and-Memory/HttpCaching.md): the cache of the browser, headers and hashed names
- [ResourceLoading.md](../08-Performance-and-Memory/ResourceLoading.md): the order of the requests
- [WebWorkers.md](WebWorkers.md): a thread for calculations
- [PageLifecycle.md](PageLifecycle.md): the back/forward cache, a third way back to a page
- [TokenStorage.md](../07-Security/TokenStorage.md): what does not belong in the storage of the page
