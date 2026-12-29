# Proxy and Reflect

Examples: [ProxyReflect.js](ProxyReflect.js)

## What it is

Every operation on an object ends in one of a few internal methods: read, write, delete, list the keys, call. A `Proxy`
stands in front of an object, the target, and can replace these methods with functions of its own, the traps. `Reflect`
has one function per internal method. In a trap it does what would have happened without the trap.

## When to use it

- Libraries that must react to any property: state of a user interface, mocks in tests, access to remote objects.
- During development, to find out who changes an object.
- A limited loan of an object that can be taken back (`Proxy.revocable()`).

In normal application code there is almost always something simpler: a setter, a method, a function that checks its
input *(team advice)*. A reader does not expect that `oItem.Price = 3` runs code.

## How it works

**One line of code, one or more traps.** `push()` on a proxy calls `set` twice, for the index and for `length`.
`Object.keys()` calls `ownKeys` and then asks for the attributes of each key. Operations without a trap go straight to
the target.

**The receiver.** `get` and `set` get a third or fourth argument: the object that the code really asked. This is the
proxy, or an object that inherits from it. A getter in the target needs it as `this`:

```js
get: (oTarget, sKey) => oTarget[sKey]                               // this = target
get: (oTarget, sKey, oReceiver) => Reflect.get(oTarget, sKey, oReceiver)  // this = who was asked
```

With the first version, a child object gets results calculated from the values of its parent. With `set`, a child would
even write into the parent. So pass the receiver on, unless you have a reason not to.

**`Reflect` answers with true or false** where `Object.defineProperty()` throws. A `set` trap must return this answer.
If it returns nothing, strict code gets a `TypeError`, and code that is not strict loses the value without a message.

**Invariants.** A proxy may not contradict facts that the target has fixed. If a property cannot be changed or removed,
`get` must return its real value, `has` must say yes, and `ownKeys` must list it. The engine checks this after each trap
and throws a `TypeError`. The rule protects everyone who relies on `Object.freeze()`.

**Identity.** The proxy is another object than the target. `===`, `Set` and `Map` see two objects, and changes made
directly on the target pass no trap.

**What is not a property is out of reach.** Private members and the inner data of `Map`, `Set`, `Date` or a promise
belong to the target. A method called through the proxy has the proxy as `this` and throws a `TypeError`. The way out is
to call the method on the target. Then calls inside the object are no longer caught.

## Trade-offs

| Need | Simple way | Proxy only if |
|---|---|---|
| check a value | setter or function | the names are not known before |
| check data from outside | [RuntimeValidation.md](../11-TypeScript-Interop/RuntimeValidation.md) | never |
| read-only object | `Object.freeze()`, see [PropertyDescriptors.js](../02-Data-and-Collections/PropertyDescriptors.js) | the owner must still be able to write |
| react to changes | a method `setName()` that notifies, or an event | any property at any depth counts |
| default for missing keys | `??` or `Map` | an interface that you do not control |
| private data | `#name` | never |

**Deep or flat.** A trap sees only its own level. For nested objects each read must return another proxy. Keep these in
a `WeakMap`, otherwise the same object looks different on each read. A frozen target does not allow this at all, because
the answer would not be the real value.

## Common mistakes

- **`oTarget[sKey]` instead of `Reflect.get()`** with the receiver. It works until somebody inherits or uses a getter.
- **A `set` trap without `return true`.**
- **Validation only in `set`.** `Object.defineProperty()` goes past it. Whoever has the target goes past everything. A
  proxy is no security border if the target can be reached.
- **A proxy for objects with private members,** for example a class of a library. After an update that introduces `#`,
  it breaks.
- **A key treated as text.** It can be a symbol, and a template literal then throws. Use `String(xKey)`.
- **A default for every unknown key.** `await oProxy` and `Promise.resolve()` ask for `then`, `JSON.stringify()` asks
  for `toJSON`. If the trap answers with a function, the program waits forever or writes nonsense.
- **`oReceiver[sKey]` or `${oReceiver}` in the `get` trap.** Both read from the proxy and call the trap again, until a
  `RangeError` stops it. `JSON.stringify(oReceiver)` does the same. `console.log(oReceiver)` does not: Node.js 24 and 26
  show the target without calling the trap (tested).
- **`structuredClone()` and `postMessage()`.** They refuse a proxy. Keep the target for this.
- **A proxy in a hot loop.** See the numbers below.

## Performance

20,000 operations on 1,000 objects in turn. The values change in each round and are added up afterwards, so that the
engine cannot leave the work out. Median of 50 rounds after 30 rounds of warm-up, each case in its own process, four
starts on one computer:

| Nanoseconds per operation, Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| read, plain object | 2 | 2 to 3 |
| read, proxy without traps | 14 to 16 | 13 to 14 |
| read, `get` trap with `Reflect.get()` | 30 to 33 | 30 to 32 |
| write, plain object | 2 to 4 | 2 to 3 |
| write, proxy without traps | 205 to 252 | 195 to 208 |
| write, `set` trap, `Reflect.set()` with the receiver | 224 to 284 | 208 to 217 |
| write, `set` trap, `Reflect.set()` without the receiver | 66 to 99 | 62 to 71 |

A write is so slow because the receiver is the proxy itself. The language then asks the proxy for the attributes of the
property and defines the value through it, so one write passes the proxy three times. Traps for
`getOwnPropertyDescriptor` and `defineProperty` show both extra steps. Without the receiver they are gone, but then a
child object writes into its parent. Correct is better than fast here *(team advice)*.

For a form with 50 fields this is nothing. For a table with a million cells it is.

## Version

- `Proxy` and `Reflect` belong to ES2015 and are widely available.

## Sources

- ECMAScript: [proxy internal methods](https://tc39.es/ecma262/#sec-proxy-object-internal-methods-and-internal-slots) (introduction, `[[Get]]`, `[[Set]]`, `[[Delete]]`, `[[OwnPropertyKeys]]`), [OrdinarySetWithOwnDescriptor](https://tc39.es/ecma262/#sec-ordinarysetwithowndescriptor), [`Reflect.get`](https://tc39.es/ecma262/#sec-reflect.get), [`Reflect.set`](https://tc39.es/ecma262/#sec-reflect.set), [`Proxy.revocable`](https://tc39.es/ecma262/#sec-proxy.revocable)
- MDN: [`Proxy`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy), [`Reflect`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect), [`Reflect.get()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect/get), [Meta programming](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Meta_programming)
- V8: [Optimizing ES2015 proxies in V8](https://v8.dev/blog/optimizing-proxies)

## Related files

- [ClassFeatures.md](ClassFeatures.md): private members
- [Prototypes.md](Prototypes.md): the chain that a receiver comes from
- [ThisBinding.md](ThisBinding.md): why the method gets the proxy as `this`
- [WeakReferences.md](../08-Performance-and-Memory/WeakReferences.md): the `WeakMap` for nested proxies
- [PropertyDescriptors.js](../02-Data-and-Collections/PropertyDescriptors.js): the attributes behind the invariants
- [RuntimeValidation.md](../11-TypeScript-Interop/RuntimeValidation.md): data from outside
