# Map and Set

Examples: [Map.js](Map.js), [Set.js](Set.js)

## What it is

A `Map` holds entries of a key and a value. A `Set` holds values, each one once. Both accept any value as a key, not
only text, and both keep the order in which entries were added.

An object can look like a `Map`, and an array like a `Set`. The difference is the purpose: an object describes one thing
with known fields, a `Map` is a collection that grows and shrinks.

## When to use it

| Need | Choice |
|---|---|
| one thing with known fields, data for JSON | object |
| entries that come and go, keys from users or other systems | `Map` |
| keys that are objects or numbers | `Map` |
| an ordered list, duplicates allowed, access by position | array |
| "is it in there?", every value once, compare two groups | `Set` |
| extra data for an object that somebody else owns | `WeakMap`, see [WeakReferences.md](../08-Performance-and-Memory/WeakReferences.md) |

This choice is *team advice*; the properties behind it are in the next section. What a search costs in an array and in a
`Set` is in [Complexity.md](../08-Performance-and-Memory/Complexity.md).

## How it works

**Equality of keys.** `Map` and `Set` compare with SameValueZero. That is `===` with one exception, `NaN`:

| Two values | `===`, `indexOf()` | `Map`, `Set`, `includes()` | `Object.is()` |
|---|---|---|---|
| `NaN`, `NaN` | different | same | same |
| `0`, `-0` | same | same | different |
| `1`, `"1"` | different | different | different |
| `{ ID: 1 }`, `{ ID: 1 }` | different | different | different |

An object is found only with the same object, not with an equal one. For a key made of several fields, build a text with
`JSON.stringify([a, b])`. There is no way to give a `Map` an own comparison.

**Against an object as a collection:**

| Question | `Map` | Object |
|---|---|---|
| Keys | any value | text and symbols; `1` becomes `"1"` |
| Keys of its own at the start | none | inherits `constructor` and others, except with `Object.create(null)` |
| Key `__proto__` from a user | a normal key | can change the prototype, see [PrototypePollution.md](../07-Security/PrototypePollution.md) |
| Order | as added | whole numbers first, then the other texts as added |
| Number of entries | `size` | `Object.keys(oData).length` |
| JSON | `{}`, the content is lost | works |

**Order.** A new value for an existing key keeps the place. Only `delete()` and `set()` again move the entry to the end.

**Changes during a loop.** `for...of` and `forEach()` do not work on a copy:

| Change in the loop | Effect |
|---|---|
| delete the current or an earlier entry | safe |
| delete a later entry | it is not visited |
| add an entry | it is visited too, so the loop may never end |
| delete a visited entry and add it again | it is visited a second time |

**Set methods.** `union()`, `intersection()`, `difference()` and `symmetricDifference()` give a new `Set`;
`isSubsetOf()`, `isSupersetOf()` and `isDisjointFrom()` give a boolean. The argument must have `size`, `has()` and
`keys()`. A `Map` has them and counts with its keys. An array does not and causes a `TypeError`.

**JSON.** `JSON.stringify()` sees no own fields in a `Map` or `Set` and writes `{}`, without an error. Convert it:
`[...oMap]` works for every key that JSON can hold, `Object.fromEntries(oMap)` for text keys. A replacer and a reviver
are in [JSON.js](JSON.js).

## Trade-offs

- **No short form.** A `Map` has no literal, no destructuring by key and no `?.` on its entries.
- **References stay.** A `Map` as a cache holds its keys and values until somebody deletes them. It needs a limit, see
  [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md).
- **Copies are shallow.** `new Map(oMap)` copies the entries, not the objects in them, see [Cloning.md](Cloning.md).
- **The order of `intersection()` can surprise.** It follows the smaller of the two Sets. Sort the result if the order
  matters.

## Common mistakes

- **`oMap[sKey] = xValue`.** It creates a property on the object. `size` stays 0 and `get()` finds nothing.
- **`oMap.get({ ID: 1 })`.** A new object is a new key. Use the ID itself as the key.
- **`if (oMap.get(sKey))` as a check.** `0`, `""` and `undefined` can be stored values. Use `has()`.
- **`new Set("tea")`.** A text is split into characters. Write `new Set(["tea"])`.
- **`new Map(oObject)`.** An object is not iterable, so it is a `TypeError`. Use `new Map(Object.entries(oObject))`.
- **`forEach((sKey, xValue) => …)`.** The value comes first, then the key.
- **`oSet.union(aList)`.** Wrap the array first: `oSet.union(new Set(aList))`.

## Version

- `Map` and `Set` belong to ES2015. The set methods belong to ES2025 and are widely available since 2026-12-11.

> ⚠️ **VERSION-DEPENDENT: `getOrInsert()`.** ES2026, Baseline newly available (2026-02-14), in Node.js 26 but not in 24
> (tested). `oGroups.getOrInsert(sKey, []).push(xValue)` replaces the check with `has()`. `getOrInsertComputed()` takes
> a function and calls it only when the key is missing.

## Sources

- ECMAScript: [Map Objects](https://tc39.es/ecma262/#sec-map-objects), [Set Objects](https://tc39.es/ecma262/#sec-set-objects), [SameValueZero](https://tc39.es/ecma262/#sec-samevaluezero), [`Map.prototype.forEach()`](https://tc39.es/ecma262/#sec-map.prototype.foreach), [`Set.prototype.intersection()`](https://tc39.es/ecma262/#sec-set.prototype.intersection)
- MDN: [`Map`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map), [`Set`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set), [`getOrInsert()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map/getOrInsert), [equality comparisons](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Equality_comparisons_and_sameness)

## Related files

- [ArrayNonMutating.js](ArrayNonMutating.js): `Map.groupBy()` and `Object.groupBy()`
- [Object.js](Object.js): objects, `Object.hasOwn()`
- [WeakReferences.js](../08-Performance-and-Memory/WeakReferences.js): `WeakMap`, `WeakSet`
