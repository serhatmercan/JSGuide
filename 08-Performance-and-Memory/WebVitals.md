# Web Vitals

This topic has no example file: the values come from real page loads and real users, not from a result that a comment
could show. The entries below are from Chrome.

## What it is

Web Vitals are Google's measurements of how a page feels to its users. Three of them are the **Core Web Vitals**:

| Value | Question | Good | Poor |
|---|---|---:|---:|
| **LCP**, Largest Contentful Paint | When is the largest image or text visible? | up to 2.5 s | over 4 s |
| **INP**, Interaction to Next Paint | How long until the page answers a click or key? | up to 200 ms | over 500 ms |
| **CLS**, Cumulative Layout Shift | How much does the content jump unexpectedly? | up to 0.1 | over 0.25 |

A page is good when the **75th percentile** of its visits reaches the target, separately for mobile and desktop. The
browser delivers the single entries; the value of a page is calculated from many visits.

## When to use it

- You want to know whether a page is fast for its users, not only on your computer.
- You have to decide what to improve first, or to show that a release made something better or worse.
- Somebody says "the page is slow". The three values separate loading, reacting and jumping, and each has other causes.

For the time of one function use [Measuring.md](Measuring.md), for its cause [Profiling.md](Profiling.md).

## How it works

**LCP** starts with the navigation, so redirects and the server count too. The browser reports a new entry whenever a
larger element appears, and stops at the first input or scrolling. The last entry counts. The time has four parts:

| Part | Shorten it with |
|---|---|
| until the first byte of the HTML | fewer redirects, caching, a faster server |
| until the image starts to load | the image in the HTML, not added by a script; no `loading="lazy"`; `fetchpriority="high"` |
| loading the image | a smaller file, a better format, caching |
| until it is visible | less blocking CSS and JavaScript, no hiding until a script is ready |

**INP** is the slowest interaction of the visit; for each 50 interactions the slowest one is left out.
[LongTasks.md](LongTasks.md) shows its three parts and how to shorten them.

**CLS** adds up shifts. One shift is the affected share of the visible area times the distance as a share of its longer
side. Shifts that follow each other within one second form a group of at most five seconds, and the worst group counts.
Shifts up to 500 ms after a click, tap or key press do not count, because the user expects them.

```js
let fShift = 0;

new PerformanceObserver((oList) => {
    for (const oEntry of oList.getEntries()) {
        if (!oEntry.hadRecentInput) {
            fShift += oEntry.value;  // simplified: one sum instead of the worst group
        }
    }
}).observe({ type: "layout-shift", buffered: true });
```

For real use take the library `web-vitals` *(third-party)*. It handles groups, background tabs and the return from the
back/forward cache. Send the values when the page becomes hidden (`visibilitychange`), with `navigator.sendBeacon()`: on
a phone it may be the last event that you get, see [PageLifecycle.md](../05-Browser-Platform/PageLifecycle.md).

## Trade-offs

| | Field data | Lab data |
|---|---|---|
| comes from | real visits, all devices and networks | one device, one network, one place |
| answers | is there a problem, and for whom? | what causes it, did my change help? |
| speed | days; CrUX, the public report from Chrome users, covers 28 days | at once, before the release |
| INP | yes | only with scripted clicks; Total Blocking Time is a substitute |
| CLS | the whole visit | usually only while loading |

- **Both, in this order** *(team advice)*: the field shows which page and which value, the lab finds the reason, the
  field confirms the repair.
- **A value is not the goal.** A quick placeholder can improve a number, not the wait. Look at the page, too.
- **One change can move the time.** A smaller image does not help while a script still hides it. Check all four parts of
  LCP.

## Common mistakes

- **Images without `width` and `height`.** The text jumps when the image arrives. The attributes give the browser the
  ratio, also when CSS sets the final size.
- **Ads and banners without a reserved place.** Give the box a `min-height`, and keep it when no ad comes: collapsing is
  a shift as well.
- **`loading="lazy"` on the largest image.** It then waits for the layout. Use it only for images further down.
- **A lab number taken as field data.** A score of 100 on a fast computer says nothing about a cheap phone. The reverse
  happens too: visitors with a filled cache can be faster than the lab.
- **The mean instead of the 75th percentile.** Seven visits with 1 s and three with 5 s have a mean of 2.2 s, which
  looks good. The 75th percentile is 5 s.
- **INP measured without a user.** A tool that only loads the page has no INP. No value is not a good value.
- **Values from Chrome taken for all users.** CrUX contains only Chrome, and layout shifts are reported only by browsers
  based on Chromium.
- **The inserted element searched in `sources`.** A `layout-shift` entry lists the elements that *were moved*, not the
  one that pushed them.

## Performance

One small page with one image of 600 × 400, server on the same computer, 300 ms delay for the image, no throttling.
Median of five loads; the shifts were the same in each load (visible area 982 × 704):

| Windows 11, Chrome 159 | Largest element | LCP | Layout shift |
|---|---|---:|---:|
| image in the HTML with `width` and `height` | image | 344 ms | none |
| the same without the attributes | image | 352 ms | 0.327 |
| image added by a script that takes 400 ms | image | 764 ms | none |
| image in the HTML, hidden until a script comes after 900 ms | image | 952 ms | none |
| only text, a box of 120 px inserted above it later | heading | 44 ms | 0.09 |
| the same, with `min-height: 120px` reserved | heading | 36 ms | none |

These are lab numbers. They show the causes, not what users of a real page get. An image without a size changes almost
nothing in LCP, but alone it brings CLS into the poor range.

## Version

> ⚠️ **VERSION-DEPENDENT: LCP and Event Timing.** Both are Baseline newly available (2025-12-12); Safari has them from
> 26.2. Field data from older versions has gaps.

> ⚠️ **VERSION-DEPENDENT: `layout-shift`.** Only in browsers based on Chromium, from Chrome 84 (read 2026-12-24).

The targets are Google's decision, not a web standard, and may change; INP replaced First Input Delay in 2024 (read
2026-12-24).

## Sources

- web.dev: [Web Vitals](https://web.dev/articles/vitals), [LCP](https://web.dev/articles/lcp),
  [INP](https://web.dev/articles/inp), [CLS](https://web.dev/articles/cls),
  [Optimize LCP](https://web.dev/articles/optimize-lcp), [Optimize CLS](https://web.dev/articles/optimize-cls),
  [Lab and field data](https://web.dev/articles/lab-and-field-data-differences)
- W3C: [Largest Contentful Paint](https://w3c.github.io/largest-contentful-paint/) (sections 1 and 2),
  [Layout Instability](https://wicg.github.io/layout-instability/) (sections 1 to 3),
  [Event Timing](https://w3c.github.io/event-timing/) (sections 1 and 2)

## Related files

- [LongTasks.js](LongTasks.js): INP from single entries, a real click against a scripted one
- [LayoutThrashing.md](LayoutThrashing.md): layouts that your own code forces
- [Measuring.js](Measuring.js): percentiles, observers and `supportedEntryTypes`
- [HttpCaching.md](HttpCaching.md): fewer and smaller requests, also for LCP
- [ResourceLoading.md](ResourceLoading.md): preload, priorities and lazy loading, with the order of the requests
- [PageLifecycle.md](../05-Browser-Platform/PageLifecycle.md): `sendBeacon`, back/forward cache
