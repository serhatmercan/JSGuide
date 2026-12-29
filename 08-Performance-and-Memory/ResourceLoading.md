# Resource Loading

Examples: [ResourceLoading.js](ResourceLoading.js)

## What it is

A page needs many files, and the connection can carry only so much at once. **Resource loading** decides the order: what
the user needs first comes first, and what nobody has asked for yet comes later or not at all.

The browser already has good rules for this. It reads ahead in the HTML, finds files early and gives each a priority.
Your job is mostly not to hide files from it, and to correct the few cases that it cannot know.

## When to use it

- The largest picture or text appears late (LCP, see [WebVitals.md](WebVitals.md)).
- A file is found late: a font or picture named in the CSS, a module imported by a module, a picture that a script adds.
- The start loads code or pictures that most users never see.
- You know quite well which page comes next.

Look at the network view of a real page first. Without a file that comes too late, there is nothing to repair.

## How it works

**Scripts.** The attribute decides when a script runs, not only when it loads:

| In the HTML | Stops the parser | Runs | Order |
|---|---|---|---|
| `<script src>` | yes | at once | as in the page |
| `defer` | no | after the parser | as in the page |
| `type="module"` | no | after the parser, with its imports | as in the page |
| `async`, also with `type="module"` | no, except while it runs | as soon as it is there | any |

A script that you insert with JavaScript behaves like `async`, until you set `oScript.async = false`.

**Hints.** Each one answers a different question:

| Hint | Says | Use it for |
|---|---|---|
| `rel="preload"` | this page needs the file very soon | fonts and pictures from the CSS |
| `rel="modulepreload"` | the same for a module, ready in the module map | the imports of the first module |
| `fetchpriority="high"` or `"low"` | more or less important than usual | the LCP picture; pictures of a carousel |
| `loading="lazy"` | only when it comes near the window | pictures and frames further down |
| speculation rules, `rel="prefetch"` | probably needed for the next page | the next step of the user |

`preload` changes *when* a file is found, `fetchpriority` changes its *place in the queue*. A picture in the HTML is
already found early, so it needs only the priority.

**On demand.** `import()` loads a module at the first use. Keep the promise, so that two clicks cause one request, and
forget it after an error. Starting at `pointerenter` or `focus` hides much of the waiting time.

**Own test.** This is what a small server on `127.0.0.1` saw (Chrome 159, HTTP/1.1, two runs with the same result). The
style sheet and the first script needed 300 ms, the other files 30 to 100 ms:

| Page | Requests, in this order | What it shows |
|---|---|---|
| `first.js`, `second.js` with `defer` | both at once; ran first, second | parallel, but in order |
| the same with `async` | both at once; ran **second, first** | the faster file wins |
| three modules that import each other | one after the other, three waits | each level costs a round trip |
| the same with `modulepreload` | all three at once | the chain is gone |
| a module with `preload` instead of `modulepreload` | `part.js` **twice** | the wrong hint does not match |
| picture in the CSS | after the CSS, at 345 ms | found late |
| the same with `preload` | before the CSS, at 42 ms | found early |
| font, `preload` without `crossorigin` | the font **twice** | the request must match exactly |
| `preload` without `as` | nothing | the link is ignored |
| LCP picture in the HTML | together with the CSS, at 29 ms | the browser reads ahead |
| the same with `loading="lazy"` | after the CSS, at 349 ms | needs the layout first |
| the same inserted by a script | after the CSS, at 348 ms | invisible for reading ahead |
| 40 pictures, then with `loading="lazy"` | 40, then 7 | the rest waits for scrolling |
| 13 pictures, the last one is important | number 13 | order of the page |
| the same with `fetchpriority="high"` on it | number 3 | it overtakes |
| all 13 with `fetchpriority="high"` | number 13 | no effect at all |
| next page with `prefetch` or speculation rules | one request with `Sec-Purpose: prefetch`, none at the click | the answer is already there |

## Trade-offs

- **`defer` or `async`:** `defer` for your own code. `async` only for a script that needs nothing and that nobody needs,
  such as a counter.
- **Early or not at all:** a preload takes bandwidth from everything else. One or two files that are found late are
  worth it; ten are not.
- **On demand or at the start:** loading at the click makes the start faster and the click slower. Load on intent, or
  after the start when the browser has time.
- **`prefetch` or `prerender`:** a prefetch costs one request. A prerender runs the complete page, with its scripts and
  counters, before anybody has seen it. Start with prefetch and `"eagerness": "moderate"`.
- **Users pay for guesses.** Every wrong guess costs data and battery. Guess only where most users really go on.

## Common mistakes

- **`async` scripts that depend on each other.** It works on your computer and fails when the library is slower than the
  plugin. Use `defer` or modules.
- **`loading="lazy"` on the LCP picture**, often because a template sets it for all pictures. The example file contains
  a check for lazy pictures in the visible area.
- **Preload for a file that nobody uses soon.** Chrome writes a warning to the console about three seconds after the
  `load` event.
- **Preload without `as`, or a font without `crossorigin`.** Nothing is loaded, or the file is loaded twice.
- **Everything important.** In our test over HTTP/1.1, `high` on every picture gave the same order as no
  attribute at all.
- **`src` before `loading` or `fetchPriority`** in a script. `src` starts the request, the settings come too late.
- **Lazy pictures without `width` and `height`.** The page jumps when they arrive.
- **Guessing addresses that change something.** A prefetch is a real `GET` request with cookies. Leave out `/logout` and
  similar links, and do not change data with `GET`.
- **A failed `import()` kept for ever.** A stored promise that was rejected fails at each further click.

## Version

- `defer`, `async`, modules, `import()`, `preload` and `loading="lazy"` for pictures are widely available,
  `modulepreload` since 2026-03-18.

> ⚠️ **VERSION-DEPENDENT: `fetchpriority`.** Baseline newly available since 2024-10-29. Other browsers ignore it.

> ⚠️ **VERSION-DEPENDENT: speculation rules.** Not Baseline: Chrome from 109, Safari from 27.3 without `prerender`, not
> in Firefox (read 2026-12-25). Check with `HTMLScriptElement.supports?.("speculationrules")`.

> ⚠️ **VERSION-DEPENDENT: `rel="prefetch"`.** Not Baseline: not in Safari (read 2026-12-25). Check with
> `relList.supports("prefetch")`. For whole pages MDN recommends speculation rules where they exist.

## Sources

- HTML Standard, sections read:
  [`async` and `defer`](https://html.spec.whatwg.org/multipage/scripting.html#attr-script-async),
  [`preload`](https://html.spec.whatwg.org/multipage/links.html#link-type-preload),
  [`modulepreload`](https://html.spec.whatwg.org/multipage/links.html#link-type-modulepreload),
  [`prefetch`](https://html.spec.whatwg.org/multipage/links.html#link-type-prefetch),
  [lazy loading](https://html.spec.whatwg.org/multipage/urls-and-fetching.html#lazy-loading-attributes),
  [speculation rules](https://html.spec.whatwg.org/multipage/speculative-loading.html#speculation-rules)
- MDN: [`preload`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload),
  [`modulepreload`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload),
  [`prefetch`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/prefetch),
  [`fetchPriority`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/fetchPriority),
  [lazy loading](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Lazy_loading),
  [Speculation Rules API](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API)
- web.dev: [Fetch Priority](https://web.dev/articles/fetch-priority),
  [preload critical assets](https://web.dev/articles/preload-critical-assets),
  [too much lazy loading](https://web.dev/articles/lcp-lazy-loading),
  [the preload scanner](https://web.dev/articles/preload-scanner)

## Related files

- [WebVitals.md](WebVitals.md): LCP and CLS, the values that this topic changes
- [HttpCaching.md](HttpCaching.md): files that do not have to be loaded again
- [Module.js](../10-Modules-and-Tooling/Module.js): `import` and `import()`
- [ESModules.md](../10-Modules-and-Tooling/ESModules.md): order, and what happens when `import()` fails
- [Observers.js](../05-Browser-Platform/Observers.js): loading before an element comes into view
- [ServiceWorker.md](../05-Browser-Platform/ServiceWorker.md): answers without a network
- [Bundling.md](../10-Modules-and-Tooling/Bundling.md): code splitting
- [ImportMaps.js](../10-Modules-and-Tooling/ImportMaps.js): modules in a page without a build
