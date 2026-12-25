# Complexity

Examples: [Complexity.js](Complexity.js)

## What it is

Complexity describes how the work grows with the data, not how long it takes. The practical question is: **what happens
with four times the data?**

| Growth | Four times the data | Typical code |
|---|---|---|
| constant, O(1) | the same | `aList[i]`, `oMap.get(sKey)` in practice |
| logarithmic, O(log n) | two steps more | binary search in sorted data |
| linear, O(n) | 4 times | one loop, `filter`, `includes`, a copy with spread |
| O(n log n) | a little more than 4 times | sorting |
| quadratic, O(n²) | 16 times | a loop in a loop, also a hidden one |

Quadratic code is the usual reason for "it was fast in the test and hangs for the big customer".

## When to use it

- A list grows with the business: orders, users, log lines, rows of an import.
- A profile shows most of the time in `includes`, `find`, `indexOf`, or in copying and garbage collection.
- In a review: a method that searches or copies stands inside a loop.
- The length comes from outside. In Node.js one quadratic handler with a long list stops all other requests.

Do not use it for lists that stay short. With ten elements every way is fast, and the simplest one is the best.

## How it works

**Look for hidden loops.** The dangerous second loop rarely says `for`:

```js
aOrders.filter((oOrder) => aBlocked.includes(oOrder.ID));      // searches the list for each order
aOrders.map((oOrder) => aCustomers.find((oCustomer) => oCustomer.ID === oOrder.CustomerID));
aIDs.reduce((oIndex, sID) => ({ ...oIndex, [sID]: true }), {});  // copies everything in each step
while (aQueue.length > 0) { handle(aQueue.shift()); }            // may move all others in each step
```

**Build an index once.** A `Set` answers "is it in there?", a `Map` finds the object for a key. Building it is one loop,
each question then costs about the same, no matter how many entries there are. ECMAScript demands only that the access
time grows more slowly than the number of entries on average; the engines use hash tables.

**Count or compare, do not guess.** For your own code, count the steps. For built-in methods, measure with *n* and 4 ×
*n*: a ratio near 4 is linear, near 16 quadratic. One size alone tells you nothing about growth.

## Trade-offs

| Way | Good for | Price |
|---|---|---|
| `includes` or `find` in a loop | short lists, code that everybody reads at once | quadratic when both lists grow |
| `Set` or `Map` as an index | many questions to the same data | memory, one pass to build it, must follow changes of the data |
| sort once, then binary search | many questions about ranges, sorted data anyway | sorting costs n log n; inserting means moving elements |
| ask the database | large data that is stored there | a request; needs an index there |

- **When does an index pay off?** With one question, never: building it reads the whole list too. With many questions
  and more than some hundred entries, almost always *(team advice)*.
- **Complexity is not speed.** Between two linear ways the smaller constant wins, and only a measurement shows it, see
  [Measuring.md](Measuring.md).

## Common mistakes

- **`includes` inside `filter`.** Two lists with 4,000 entries mean up to 16 million comparisons. Use a `Set`.
- **The `Set` created inside the callback.** `filter((sID) => !new Set(aBlocked).has(sID))` builds it for each element,
  which is worse than `includes`.
- **Spread in `reduce`.** It looks elegant and copies all earlier results in each step. Change the accumulator, it
  belongs to you alone, or use `Object.fromEntries` or `map`.
- **`shift()` on a long array.** It can move all other elements. For a queue, count an index forward and cut off the
  finished part from time to time.
- **Sorting to find one value.** The largest value needs one pass.
- **`filter(...).length > 0`** where `some` would stop at the first match.
- **A test with ten rows.** It proves the result, not the growth. Add one test with a realistic number of rows.
- **Optimizing code that runs ten times.** Measure first. A `Map` for three states only makes the code longer.
- **A regular expression overlooked.** It can grow far worse than quadratic, see
  [RegExpDoS.md](../07-Security/RegExpDoS.md).

## Performance

Measured on one computer, so read the growth and not the exact number. The two rows on spread are the median of nine
separate processes, the others a single run:

| Time on Windows 11 | Size | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|---:|
| `filter` with `includes`, text IDs | 2,000 | 8.4 ms | 6.9 ms |
| | 8,000 | 159 ms | 158 ms |
| the same with a `Set` | 2,000 | 0.4 ms | 1.3 ms |
| | 8,000 | 1.8 ms | 2.2 ms |
| object built with spread in `reduce` | 250 | 3.4 ms | 3.6 ms |
| | 1,000 | 81 ms | 78 ms |
| the same with `Object.fromEntries` | 1,000 | 2.9 ms | 3.0 ms |
| array emptied with `shift()` | 10,000 | 2.0 ms | 1.5 ms |
| | 20,000 | 455 ms | 465 ms |
| | 80,000 | 14,465 ms | 14,725 ms |

`shift()` shows why one size is not enough: with 10,000 elements it looks harmless, with twice as many it takes about
200 times as long or more. This limit belongs to the engine and may move with a new version.

The spread in `reduce` copies 16 times as many entries for four times the data, as the example file counts. The time
grew 22 to 24 times. One part of the difference is garbage collection: in a separate process with `--trace-gc` there was
no collection with 250 entries, but 222 (Node.js 24) and 245 (Node.js 26) with 1,000, which took 11 ms together. V8's
slower dictionary form of an object is not the reason: the object with 1,000 entries did not have it yet, one with 2,000
did. Further causes were not separated.

## Version

- Everything here is widely available. `toSorted()` belongs to ES2023.
- ECMAScript describes the results of array methods, not their speed. Only for `Map`, `Set` and the weak collections it
  demands access times that are sublinear on average.

## Sources

- ECMAScript: [Map objects](https://tc39.es/ecma262/#sec-map-objects), [Set objects](https://tc39.es/ecma262/#sec-set-objects),
  [`Array.prototype.shift`](https://tc39.es/ecma262/#sec-array.prototype.shift)
- MDN: [`Set`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set),
  [`Map`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map)
- Node.js: [Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
  (complexity of a callback)

## Related files

- [Array.js](../02-Data-and-Collections/Array.js), [Map.js](../02-Data-and-Collections/Map.js),
  [Set.js](../02-Data-and-Collections/Set.js): the methods themselves
- [LongTasks.md](LongTasks.md): work that stays long although it grows only linearly
- [RegExpDoS.md](../07-Security/RegExpDoS.md): growth that an attacker can use
- [NodeEventLoop.md](../06-Node/NodeEventLoop.md): a slow loop in a server, and the delay for all other requests
- [Benchmarking.md](Benchmarking.md): two ways compared under fair conditions
- [EngineBasics.md](EngineBasics.md): what V8 watches while code runs, and why it gets slower or faster
