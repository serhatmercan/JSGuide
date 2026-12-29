# The Binding of this

Examples: [ThisBinding.js](ThisBinding.js)

## What it is

`this` is a hidden parameter. A regular function gets its value with each call, not when it is written. So the question
is never "in which object does this function stand?" but "how was it called?". Arrow functions are the exception: they
have no `this` of their own and use the one of the code around them.

## When to use it

- Methods of classes and objects that work with the data of their object.
- Functions that several objects share, for example through a prototype or a mixin.

Leave it out where a parameter does the same. A function that takes `oOrder` as an argument cannot lose it, and is
easier to test *(team advice)*.

## How it works

Four rules, the strongest first:

| Rule | Call | `this` |
|---|---|---|
| 1. `new` | `new Product()` | the new object |
| 2. explicit | `work.call(oItem)`, `apply`, or a function made with `bind` | the first argument |
| 3. with a dot | `oItem.work()` | the object directly before the dot |
| 4. plain | `work()` | `undefined` in strict code, otherwise the global object |

Modules and the bodies of classes are always strict. A CommonJS file in Node.js is not, unless it says so. In code that
is not strict, a number or text given as `this` is also turned into an object.

**Why the method loses its object.** `oCart.add` is only a property that holds a function. The dot counts at the moment
of the call. When you store the function in a variable or pass it on, the receiver calls it without the dot, and rule 4
applies:

```js
const { add } = oCart;
add("Pen");                         // TypeError in a class: this is undefined
aNames.forEach(oCart.add);          // the same, forEach makes a plain call
aNames.forEach((s) => oCart.add(s));  // the call has its dot again
```

**bind** creates a new function that remembers `this` and the first arguments. A second `bind` can add arguments but not
change `this`, because it only wraps the first bound function. `new` ignores the bound object.

**Callbacks.** The one who calls decides. Array methods such as `map()` and `find()` make a plain call, but take a
second argument for `this`; `reduce()` and `sort()` do not. `addEventListener` uses the element with the listener. A
timer in Node.js passes its `Timeout` object, a browser the window.

**Top level.** `this` is `undefined` in a module, `module.exports` in a CommonJS file, and the global object in a
classic script.

## Trade-offs

Four ways to pass a method as a callback:

| Way | Good for | Price |
|---|---|---|
| `() => this.save()` at the place of use | almost everything, easy to read | a new function each time; keep it if you must remove the listener |
| `this.save = this.save.bind(this)` in the constructor | one function to add and remove | one function per object; a line that people forget |
| `save = () => { … }` as a class field | the same, shorter | one function per object; not on the prototype |
| `handleEvent()` on the object *(browser and `EventTarget`)* | many event types with one object | fewer people know it |

A class field with an arrow function is the right tool for a few handlers in a class with few objects. It is the wrong
default for all methods: a child class cannot replace it with a normal method, `super.save()` does not find it, and a
test cannot replace it on the prototype.

## Common mistakes

- **A method passed without its object:** `setTimeout(oCart.save, 100)`, `promise.then(oApi.parse)`,
  `aRows.map(this.format)`.
- **`removeEventListener` with a new `bind`.** Each call of `bind` gives another function, so nothing is removed. Keep
  the function, or use a signal, see [Cancellation.md](../04-Async-and-Concurrency/Cancellation.md).
- **An arrow function as a method of an object literal.** The braces of an object create no `this`. The function sees
  the one outside.
- **A regular function inside a method,** for example in `map`. It has its own `this`. In code that is not strict there
  is no error, only `NaN` or `undefined`.
- **`const that = this`** in new code. It works, but an arrow function says the same.
- **A child class with a method of the same name as an arrow field.** The field belongs to the object and wins. No
  error, the child method simply never runs.
- **A static method taken out of its class.** It loses `this` like any other method.
- **`call` on an arrow function.** The first argument is ignored without a warning.

## Performance

Memory of one object with one number and five functions, measured with 100,000 objects on one computer, four starts with
the same result:

| Memory per object on Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| five methods | 32 bytes | 32 bytes |
| five arrow functions as fields | 392 bytes | 392 bytes |

For one dialog this is nothing. For 100,000 rows it is 36 MB.

## Version

- Everything is widely available: class fields since 2025-03-12, private members since 2024 (web-features data, read
  2026-12-25).
- The code compiled from class fields by older versions of build tools may differ in details. See "a field is defined,
  not assigned" in [ClassFeatures.md](ClassFeatures.md).

## Sources

- ECMAScript: [OrdinaryCallBindThis](https://tc39.es/ecma262/#sec-ordinarycallbindthis), [EvaluateCall](https://tc39.es/ecma262/#sec-evaluatecall), [bound functions](https://tc39.es/ecma262/#sec-bound-function-exotic-objects)
- MDN: [`this`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this), [`bind()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind), [arrow functions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions)

## Related files

- [Function.js](Function.js), [Arrow.js](Arrow.js): the syntax
- [Fundamentals.js](../01-Language-Core/Fundamentals.js): `this` in ten lines
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): listeners that nobody removed
- [CommonJS.md](../10-Modules-and-Tooling/CommonJS.md): the function around a CommonJS file
- [Prototypes.md](Prototypes.md): where an inherited method is found
- [ClassFeatures.md](ClassFeatures.md): private members, fields and the order of construction
