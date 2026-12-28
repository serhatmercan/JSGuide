# Weak References

Examples: [WeakReferences.js](WeakReferences.js)

## What it is

A normal reference keeps an object in memory. A weak one does not: it leads to the object only as long as someone else
needs it. JavaScript has two levels:

- `WeakMap` and `WeakSet` attach data to an object. You cannot see when the object is freed, so the result of your
  program does not depend on it.
- `WeakRef` and `FinalizationRegistry` let you see it. That makes them powerful and unpredictable.

## When to use it

| Need | Use |
|---|---|
| extra data for objects that others create (DOM nodes, requests, events) | `WeakMap` |
| remember which objects were handled | `WeakSet` |
| share one big object among several users while at least one of them has it | `WeakRef` in a `Map` |
| remove the empty entries of such a map | `FinalizationRegistry` |
| close a file, a connection, a lock | none of them: `finally`, or `using`, see [ResourceManagement.md](../01-Language-Core/ResourceManagement.md) |
| a cache that saves repeated work | none of them: a `Map` with a limit, see [MemoryLeaks.js](MemoryLeaks.js) |

The first two are everyday tools. MDN advises to avoid the other two where possible, and V8 warns against overusing them.

## How it works

**`WeakMap`.** The entry lives as long as its key. The value is held by the entry, and it may even point back to the key
without holding it. A normal `Map` with an object as key keeps this object until you delete the entry. There is no `size`
and no list of the keys, because the answer would depend on the last garbage collection.

**`WeakRef`.** `deref()` returns the object or `undefined`. Within one job, which means until the running code and its
microtasks are done, the answer stays the same. After that, the object may be gone.

```js
const oImage = oRef.deref();
if (oImage !== undefined) {
    drawImage(oImage);  // safe: the variable holds it now
}
```

**`FinalizationRegistry`.** You register an object together with a *held value*, for example its key. Some time after the
object was freed, the callback gets this value, never the object itself. It never interrupts running code.

**What is guaranteed.** The specification promises very little: an engine may free an object late or never, and it may
skip the callback. When you see a clean result in the examples, that is because they start the garbage collection
themselves in a second process with `--expose-gc`.

## Trade-offs

| | `Map` with a limit | `WeakRef` cache |
|---|---|---|
| Who decides what stays | you, with a rule | the garbage collector |
| Entry in use elsewhere, but old | is thrown out, and may be loaded twice | stays, and everyone gets the same object |
| Entry not in use | stays until the limit is reached | may be gone after the next collection |
| Test | simple | only with `--expose-gc` |

- **Both together.** A small limited cache holds the last objects, and a weak map finds those that are still in use. Do
  this only when a measurement shows that both problems exist *(team advice)*.
- **`WeakMap` or a property.** A property with a symbol is simpler and visible in the debugger. A `WeakMap` also works for
  frozen objects and leaves objects of other owners untouched.
- **`WeakMap` or `#private`.** In your own class, a private field is shorter and says what it means.

## Common mistakes

- **A `WeakRef` cache that "should" stay full.** The engine does not wait until memory gets tight. In the example the
  entry is gone after one collection, and the object is loaded again.
- **A `WeakRef` cache that "should" be emptied.** The opposite is not promised either. An object may stay for the whole
  life of the program.
- **`FinalizationRegistry` for clean-up that must happen.** When the program or the tab ends, no callback runs. An open
  file, a lock or an order must be closed by `finally`.
- **The held value leads to the object.** Then the registry itself keeps it alive, and the callback never comes. Register
  the key or the ID.
- **The registry is not stored.** If the registry is freed, its callbacks may be lost. Keep it as long as the objects.
- **An entry deleted without a look.** Between the end of the old object and the callback, a new object may have taken the
  same key. Check that `deref()` is empty before you delete.
- **`deref()` called twice.** After an `await`, the second call may give `undefined`. Keep the result in a variable.
- **`WeakRef` of a function.** If nobody else holds the listener, it disappears although it is still needed. And a
  neighbouring closure may hold it although nobody needs it.
- **A cached value for a changed object.** A `WeakMap` compares the identity. It does not notice a new item in the order.
- **Strings or IDs as keys.** They are not allowed, because equal strings cannot be told apart. Use a `Map`.

## Version

- `WeakMap` and `WeakSet` are ES2015. `WeakRef` and `FinalizationRegistry` are ES2021 and widely available.

> ⚠️ **VERSION-DEPENDENT: symbols as weak keys.** ES2023, Baseline newly available since 2025-12-09, in Node.js 24 and 26.
> `Symbol("a")` may be a key of a `WeakMap`, `Symbol.for("a")` may not.

## Sources

- ECMAScript: [Managing Memory](https://tc39.es/ecma262/#sec-managing-memory),
  [Processing Model of WeakRef and FinalizationRegistry Targets](https://tc39.es/ecma262/#sec-weakref-processing-model)
- MDN: [`WeakRef`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakRef),
  [`FinalizationRegistry`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/FinalizationRegistry),
  [`WeakMap`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap),
  [Memory management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management)
- V8: [Weak references and finalizers](https://v8.dev/features/weak-references)
- Node.js: [command-line options](https://nodejs.org/api/cli.html) (`--expose-gc`)
- TC39: [finished proposals](https://github.com/tc39/proposals/blob/main/finished-proposals.md) (editions)

## Related files

- [Fundamentals.js](../01-Language-Core/Fundamentals.js): the calls of `WeakMap` and `WeakSet`
- [MemoryLeaks.md](MemoryLeaks.md): what holds an object, and a cache with a limit
- [AsyncErrors.js](../04-Async-and-Concurrency/AsyncErrors.js): `finally` with `await`
- [Profiling.md](Profiling.md): who holds an object
- [Symbols.js](../03-Functions-and-Patterns/Symbols.js): which symbols can be a key
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): `using`, a clean-up at a known time
