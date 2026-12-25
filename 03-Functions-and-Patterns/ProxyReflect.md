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
| check data from outside | schema, RuntimeValidation (planned, `11`) | never |
| read-only object | `Object.freeze()`, PropertyDescriptors (planned, `02`) | the owner must still be able to write |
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
- **`console.log()` or `oReceiver[sKey]` in the trap.** Reading from the proxy calls the trap again, without end.
- **`structuredClone()` and `postMessage()`.** They refuse a proxy. Keep the target for this.
- **A proxy in a hot loop.** See the numbers below.

## Performance

20,000 operations on one property, median of 50 rounds after 30 rounds of warm-up, each case in its own process, three
starts on one computer:

| Nanoseconds per operation, Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| read, plain object | 1 to 2 | 1 to 2 |
| read, proxy without traps | 12 to 14 | 12 to 20 |
| read, `get` trap with `Reflect.get()` | 27 to 31 | 28 to 32 |
| write, plain object | 0.7 to 0.8 | 0.4 |
| write, `set` trap with `Reflect.set()` | 210 to 253 | 186 to 196 |

For a form with 50 fields this is nothing. For a table with a million cells it is.

## Version

- `Proxy` and `Reflect` belong to ES2015 and are widely available.

## Sources

- ECMAScript: [proxy internal methods](https://tc39.es/ecma262/#sec-proxy-object-internal-methods-and-internal-slots) (introduction, `[[Get]]`, `[[Set]]`, `[[Delete]]`, `[[OwnPropertyKeys]]`), [`Reflect.get`](https://tc39.es/ecma262/#sec-reflect.get), [`Reflect.set`](https://tc39.es/ecma262/#sec-reflect.set), [`Proxy.revocable`](https://tc39.es/ecma262/#sec-proxy.revocable)
- MDN: [`Proxy`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy), [`Reflect`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect), [`Reflect.get()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect/get), [Meta programming](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Meta_programming)
- V8: [Optimizing ES2015 proxies in V8](https://v8.dev/blog/optimizing-proxies)

## Related files

- [ClassFeatures.md](ClassFeatures.md): private members
- [Prototypes.md](Prototypes.md): the chain that a receiver comes from
- [ThisBinding.md](ThisBinding.md): why the method gets the proxy as `this`
- [WeakReferences.md](../08-Performance-and-Memory/WeakReferences.md): the `WeakMap` for nested proxies
- Planned: RuntimeValidation in `11`, PropertyDescriptors in `02`
