# Cloning

Examples: [Cloning.js](Cloning.js)

## What it is

A variable does not contain an object, it points to one. `const oSame = oOrder` therefore makes no copy. A **shallow**
copy is a new object whose nested objects are still the old ones. A **deep** copy shares nothing with the original.

Between the two stands the **path copy**: only the objects from the top down to the change are new, everything else is
shared on purpose.

## When to use it

| Situation | Way |
|---|---|
| the function only reads | no copy |
| the object is new, and nobody else has it yet | no copy, change it |
| a change in state that others also hold | path copy |
| data must be kept as it is now, for example for "undo" | path copies do this already; otherwise `structuredClone()` |
| you hand out data that a stranger may change | `structuredClone()`, or freeze it, see [PropertyDescriptors.js](PropertyDescriptors.js) |
| an object of your own class | a method `copy()` in the class |

The choice between them is *team advice*. What each way keeps and loses is fact, see Sources.

## How it works

**What survives the copy:**

| In the original | spread, `Object.assign()` | JSON and back | `structuredClone()` |
|---|---|---|---|
| nested object | shared | copied | copied |
| `undefined` | stays | lost, `null` in an array | stays |
| `NaN`, `Infinity` | stays | `null` | stays |
| `BigInt` | stays | `TypeError` | stays |
| `Date` | shared | text | copied |
| `Map`, `Set` | shared | `{}` | copied |
| function | shared | lost, `null` in an array | `DataCloneError` |
| symbol as a key / as a value | stays / stays | lost / lost | lost / `DataCloneError` |
| getter | its value | its value | its value |
| class (prototype) | lost | lost | lost |
| private members | lost | lost | lost |
| frozen | no longer | no longer | no longer |
| cycle | shared | `TypeError` | stays |

The class of an object at the top is lost in all three. Built-in types such as `Date` and `Map` are an exception only
for `structuredClone()`.

**An `Error`** keeps its message with `structuredClone()`, and the name if it is one of the built-in names. Your own
error class becomes a plain `Error`, and its own fields are gone. The specification only recommends keeping further data
such as `cause`; Node.js keeps it.

**Path copy.** Each level on the way gets a spread, the changed value stands last:

```js
const oMoved = {
    ...oState,
    User: { ...oState.User, City: "Oslo" }
};
oMoved.Items === oState.Items;  // shared, nothing in it has changed
```

This gives a second gain. If nobody changes objects in place, "is it the same object?" also answers "has it changed?",
without looking inside.

**In a list** use `map()` or `with()`, see [ArrayNonMutating.js](ArrayNonMutating.js).

## Trade-offs

| Way | Gain | Price |
|---|---|---|
| spread | short, fast, keeps symbols and functions | only one level; the class is lost |
| JSON | works everywhere, result can be stored | loses values without an error |
| `structuredClone()` | deep, knows cycles and built-in types | functions stop it; everything is new, so comparing by identity no longer works |
| path copy | small, the rest is shared | long code for deep data; everyone must follow the rule |
| own `copy()` | keeps the class and its private members | must be extended with each new field |

If a path copy needs more than three levels, the data is often too deep. Keep items in a `Map` or an object by ID and
copy one entry *(team advice)*.

## Common mistakes

- **Spread as a deep copy.** `{ ...oState }.User.Name = "Anna"` also changes the old state.
- **JSON for data with dates.** The copy holds text, and `getTime()` fails much later, somewhere else.
- **`structuredClone()` for a class instance.** The result looks right in the console, but its methods are missing.
- **A deep copy "to be safe" at every step.** It costs time, and every comparison by identity says "changed".
- **`Object.assign(oDefaults, oOptions)`.** The first argument is the target, so this changes the defaults. Write `{
  ...oDefaults, ...oOptions }`.
- **`new Array(3).fill({})`.** Three places, one object. Use `Array.from({ length: 3 }, () => ({}))`.
- **A copy of a frozen object is not frozen.** Freeze it again if this matters.
- **A deep copy written by hand** without cycles and without care for the key `__proto__`. See
  [Recursion.js](../03-Functions-and-Patterns/Recursion.js) for one that handles both.

## Performance

One state with 10,000 items, each with a nested object, and one item to change. Three starts each with Node.js 24.24 and
26.15 on one computer, 20 rounds of warm-up, 40 measured rounds, changing order, median. The time of a path copy is 1:

| Way on Windows 11 | Ratio, all six starts, Node.js 24.24 and 26.15 |
|---|---|
| path copy (top, list, one item) | 1 |
| copy of every level with spread, written for this shape | 60 to 85 |
| JSON and back | 700 to 1,200 |
| `structuredClone()` | 1,600 to 2,600 |

The ratio grows with the amount of data that did **not** change. `structuredClone()` took 2.2 to 2.6 times as long as
JSON, also with 100 items. That is the price for cycles and types, and no reason to use JSON where it loses data. With
small data, or once per click, none of this matters. Measure your own case as in
[Benchmarking.md](../08-Performance-and-Memory/Benchmarking.md).

## Version

- `structuredClone()` is part of the HTML standard, not of ECMAScript. Widely available since 2024-09-14, in Node.js 24
  and 26.
- Object spread belongs to ES2018, `with()` to ES2023.

## Sources

- HTML: [StructuredSerializeInternal](https://html.spec.whatwg.org/multipage/structured-data.html#structuredserializeinternal), [StructuredDeserialize](https://html.spec.whatwg.org/multipage/structured-data.html#structureddeserialize)
- ECMAScript: [CopyDataProperties](https://tc39.es/ecma262/#sec-copydataproperties), [`Object.assign()`](https://tc39.es/ecma262/#sec-object.assign), [SerializeJSONProperty](https://tc39.es/ecma262/#sec-serializejsonproperty)
- MDN: [`structuredClone()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone), [Structured clone algorithm](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm), [Shallow copy](https://developer.mozilla.org/en-US/docs/Glossary/Shallow_copy)

## Related files

- [PropertyDescriptors.js](PropertyDescriptors.js): `freeze`, and a copy that keeps getters
- [ArrayNonMutating.js](ArrayNonMutating.js): methods that give a new array
- [Recursion.js](../03-Functions-and-Patterns/Recursion.js): a deep copy written by hand, cycles
- [SharedMemory.md](../04-Async-and-Concurrency/SharedMemory.md): move or share bytes instead of copying them
- [ClassFeatures.md](../03-Functions-and-Patterns/ClassFeatures.md): private members
