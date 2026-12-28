# Layout Thrashing

Examples: [LayoutThrashing.js](LayoutThrashing.js)

## What it is

**Layout** is the step in which the browser calculates the size and position of the elements. Normally it happens once
per picture, after your code. If your code changes a style and then asks for a size, the browser cannot wait: the answer
has to be right, so it calculates at once. That is a **forced layout**.

One forced layout is usually harmless. **Layout thrashing** is a loop that writes, reads, writes, reads: each read
forces a new layout, 400 elements mean 400 layouts instead of one.

## When to use it

Think about it when

- a loop changes elements and uses `offsetWidth`, `scrollHeight`, `getBoundingClientRect()` or `getComputedStyle()`;
- a profile shows many short "Layout" entries inside one function, or the insight "Forced reflow";
- something moves with the pointer or with scrolling;
- an interaction is slow *after* the handler has ended: that is one large layout, not thrashing.

## How it works

The browser marks the layout as out of date with each change and calculates only when somebody needs the result. So the
order decides, not the number of reads or writes:

```js
for (const oBox of aBoxes) {
    oBox.style.width = `${oList.offsetWidth}px`;  // write, read, write, read: one layout per box
}

const iWidth = oList.offsetWidth;                 // one read
for (const oBox of aBoxes) {
    oBox.style.width = `${iWidth}px`;             // writes only
}
```

**Read first, then write.** At the start of a `requestAnimationFrame` callback the values of the last picture are still
valid, so reads are cheap there. Writes at the end of it are part of the next picture.

**When the code is spread over components,** nobody sees the whole order. A small queue helps: every component hands in
its reads and its writes, and the queue runs all reads before all writes, once per picture.

**Ask later instead of now.** `ResizeObserver` and `IntersectionObserver` report sizes and positions after the layout
that happens anyway.

**Avoid the layout.** `transform` and `opacity` change the picture, not the layout. `offsetTop` therefore stays the same
after a `transform`, while `getBoundingClientRect()` includes it.

**Make the layout smaller.** With `contain` an element promises that its content does not affect the outside. `content`
can be used widely. `strict` allows the browser more, but the content no longer counts for the size of the element, so
you have to set it.

## Trade-offs

| Way | Good for | Price |
|---|---|---|
| read first, then write | one function, one loop | two loops instead of one, values in between are stored |
| queue per picture | many independent components | the result comes later; errors are harder to trace |
| `ResizeObserver` | reacting to a size | asynchronous, no use for a value that you need now |
| `transform` instead of `top` or `width` | movement and scaling | neighbours do not make room; text is scaled, not wrapped |
| `contain: strict` | long lists, widgets of a fixed size | you set the size; whatever sticks out is cut off |

- **A forced layout can be right.** To place a menu, you have to insert it, measure it and position it. One forced
  layout per action is the correct price; one per row is not.
- **CSS before JavaScript.** Flexbox, grid, `aspect-ratio` or container queries often make the measuring unnecessary
  *(team advice)*.

## Common mistakes

- **The read hidden in a helper.** `isTooWide(oBox)` or a getter of a library reads the layout. The loop looks harmless;
  the profile names the line.
- **Scrolling to the end after every new row.** `scrollTop = scrollHeight` forces a layout per row. Insert all rows,
  then scroll once.
- **`requestAnimationFrame` as the cure.** Moving the mixed loop into the callback changes when it runs, not how often
  it calculates.
- **A write for every pointer event.** Remember the last position and write once per picture.
- **`will-change` everywhere.** It is a hint for few elements that are about to move, and web.dev warns that extra
  layers can cause problems of their own. Remove it when the movement is over.
- **Animating `top`, `left`, `width` or `height`.** Each picture needs a layout. Use `transform`.
- **`contain: strict` without a size.** The element collapses to a height of 0.
- **Optimizing without a profile.** Ten elements do not thrash. Look for the many "Layout" entries first.

## Performance

Measured on one computer with a list of 400 boxes, median of 11 runs, two series. The layouts were counted by Chrome
itself (`LayoutCount` of the DevTools protocol):

| Windows 11, Chrome 159 | Time | Layouts |
|---|---:|---:|
| width per box, read in the loop | 47 to 91 ms | 400 |
| width per box, read once | 1.5 to 2.3 ms | 1 |
| mark wide boxes, mixed | 57 to 60 ms | 401 |
| mark wide boxes, separated | 3.8 to 4.0 ms | 2 |
| 300 rows, scroll after each | 20 to 25 ms | 301 |
| 300 rows, scroll once | 0.6 ms | 2 |

| Windows 11, Chrome 159 | Result |
|---|---:|
| change the text in one of 4,000 boxes of fixed height, then layout, no `contain` | 0.9 ms |
| the same with `contain: content` | 1.0 ms |
| the same with `contain: strict` | 0.1 ms |
| layouts in an animation of 60 pictures with `top` | 60 |
| the same with `transform` | 1 |

In this test only `strict` made the layout faster. `content` still helps against side effects, but measure before you
expect speed from it.

## Version

- `requestAnimationFrame`, `ResizeObserver` and `contain` are Baseline widely available.

> ⚠️ **VERSION-DEPENDENT: `content-visibility`.** It also skips the layout of content outside the visible area; Baseline
> newly available (2025-09-15). See [LongLists.md](LongLists.md).

> ⚠️ **VERSION-DEPENDENT: long animation frames.** The field `forcedStyleAndLayoutDuration` finds forced layouts on the
> devices of real users, only in browsers based on Chromium (Chrome 123, read 2026-12-24).

## Sources

- W3C: [CSSOM View](https://drafts.csswg.org/cssom-view/) (`offsetWidth`, `getBoundingClientRect`),
  [CSS Containment](https://drafts.csswg.org/css-contain/) (section 3),
  [Long Animation Frames](https://w3c.github.io/long-animation-frames/) (section 2)
- HTML Standard:
  [Animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames)
- MDN: [`requestAnimationFrame()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame),
  [`contain`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/contain),
  [`offsetWidth`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/offsetWidth)
- web.dev: [Avoid layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing),
  [Animations guide](https://web.dev/articles/animations-guide)
- Chrome DevTools: [Forced reflow](https://developer.chrome.com/docs/performance/insights/forced-reflow)

## Related files

- [LongTasks.md](LongTasks.md): the time until the next picture, of which layout is a part
- [Profiling.md](Profiling.md): recording a page and reading the result
- [DOM.js](../05-Browser-Platform/DOM.js): selecting and changing elements
- [WebVitals.md](WebVitals.md): layout shifts that the user sees
- [LongLists.md](LongLists.md): rows out of sight that need no layout
- [Observers.js](../05-Browser-Platform/Observers.js): the size of an element without asking for it
