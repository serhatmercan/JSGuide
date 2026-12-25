# Prototypes

Examples: [Prototypes.js](Prototypes.js)

## What it is

Every object has a link to another object, its prototype, or to `null`. If a property is missing, the engine asks the
prototype, then the prototype of the prototype, until it finds the property or reaches `null`. This chain is the only
inheritance in JavaScript. `class` is a safer way to write it, not a second system.

## When to use it

You use prototypes with every class and every array method. Working with them directly makes sense in few cases:

- `Object.create(null)` for a table whose keys come from outside, if a `Map` does not fit.
- Reading the chain to understand a library or an error.
- Old code with constructor functions that you maintain.

For new types write a class.

## How it works

**Reading** walks up the chain. The method is found on the prototype, but `this` is still the object of the call, see
[ThisBinding.md](ThisBinding.md).

**Writing** does not change the prototype. An assignment normally creates an own property that hides the inherited one.
This is called shadowing. Two cases differ:

- The chain has a setter with this name: the setter runs, no property is created.
- The chain has a read-only property with this name: the assignment fails, with a `TypeError` in strict code and
  silently otherwise. This happens below a frozen object.

**Two things with a similar name.** The prototype of an object is its link. The property `prototype` belongs to a
function or class and is the object that `new` uses as the link for new objects:

```js
Object.getPrototypeOf(oCar) === Car.prototype;   // true
Object.getPrototypeOf(Car) === Car.prototype;    // false: this is the chain of the class itself
```

**What `class` adds** to a constructor function: a call without `new` fails, methods are not enumerable, the code is
strict, `extends` connects both chains (objects and static members), and private members exist. `super.present()` starts
its search above the object in which the method was written, not above `this`.

**`instanceof`** checks whether `Car.prototype` is somewhere in the chain. It does not know who created the object.

## Trade-offs

| Way to set the prototype | Good for | Price |
|---|---|---|
| `class` and `new` | types with behaviour | — |
| `Object.create(oProto)` | one object with a given prototype | properties must be added afterwards |
| `{ __proto__: oProto }` in a literal | short, and standard, unlike `oItem.__proto__ = …` | easy to confuse with the old accessor; slow in V8, see below |
| `Object.setPrototypeOf(oItem, oProto)` | an object that already exists and that you cannot create differently | slow, and it can slow down other code that uses the object |

**Checks for a type.** `instanceof` is fine for your own classes within one program. For arrays use `Array.isArray()`:
an array from a frame or a `vm` context has another `Array.prototype`. For proof that your class built the object, use a
private member, see [ClassFeatures.js](ClassFeatures.js).

## Common mistakes

- **An array or object on the prototype.** All objects share it. `push()` changes it for everyone. Create it in the
  constructor or as a field.
- **`for...in` without a check.** It also lists inherited properties. Use `Object.keys()` or `Object.entries()`.
- **`oItem.hasOwnProperty(sKey)`** for outside data. The object may have no such method, or its own version of it. Use
  `Object.hasOwn()`.
- **`sKey in oTable`** with a normal object. `"toString" in {}` is true.
- **Methods added to `Array.prototype` or `Object.prototype`.** A later version of the language may bring the same name
  with another meaning. For attacks through this object see
  [PrototypePollution.md](../07-Security/PrototypePollution.md).
- **`Car.prototype = { … }` after objects exist.** Older objects keep the old one, `instanceof` becomes false for them,
  and `constructor` is missing.
- **`Child.prototype = Object.create(Parent.prototype)`** in old code without setting `constructor` again. `extends`
  does all of it.
- **`setPrototypeOf` to give a parsed object its methods.** Create the object with its class: `Order.fromJSON(oData)`
  *(team advice)*.

## Performance

Create an object with one value and read the value or call one method. Median of 25 rounds after 15 rounds of warm-up,
each case in its own process, three to four starts on one computer:

| Nanoseconds per object, Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| class with `new` | 7 to 8 | 8 to 14 |
| `Object.create()`, then the value | 15 to 22 | 10 to 27 |
| literal with `__proto__` | 108 to 142 | 83 to 122 |
| `Object.setPrototypeOf()` | 121 to 145 | 97 to 112 |

MDN says that `__proto__` in a literal is optimized and can be faster than `Object.create()`. In this test it was as
slow as `setPrototypeOf()`. For a few objects this does not matter. The reason for the cost is the hidden class, see
[EngineBasics.md](../08-Performance-and-Memory/EngineBasics.md).

The length of the chain made no visible difference in a warm loop: a method 1 or 20 steps up took 1 to 3 ns.

## Version

- Everything is widely available, `Object.hasOwn()` since ES2022.
- `oItem.__proto__` as a property works in browsers and Node.js, but MDN marks it as deprecated.

## Sources

- ECMAScript: [OrdinaryGet](https://tc39.es/ecma262/#sec-ordinaryget), [OrdinarySetWithOwnDescriptor](https://tc39.es/ecma262/#sec-ordinarysetwithowndescriptor), [OrdinarySetPrototypeOf](https://tc39.es/ecma262/#sec-ordinarysetprototypeof), [OrdinaryHasInstance](https://tc39.es/ecma262/#sec-ordinaryhasinstance)
- MDN: [Inheritance and the prototype chain](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain), [`Object.setPrototypeOf()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/setPrototypeOf), [`instanceof`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/instanceof)
- V8: [Fast properties](https://v8.dev/blog/fast-properties) (hidden classes), [Super fast super property access](https://v8.dev/blog/fast-super)

## Related files

- [Class.js](Class.js): the syntax of classes
- [ThisBinding.md](ThisBinding.md): why an inherited method sees the right object
- [ClassFeatures.md](ClassFeatures.md): private members, order of construction, composition
- [Object.js](../02-Data-and-Collections/Object.js): methods for own properties
- [PropertyDescriptors.js](../02-Data-and-Collections/PropertyDescriptors.js): read-only properties, `freeze`
