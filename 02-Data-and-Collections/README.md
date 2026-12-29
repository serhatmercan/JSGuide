# 02 — Data and Collections

Arrays, objects, `Map` and `Set`, strings, numbers, dates and regular expressions.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Array.js](Array.js) | add, remove, search, iterate, sort, copy and merge | Node.js | — | — |
| [ArrayObject.js](ArrayObject.js) | arrays of objects: grouping, duplicates, mapping, sorting | Node.js | ES2024 | — |
| [Object.js](Object.js) | destructuring, spread, optional chaining, `Object` static methods | Node.js | ES2022 | — |
| [Map.js](Map.js) | `Map`: keys and their equality, order, changes in a loop, counting, grouping, merging, JSON | Node.js | — | [Map.md](Map.md) |
| [Set.js](Set.js) | `Set`: removing duplicates, equality, `union`, `intersection`, `difference` and other set methods, JSON | Node.js | ES2025 | — |
| [String.js](String.js) | search, replace, split, slice, case conversion, padding | Node.js | — | — |
| [Math.js](Math.js) | `Math` methods, parsing, rounding, random numbers | Node.js | — | — |
| [Date.js](Date.js) | `Date` object, UTC and local time, formatting | Node.js | — | — |
| [RegExp.js](RegExp.js) | regular expressions, common patterns | Node.js | — | — |
| [PropertyDescriptors.js](PropertyDescriptors.js) | `defineProperty`, assign against define, `freeze` and `seal`, strict errors, order of keys, `Object.create(null)`, copies with getters | Node.js | — | — |
| [ArrayNonMutating.js](ArrayNonMutating.js) | `toSorted`, `toReversed`, `toSpliced`, `with`, `at`, `findLast`, `flat`, `Object.groupBy`, `Map.groupBy`, holes | Node.js | ES2024 | — |
| [Sorting.js](Sorting.js) | default order, comparators, several fields, stability, missing values, text with `Intl.Collator`, numbers in text, cost | Node.js | ES2023 | — |
| [Cloning.js](Cloning.js) | assignment, spread, JSON, `structuredClone` and what each one loses, nested updates, when no copy is needed | Node.js | — | [Cloning.md](Cloning.md) |
| [JSON.js](JSON.js) | replacer and reviver, `toJSON`, dates, `BigInt`, large numbers, invalid input, `__proto__` as a key | Node.js | ES2026 | — |
| [Numbers.js](Numbers.js) | `0.1 + 0.2`, tolerance, safe integers, `BigInt`, money, rounding, parsing, `NaN` and `-0` | Node.js | — | [Numbers.md](Numbers.md) |
| [Unicode.js](Unicode.js) | code units, code points, graphemes, safe cutting, `normalize`, lone surrogates, case that changes the length | Node.js | ES2024 | [Unicode.md](Unicode.md) |
| [RegExpAdvanced.js](RegExpAdvanced.js) | named groups, lookaround, `matchAll`, sticky, `d` and `v` flag, `RegExp.escape`, modifiers, safe replacement text | Node.js | ES2025 | [RegExpAdvanced.md](RegExpAdvanced.md) |
| [Intl.js](Intl.js) | numbers, currency, units, dates with a time zone, relative time, plurals, lists, names of codes, durations, missing languages, reuse of a formatter | Node.js, browser | — | — |
| [Temporal.js](Temporal.js) | plain and zoned types, `Instant`, `Duration`, clock changes, ambiguous local times, comparing, conversion from and to `Date` | Node.js, browser | ES2027, Node.js 26+ | [Temporal.md](Temporal.md) |
| [TypedArrays.js](TypedArrays.js) | `ArrayBuffer` and views, overflow, `subarray` and `slice`, `DataView` and byte order, resizable buffers, `transfer`, `Float16Array` | Node.js | ES2025 | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Node.js, browser` means checked in both, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

[Map.md](Map.md) also explains `Set.js`.

Some results in `Date.js` depend on the current date and the time zone. Random numbers in `Math.js` differ on each run.

Back to the [overview](../README.md#topics-covered).
