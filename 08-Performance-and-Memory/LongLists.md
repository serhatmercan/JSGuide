# Long Lists

Examples: [LongLists.js](LongLists.js)

## What it is

A table with 10,000 rows shows about ten of them. The browser still calculates style and layout for all, keeps all in
memory, and does much of it again when the width changes. There are three ways to do less:

- **Portions:** insert the first 100 rows, and the next 100 when the user comes near the end.
- **`content-visibility: auto`:** all rows are in the page, but the browser skips the parts that are out of sight.
- **Virtual rows:** only the visible rows exist. While the user scrolls, the script removes and inserts rows.

## When to use it

Ask first whether anybody needs so many rows. A filter, a search or pages of 50 rows are faster, easier to use and need
no trick *(team advice)*. If the long list has to stay:

- Some hundred rows: nothing. Measure before you change anything.
- Long pages and lists whose data is there anyway: `content-visibility`, because search and `Tab` keep working.
- A stream without an end: portions.
- Tens of thousands of rows, or rows with much content: virtual rows, with the work that follows below.

## How it works

**`content-visibility`** needs two lines per *group* of rows:

```css
.group { content-visibility: auto; contain-intrinsic-height: auto 3000px }
```

The browser skips a group that is not near the window, has no focus and no selection. The second line is the height for
a skipped group. `auto` means: after the group was visible once, use its real height.

**Virtual rows** need the visible range, a spacer with the full height and rows at fixed places:

```js
const iFirst = Math.floor(oBox.scrollTop / iRowHeight);
const iEnd = Math.ceil((oBox.scrollTop + oBox.clientHeight) / iRowHeight);
```

Add a few rows at both ends, so that fast scrolling and `Tab` find a row. Insert the rows in the right order, because
the order in the page is the order for the keyboard and for screen readers.

**What the ways break** (own test, Chrome 159, 10,000 rows, 2026-12-25; the last line is the accessibility tree of the
DevTools protocol, not a test with a screen reader):

| | All rows | `content-visibility: auto` | `content-visibility: hidden` | Virtual rows |
|---|---|---|---|---|
| find in page (`window.find`) | finds row 9000 | finds it and scrolls there | nothing | nothing |
| focus on a button in row 9000 | yes | yes | no | there is no such row |
| row with the focus after scrolling | stays | stays | — | removed: the focus is gone |
| rows in the accessibility tree | all | **only the groups near the window** | none | only the rows that exist |

The third column is for contents that nobody should reach, such as a closed tab. The last row is a surprise: MDN and
web.dev say that skipped content stays in the accessibility tree. The CSS specification allows a browser to leave it
out, and even requires it if the browser would need a layout for it. Do not promise that a screen reader sees all rows.

**Making virtual rows softer:**

| Problem | Help |
|---|---|
| search | an own search field over the *data*, then scroll to the row and focus it |
| focus | keep the row with the focus in the page, also outside the visible range |
| "6 of 20" in a screen reader | `aria-posinset` and `aria-setsize` on each row (`-1` if the total is unknown); in a table `aria-rowindex` and `aria-rowcount` |
| a stream of articles | `role="feed"` with `Page Down` and `Page Up`, and `aria-busy` while you insert |
| printing, copying everything | an export of the data |

## Trade-offs

| Way | Price |
|---|---|
| portions | the page still grows; the footer moves away; `End` does not lead to the end |
| `content-visibility` | the elements still have to be created and need memory; heights are estimates |
| virtual rows | search, focus, screen reader, printing and selecting are your work now |

- **Own code or library:** the example shows the principle for rows of one height. For changing heights, columns and
  touch, a tested library is cheaper *(team advice)*. Test it with the keyboard and a screen reader before you choose
  it.
- **Fixed or unknown height:** with a fixed height the position is one multiplication. Otherwise you estimate, measure
  each row when it appears, and correct the scroll position if the row was above the window.
- **Group size:** small groups skip more exactly, large groups need fewer checks. 100 rows worked well here; measure
  yours.

## Common mistakes

- **`content-visibility` on every small row.** The browser has to watch 10,000 elements. In the test this saved little,
  groups of 100 saved nearly everything.
- **No `contain-intrinsic-size`.** Every group has height 0 at first, so all are near the window, and the browser
  calculates all of them.
- **A wrong estimate.** The list grows while the user scrolls, and the scrollbar jumps. The value is for the content,
  without `padding` and `border`.
- **Reading sizes of skipped rows.** `getBoundingClientRect()` in a loop forces the work that you wanted to save; see
  [LayoutThrashing.md](LayoutThrashing.md).
- **Virtual rows only for the mouse.** Without a kept focus, `Tab` starts again at the top of the page.
- **Rows inserted at the end of the list** after scrolling up. It looks right, but `Tab` jumps.
- **A list higher than the browser allows.** Chrome cut 40 million pixels to 33,554,428. At 30 pixels that is about 1.1
  million rows.
- **Only the rows made faster.** A sort or filter over all data in each key press is a [long task](LongTasks.md),
  however few rows you show.

## Performance

10,000 rows with a text and a button, time from the call until the next picture, median of 5 or 9 runs, in up to three
series:

| Windows 11, Chrome 159 | Until the picture | New width, layout | Elements |
|---|---:|---:|---:|
| all rows | 675 to 777 ms | 180 to 215 ms | 20,001 |
| `content-visibility` on each row | 650 ms | 55 ms | 20,001 |
| `content-visibility` on groups, no size | 669 to 756 ms | 143 to 183 ms | 20,100 |
| `content-visibility` on groups of 100, with size | 65 to 71 ms | 2.6 to 2.8 ms | 20,100 |
| first portion of 100 rows | 19 to 20 ms | 2.1 to 2.4 ms | 202 |
| virtual rows | 18 ms | 0.8 ms | 31 |

About 17 ms of each value are the wait for the next picture. `content-visibility` stays behind the last two because the
script still creates all elements.

## Version

- `IntersectionObserver`, `aria-posinset`, `checkVisibility()` and `contain-intrinsic-size` are widely available.

> ⚠️ **VERSION-DEPENDENT: `content-visibility: auto`.** Baseline newly available since 2025-09-15 (Chrome 85, Firefox
> 125, Safari 26). Older browsers ignore it and show all rows: slower, but correct.

## Sources

- W3C: [CSS Containment 2](https://drafts.csswg.org/css-contain-2/), sections read:
  [`content-visibility`](https://drafts.csswg.org/css-contain-2/#content-visibility),
  [accessibility](https://drafts.csswg.org/css-contain-2/#cv-a11y);
  [Intersection Observer](https://w3c.github.io/IntersectionObserver/) (introduction)
- MDN: [`content-visibility`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility),
  [`contain-intrinsic-size`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/contain-intrinsic-size),
  [`aria-setsize`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-setsize),
  [`aria-rowcount`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-rowcount),
  [`feed`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role)
- web.dev: [`content-visibility`](https://web.dev/articles/content-visibility),
  [virtual lists](https://web.dev/articles/virtualize-long-lists-react-window),
  [large DOM sizes](https://web.dev/articles/dom-size-and-interactivity)

## Related files

- [LayoutThrashing.md](LayoutThrashing.md): `contain`, and layouts that your code forces
- [LongTasks.md](LongTasks.md): work in portions with a time budget
- [Observers.js](../05-Browser-Platform/Observers.js): the API of `IntersectionObserver`
