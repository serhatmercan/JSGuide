# Browser Testing

## What it is

Code for a page can be tested in three places: in Node.js without a page, in Node.js with a **simulated DOM**, and in a
**real browser**. The question is not which one is best, but which one can see the error that you look for.

## When to use it

| What you test | Where |
|---|---|
| calculating, sorting, checking, building a URL | Node.js without a page; take this part out of the page code first |
| "a click on Delete removes the row", attributes, form values, own elements | simulated DOM, or a real browser |
| size, position, scrolling, hidden or covered elements, dialogs, keys | real browser |
| navigation, service worker, IndexedDB, workers, clipboard | real browser |
| the way that earns money: sign in, order, pay | real browser and the real server, only a few tests |

## How it works

**What a simulated DOM can do.** Measured with jsdom 31.3.0 *(third-party)* in Node.js 24.24 and 26.15, against Chrome
159 with the same page (own test, 2026-12-29):

| Area | jsdom | Danger |
|---|---|---|
| events, `click()`, order of listeners, validation, `FormData`, `requestSubmit()`, own elements, focus, `localStorage`, `pushState` | same results as Chrome | |
| colours, `display` and `@media` in `getComputedStyle()` | same results | |
| `getBoundingClientRect()`, `offsetWidth` | always 0 | **silent**, although `getComputedStyle()` says 200px |
| `offsetParent` | `null`, also for a visible element | **silent**: code that asks "is it visible?" gets no |
| `innerText` | `undefined` | **silent** in a condition; use `textContent` |
| `scrollTo()`, a link to another page, `form.submit()` | nothing happens | nearly silent: only a message on the console |
| `showModal()`, `showPopover()`, `scrollIntoView()`, `checkVisibility()`, `elementFromPoint()` | missing | loud: a `TypeError` |
| `fetch`, `ResizeObserver`, `IntersectionObserver`, IndexedDB, `Worker` in `window` | missing | loud, unless the code asks first and skips the feature |

The silent rows are the reason for a real browser: the test is green, and the page is broken. A fake for a missing
method only proves that your code calls it.

**A click from a script is not a click from a user.** The results are from
[EventModel.md](../05-Browser-Platform/EventModel.md) and an own test in Chrome:

| | `oButton.click()` | real click |
|---|---|---|
| `isTrusted` | `false` | `true` |
| microtasks | after all listeners | after each listener |
| button covered by another element | its listener runs | it gets no click |

So `click()` finds a wrong handler, but not a button that nobody can reach. Tools that control a browser send real
input. Some also check first that the element is visible, does not move and is not covered.

**Find elements as a user does.** Best first:

1. **role and name:** the button "Save". It also finds a button without a name, which a screen reader cannot announce.
2. **label:** the field "E-mail".
3. **text** that is on the page.
4. **test ID** (`data-testid`), if nothing else is clear, for example in a list in several languages.
5. **class name or position:** no. They change with the design, and the user sees neither.

**Wait for a state, not for a time.** "Until the row is gone" is right on a fast and on a slow computer, "500 ms" on
neither. See [UnstableTests.md](UnstableTests.md).

**A new state for each test.** Storage, cookies, IndexedDB, caches and service workers stay after a test. Take a new
browser profile or context for each test instead of cleaning up by hand: a list of things to delete is never complete.

**Our own runner** `tools/run_browser_examples.py` is a small example of this. It starts Chrome and Edge without a
window, with a new profile for each file. The page comes from a server on 127.0.0.1, and no other host can be reached.
It compares every `// =>` comment and waits for results, not for a time. It has **no real clicks, no keys and no
Firefox**, and leaves out 7 of the 31 browser files. Real clicks, keys and Firefox were tested by hand; the root
README says what.

**One browser is not enough.** Two differences from our own tests, Chrome and Edge 159 against Firefox 162:

- A label around an own form element: one click counts once in Chrome and Edge, twice in Firefox
  ([WebComponents.md](../05-Browser-Platform/WebComponents.md)).
- A `submit` event sent by a script really submits the form in Firefox, not in Chrome and Edge
  ([EventModel.md](../05-Browser-Platform/EventModel.md)).

Chrome and Edge share one engine and agreed in all examples that we ran in both. So the second browser to test is
Firefox or Safari, not Edge *(team advice)*.

## Trade-offs

- **End-to-end tests** see what no other test sees, and they are slow and break for many reasons. Keep them for the few
  ways that must work every day *(team advice)*.
- **A simulated DOM** is quick (about 0.1 s for a page in our test) and needs no browser. The price is the table above.
- **Tools**, only as names, in alphabetical order and *(third-party, not tested here)* except jsdom:
  [jsdom](https://github.com/jsdom/jsdom), [Playwright](https://playwright.dev/docs/intro),
  [Testing Library](https://testing-library.com/docs/), [WebdriverIO](https://webdriver.io/docs/gettingstarted).

## Common mistakes

- **Testing the layout in a simulated DOM.** `offsetWidth > 0` is never true there.
- **A test ID on everything.** Then the test stays green when the button has no name any more.
- **Every rule tested through the page.** Test the rules in Node.js, and the page once.
- **The real service in the test.** Answer from an own server: see [IntegrationTests.js](IntegrationTests.js).

## Version

- jsdom 31.3.0 needs Node.js 22.22.2, 24.15 or 26.0. The next version can close some of the gaps: measure again.

## Sources

- jsdom: [README](https://github.com/jsdom/jsdom), section "Unimplemented parts of the web platform"
- MDN: [`isTrusted`](https://developer.mozilla.org/en-US/docs/Web/API/Event/isTrusted),
  [`click()`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/click)
- W3C: [how an element gets its name](https://www.w3.org/TR/accname-1.2/)
- web.dev: [test strategies](https://web.dev/articles/ta-strategies)
- Playwright: [best practices](https://playwright.dev/docs/best-practices),
  [checks before a click](https://playwright.dev/docs/actionability); Testing Library:
  [order of queries](https://testing-library.com/docs/queries/about)
- Martin Fowler: [Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html)

## Related files

- [EventModel.js](../05-Browser-Platform/EventModel.js): real and scripted events
- [TestDesign.md](TestDesign.md): kinds of tests and their price
- UI5: [QUnit and OPA5 tests](https://github.com/serhatmercan/UIGuide/tree/master/TYPESCRIPT/webapp/test) in UIGuide
