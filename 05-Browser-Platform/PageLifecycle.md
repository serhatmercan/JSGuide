# Page Lifecycle

Examples: [PageLifecycle.js](PageLifecycle.js)

## What it is

A page does not simply start and end. The user changes to another tab, comes back an hour later, follows a link and
presses the back button. The browser may keep the page in memory in the meantime, or end it without a word. The events
of the lifecycle tell you about the part that you can know.

## When to use it

- Something must not be lost: a draft, the statistics of a visit.
- Something costs power or data while nobody looks: timers, animations, open connections.
- The page shows data that can be old after a return: a cart, a list of orders, the name of the user.

## How it works

| Event | Target | When | Good for |
|---|---|---|---|
| `visibilitychange` | `document` | hidden: other tab, other app, other page, closing; visible: back | saving, sending, pausing |
| `pagehide` | `window` | the page is left; `persisted` says whether the browser wants to keep it | closing connections |
| `pageshow` | `window` | after loading, and after each return; `persisted` is `true` for a kept page | loading again |
| `beforeunload` | `window` | before leaving | asking about unsaved input |

Leaving and coming back looks like this: `pagehide`, `visibilitychange` (hidden), then `visibilitychange` (visible),
`pageshow`.

**The back/forward cache** keeps the complete page in memory, with all variables. Timers stand still. After the return
the script does not start again: the page goes on where it stopped.

**`hidden` is the last moment that you can count on.** On a phone the user changes to another app, and later the system
ends the browser. Neither `pagehide` nor `unload` comes then. So save and send at `hidden`. It can come many times, so
send only what is new.

```js
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
        saveDraft();
        sendVisit();  // navigator.sendBeacon()
    }
});
```

**What keeps a page out of the cache** differs. Own test, 2026-12-28: open the page, go to another one, come back after
about one second.

| The page has | Chrome and Edge 159 | Firefox 162 |
|---|---|---|
| a listener for `unload` | kept, the listener does not run | not kept |
| the header `Cache-Control: no-store` (no cookies in the test) | kept | not kept |
| an open WebSocket | kept, the socket is closed | not kept |
| an open `EventSource` | kept, events go on after the return | not kept |
| a running `fetch()`, or a Web Lock that it holds | kept | not kept |
| `beforeunload`, an IndexedDB connection, a `BroadcastChannel`, a worker | kept | kept |

**How to see it:** `persisted` in `pagehide` and `pageshow`, or the test for the back/forward cache in the developer
tools of Chrome.

## Trade-offs

| To send at the end | `sendBeacon()` | `fetch()` with `keepalive` |
|---|---|---|
| method and headers | `POST`, only the type of the body | any |
| answer | none, only "queued" | yes, if the page is still there |
| size | 64 KiB documented | 64 KiB for all running requests together |

- **Send at the end or in between:** for a draft or an order, send during the work. The end is only for data that you
  can lose *(team advice)*.
- **Refresh or reload after a return:** refreshing keeps the scroll position and the input. `location.reload()` is right
  when the user has logged out in the meantime.
- **`no-store` for the page:** it protects private data on a shared computer, and it costs the fast way back in some
  browsers. Use it for pages that need it, not for all.

## Common mistakes

- **A listener for `unload`.** In Chrome and Edge it does not run any more, in Firefox it costs the cache. Take
  `pagehide`, and look for libraries that still use it.
- **Closing only at `pagehide`.** web.dev recommends to close connections there. In Firefox 162 this was too late for a
  running `fetch()`, a held lock, an open WebSocket and an open `EventSource`: the page was not kept (own test). Hold
  them only as long as necessary.
- **A `beforeunload` listener that is always there.** Add it with the first unsaved change, and remove it after saving.
- **An own text for the question.** The browser shows its own. Without a click or a key in the page it does not ask.
- **Page views counted only at the start.** A return from the cache is not counted. Listen to `pageshow`.
- **The end of a session taken from `pagehide`.** On a phone it is often missing.
- **`setInterval()` for a clock while hidden.** Browsers slow it down: a timer of 20 ms ran about once per second in the
  test, in all three browsers. Stop it, and calculate from the time when the page is visible again.

## Version

- `visibilitychange`, `pagehide`, `pageshow`, `persisted` and `sendBeacon()` are widely available. For `keepalive` see
  [FetchAdvanced.md](FetchAdvanced.md).
- `notRestoredReasons` (why a page was not kept), `freeze` and `resume` exist only in browsers with the engine of
  Chrome. So does `fetchLater()`, which sends when the page ends.
- The end of `unload` in Chrome can be taken back with a header: `Permissions-Policy: unload=self`. Then the listener
  runs, and the page is not kept (own test).
- The 64 KiB of `sendBeacon()`: Firefox 162 also accepted one byte more, Chrome and Edge 159 did not.

## Sources

- web.dev: [Back/forward cache](https://web.dev/articles/bfcache)
- MDN: [`visibilitychange`](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event),
  [`pagehide`](https://developer.mozilla.org/en-US/docs/Web/API/Window/pagehide_event),
  [`pageshow`](https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event),
  [`beforeunload`](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event),
  [`unload`](https://developer.mozilla.org/en-US/docs/Web/API/Window/unload_event),
  [`Permissions-Policy: unload`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/unload),
  [`sendBeacon()`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon),
  [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

## Related files

- [WebVitals.md](../08-Performance-and-Memory/WebVitals.md): what to measure and send
- [FetchAdvanced.md](FetchAdvanced.md): `keepalive` and its limit
- [CrossContext.js](CrossContext.js): locks and channels between tabs
- [WebSocketAndSSE.js](WebSocketAndSSE.js): connections that have to end and start again
- [TokenStorage.md](../07-Security/TokenStorage.md): what does not belong in the storage of the page
- [Process.md](../06-Node/Process.md): the end of a Node.js process
