# Generators and Iterators

Examples: [Generators.js](Generators.js), [Iterators.js](Iterators.js)

## What it is

An **iterable** is an object that `for...of`, spread and destructuring can walk through. It has a method
`[Symbol.iterator]()` that returns an **iterator**. An iterator has one job: each call of `next()` gives `{ value, done
}`.

A **generator** is the easy way to write an iterator. The function stops at each `yield` and continues with the next
call of `next()`. Its variables stay as they were. The object that it returns is an iterator and an iterable at the same
time.

## When to use it

- Your own collection should work with `for...of`.
- The values come one after the other and may be many: rows of a large file, pages, nodes of a tree.
- The caller decides how many values are needed, even from an endless sequence.

If all values are small in number and needed anyway, return an array. It has a length, can be read twice, and is easier
to look at in the debugger *(team advice)*.

## How it works

**Pull, not push.** Nothing runs until somebody asks. The call of a generator function runs not one line of its body,
only the defaults and the destructuring of its parameters. So a check of the arguments throws only at the first
`next()`. Put such checks into a normal function that returns the generator.

**One pass.** An iterator goes forward and cannot be reset. An iterable should therefore give a new iterator for each
loop: `*[Symbol.iterator]() { … }` in a class does this. A generator object returns itself, so a second loop finds
nothing.

**The end has two ways.** If the source ends, `done` is `true`. If the consumer stops earlier (`break`, `return`, an
error in the loop, destructuring with fewer names), the language calls `return()` on the iterator. In a generator this
works like a `return` at the waiting `yield`, and `finally` runs:

```js
function* readRows() {
    try {
        yield* loadRows();
    } finally {
        closeFile();     // also after break
    }
}
```

**yield\*** hands over to another iterable. It passes on `next(value)`, `return()` and `throw()`, and its own result is
the `return` value of the other generator.

**Both directions.** `next(value)` becomes the result of the waiting `yield`. The value of the first call is lost,
because no `yield` is waiting yet. `throw(oError)` raises the error at that place.

**Iterator helpers** such as `map`, `filter`, `take` and `drop` work on iterators, not on iterables:
`oSet.values().map(…)`, not `oSet.map(…)`. They are lazy. An array chain finishes one step for all values; helpers take
one value through all steps.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| array and its methods | simple, repeatable, fast | everything in memory, everything calculated |
| iterator helpers | stop early, no arrays in between | one pass, slower per value |
| generator | the logic reads from top to bottom | the caller must finish or close it |
| iterator by hand | full control over each call | the position, `return()` and the end are your work |
| async generator | sources that must wait | see [AsyncIteration.md](../04-Async-and-Concurrency/AsyncIteration.md) |

**Values in both directions** are powerful and hard to follow. For work with promises use `async` functions. Generators
fit where the steps themselves should be visible, for example to test them without a server.

## Common mistakes

- **The position in the iterable instead of the iterator.** The second loop finds nothing, and two loops at the same
  time disturb each other.
- **A function that takes "an iterable" and reads it twice.** With an array it works, with a generator the second pass
  is empty. Take an array, or copy it once.
- **`next()` by hand without `return()`.** The `finally` of the generator does not run, the file stays open. Use
  `for...of`.
- **A `return` in `finally`.** It hides an error that is on its way.
- **The `return` value expected in a loop.** `for...of` and spread ignore it. Only `yield*` and `next()` show it.
- **`yield` in a callback of `forEach`.** It is a syntax error. Use `for...of`.
- **`[...oEndless]`.** It never ends and fills the memory. Limit it first.
- **`break` out of an array iterator** and the belief that it is finished. It has no `return()` and goes on at the same
  place. This can be used on purpose, see [ConcurrencyLimits.md](../04-Async-and-Concurrency/ConcurrencyLimits.md).
- **A helper and its source used together.** Both take from the same position, so each misses values.
- **Deleting from an array during the loop.** The next element is skipped. A `Map` or `Set` does not have this problem.

## Performance

Double 20,000 numbers, keep every third, add them up. Median of 50 rounds after 30 rounds of warm-up, each case in its
own process, three starts on one computer:

| Nanoseconds per number, Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| `for...of` over an array | 3 to 4 | 3 to 7 |
| `for...of` over a generator | 29 to 34 | 26 to 30 |
| array methods | 19 to 21 | 17 to 21 |
| iterator helpers | 33 to 37 | 34 to 43 |
| array methods, only the first five results | 17 to 18 | 14 to 17 |
| iterator helpers, only the first five results | 0.1 | 0.1 |

Helpers are not faster by themselves. They win when they can stop early, or when the arrays in between would be large.
With real work per value, such as reading a row, the difference disappears *(team advice: measure your own case)*.

## Version

- Generators and the iteration protocols belong to ES2015 and are widely available.

> ⚠️ **VERSION-DEPENDENT: iterator helpers and `Iterator.from()`.** ES2025, in Node.js 24 and 26, Baseline newly
> available (2025-03-31). `Iterator.concat()` (ES2026) joins several iterables. It is in Node.js 26 but not in 24,
> Baseline newly available (2026-03-24). `yield*` for each source does the same in every version. `Iterator.zip()`
> (ES2027) is in neither of the two.

## Sources

- ECMAScript: [iterator interface](https://tc39.es/ecma262/#sec-iterator-interface), [IteratorClose](https://tc39.es/ecma262/#sec-iteratorclose), [`Iterator.from`](https://tc39.es/ecma262/#sec-iterator.from), [`take`](https://tc39.es/ecma262/#sec-iterator.prototype.take), [GeneratorResumeAbrupt](https://tc39.es/ecma262/#sec-generatorresumeabrupt)
- MDN: [Iteration protocols](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols), [`Iterator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator), [`Iterator.concat()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator/concat), [`function*`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*), [`yield*`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/yield*), [`Generator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Generator)
- V8: [Iterator helpers](https://v8.dev/features/iterator-helpers)

## Related files

- [AsyncIteration.md](../04-Async-and-Concurrency/AsyncIteration.md): `for await`, async generators, pipelines
- [NodeStreams.md](../06-Node/NodeStreams.md): generators as steps of a stream
- [Symbols.js](Symbols.js): what a symbol is
- [HigherOrderFunctions.md](HigherOrderFunctions.md): `pipe` for functions
