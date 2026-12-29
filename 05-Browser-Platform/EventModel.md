# Event Model

Examples: [EventModel.js](EventModel.js)

## What it is

An event does not only happen at one element. It travels: from `window` down to the element that was hit, and then up
again. Every element on this path can listen, on the way down or on the way up. Most design questions about events are
questions about this path: where to listen, who may stop it, and what happens afterwards.

## When to use it

- **Delegation** for lists and tables: one listener at the parent, also for rows that come later.
- **Capture** when a parent must hear an event first, or when the event does not bubble.
- **Own events** (`CustomEvent`) when a part of the page tells something without knowing who is interested.
- **Not** for a value that one function needs from another. A call or a promise is easier to follow.

## How it works

| Phase | Way | Who hears it |
|---|---|---|
| capture | `window` → target | listeners with `{ capture: true }` |
| target | at the element itself | first the capture listeners, then the others |
| bubble | target → `window` | all other listeners, if the event has `bubbles: true` |

`target` is the element where it happened. `currentTarget` is the element of the listener that runs now. After the last
listener `currentTarget` is `null`.

```js
oList.addEventListener("click", (oEvent) => {
    const oButton = oEvent.target.closest("button");
    if (!oButton || !oList.contains(oButton)) return;
    openProduct(oButton.closest("li").dataset.id);
});
```

Three methods stop three different things:

| Method | Next listener on this element | Parents | Default action |
|---|---|---|---|
| `preventDefault()` | runs | run | stopped |
| `stopPropagation()` | runs | do not run | happens |
| `stopImmediatePropagation()` | does not run | do not run | happens |

A **real** event is a task of its own: after each listener the microtasks run. `click()` and `dispatchEvent()` are
normal function calls: all listeners run first, and the microtasks wait until your code has ended.

An error in a listener stops neither the other listeners nor the caller of `dispatchEvent()`. It goes to the `error`
event of `window`.

An own event stays inside a shadow root unless it has `composed: true`. Outside, `target` is the host element.

## Trade-offs

| Decision | Gain | Price |
|---|---|---|
| delegation | one listener, later rows included | you have to find the row yourself; `mouseenter` and `focus` do not bubble |
| a listener per element | simple code, exact target | more listeners, and new rows need their own |
| `stopPropagation()` | a parent stays quiet | others lose the event as well: closing a menu, usage statistics |
| `passive: true` | scrolling does not wait for your code | `preventDefault()` has no effect |
| own events | parts do not know each other | nobody sees in the code who listens |

- **Instead of `stopPropagation()`** let the parent decide: it can check `defaultPrevented` or ask with `closest()`
  where the click was *(team advice)*.
- **One signal per part of the page** removes all its listeners with one `abort()`. Without it you need every function
  again. See [Cancellation.md](../04-Async-and-Concurrency/Cancellation.md).

## Common mistakes

- **`target` compared with the button.** A click on the icon or the text inside has another `target`. Use `closest()`.
- **`preventDefault()` after `await`.** The browser has already decided. `defaultPrevented` even becomes `true`
  afterwards, which makes the search harder. Prevent first, then wait.
- **`currentTarget` after `await` or in a timer.** It is `null`. Store it in a variable before.
- **An `async` listener without `catch`.** Nobody waits for its promise, so an error is an unhandled rejection. See
  [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md).
- **Scrolling stopped with a `wheel` listener on `document`.** There it is passive by default. Say `passive: false`, or
  listen at the element that scrolls. Better still, use CSS (`overscroll-behavior`) *(team advice)*.
- **`focus` at a parent.** It does not bubble. Take `focusin`, or capture.
- **An own event without `bubbles` or `cancelable`.** Both are `false` by default: the parent hears nothing, and
  `preventDefault()` does nothing.
- **A test with `click()` as proof.** The order of microtasks is different, and `isTrusted` is `false`.

## Version

- Everything here is widely available: the `signal` option since 2024-03-20, `composed` since 2022-07-15, `once` and
  `passive` since 2020-04-17.
- **Browsers differ** (own test, 2026-12-28): Chrome and Edge 159 treat `touchstart` on `window`, `document`, `html` and
  `body` as passive, as the standard says. Firefox 162 on a desktop computer does not. For `wheel` all three agree.
- Firefox 162 submits a form when a script dispatches a `submit` event to it. Chrome and Edge 159 do not. Use
  `requestSubmit()`.

## Sources

- WHATWG DOM: [Events](https://dom.spec.whatwg.org/#events)
- MDN: [event bubbling](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling),
  [`addEventListener()`](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener),
  [`dispatchEvent()`](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/dispatchEvent),
  [`currentTarget`](https://developer.mozilla.org/en-US/docs/Web/API/Event/currentTarget),
  [`composed`](https://developer.mozilla.org/en-US/docs/Web/API/Event/composed),
  [`preventDefault()`](https://developer.mozilla.org/en-US/docs/Web/API/Event/preventDefault),
  [`stopImmediatePropagation()`](https://developer.mozilla.org/en-US/docs/Web/API/Event/stopImmediatePropagation),
  [`isTrusted`](https://developer.mozilla.org/en-US/docs/Web/API/Event/isTrusted),
  [`focusin`](https://developer.mozilla.org/en-US/docs/Web/API/Element/focusin_event),
  [`CustomEvent`](https://developer.mozilla.org/en-US/docs/Web/API/CustomEvent)

## Related files

- [BrowserTesting.md](../09-Testing/BrowserTesting.md): what `click()` in a test does not show
- [Event.js](Event.js): adding and removing listeners
- [WebComponents.md](WebComponents.md): events that leave a component
- [EventEmitter.js](../06-Node/EventEmitter.js): events in Node.js, and `EventTarget` there
- [HigherOrderFunctions.md](../03-Functions-and-Patterns/HigherOrderFunctions.md): fewer calls for input and scroll
  events
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): listeners that stay
- [EventLoop.md](../04-Async-and-Concurrency/EventLoop.md): tasks and microtasks
