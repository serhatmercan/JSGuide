# Class Features

Examples: [ClassFeatures.js](ClassFeatures.js)

## What it is

Classes have more than methods and `extends`: private members with `#`, fields, static blocks, and a fixed order in
which an object is built. This chapter covers these parts, the traps of inheritance, and the question whether you need
inheritance at all.

## When to use it

- **A class** for objects with data and rules that belong together, and of which there are several.
- **Private members** for everything that callers should not depend on. What is private can change later.
- **`extends`** if the child can be used everywhere the parent can, for example your own error classes.

Take a plain function for one operation without state, and a module for a single service *(team advice)*.

## How it works

**Private members** are not properties. No list, copy, `JSON.stringify()` or bracket access shows them, and a wrong name
is a syntax error before the code runs. "Private" means the class, not the object: a method may read the private members
of another object of the same class.

**Brand check.** `#iBalance in xValue` is true only for objects that the class has built. `instanceof` looks only at the
prototype chain, so `Object.create(Account.prototype)` passes it. See [Prototypes.md](Prototypes.md).

**Static blocks** run once, when the class is defined, in the order in which they are written among the static fields.
They can use `try` and private members.

**The order of construction** explains most surprises:

1. fields of the parent, then the parent constructor
2. fields of the child, directly after `super()`
3. the rest of the child constructor

```js
class View { constructor() { this.init(); } }
class ListView extends View {
    Title;                              // step 2: defines Title as undefined
    init() { this.Title = "Orders"; }  // step 1: runs too early
}
new ListView().Title;                   // undefined
```

**A field is defined, not assigned.** `Size = 1` in a child creates a new property, even if the parent has a setter for
`Size`. The setter does not run. `this.Size = 1` in the constructor calls it.

**Mixins.** `extends` takes any expression. A function that receives a class and returns a child of it can add one
ability to different classes.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| private member `#x` | real protection, checked by the parser | not visible in tests; fails behind a `Proxy`; lost in `structuredClone()` |
| `_x` by agreement | simple, works everywhere | everybody can use it, and somebody will |
| `WeakMap` outside the class | data for objects of someone else | more code, slower, see [WeakReferences.md](../08-Performance-and-Memory/WeakReferences.md) |
| inheritance | short, `instanceof` works | the child depends on inner details of the parent |
| composition | shows only what you choose | methods must be passed on by hand |
| mixin | one ability for many classes | long chains, name clashes, harder to find the source |

**Composition first.** Inheritance is the strongest connection between two classes: each new method of the parent also
appears in the child. If you extend a class only to reuse its code, put an object of it into a private member instead.
MDN gives the same advice for built-in classes.

## Common mistakes

- **The parent constructor calls a method that a child replaces.** The child has no fields yet. Build first, then start:
  a static `create()` or a separate `init()` call by the user of the class.
- **A field declared again in the child without a value.** It resets what the parent constructor has set. In TypeScript
  this happens when a field is repeated only for its type; `declare` in front of it avoids that (tested with the type
  stripping of Node.js).
- **`this.#iCount` in a static method.** Through a child class, `this` is the child, and the call throws. Write the name
  of the class.
- **An error class without a name.** The log says `Error`. Set `name` on the prototype. `this.constructor.name` can
  become a single letter after minification *(team advice)*.
- **`cause` forgotten.** Pass the options object on to `super()`, otherwise the original error is lost.
- **`extends Array` with another constructor.** `map()` calls it with a length. Old methods such as `map()` return the
  child class, new ones such as `toSorted()` a plain array.
- **`extends Map` to forbid `set()`.** The constructor of `Map` calls `set()` itself. Use composition.
- **`structuredClone()` or spread for an object with private members.** The result is a plain object without them.
- **Private because it is modern.** A plain data object, for example a line of an order from a service, needs no class.
- **Deep inheritance.** With more than two levels of your own, nobody knows where a method comes from *(team advice)*.

## Performance

Median of 25 rounds after 15 rounds of warm-up, each case in its own process, four starts on one computer:

| Nanoseconds per step, Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| create and read: public field | 6 to 8 | 8 to 10 |
| create and read: private field | 6 to 7 | 8 to 10 |
| create and read: private field and private method | 7 to 8 | 8 to 9 |
| create and read: `WeakMap` | 450 to 840 | 165 to 190 |
| read 1,000 objects again: public or private field | 7 to 8 | 7 to 8 |
| read 1,000 objects again: `WeakMap` | 16 to 17 | 15 to 20 |

Speed is no reason against private members. V8 had a slower way for them before version 9.7.

## Version

- Private fields, private methods, `#x in o`, class fields and static blocks belong to ES2022 and are widely available
  (web-features data, read 2026-12-25).
- Decorators and `accessor` are not part of the language yet. Node.js 24 and 26 report a syntax error.

## Sources

- ECMAScript: [class definitions](https://tc39.es/ecma262/#sec-class-definitions) (ClassDefinitionEvaluation),
  [InitializeInstanceElements](https://tc39.es/ecma262/#sec-initializeinstanceelements),
  [DefineField](https://tc39.es/ecma262/#sec-definefield),
  [PrivateFieldAdd](https://tc39.es/ecma262/#sec-privatefieldadd)
- MDN: [Classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes),
  [private elements](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements),
  [public class fields](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields),
  [static blocks](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Static_initialization_blocks),
  [`extends`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/extends) (built-ins, mix-ins,
  avoiding inheritance)
- V8: [Faster initialization of new class features](https://v8.dev/blog/faster-class-features)

## Related files

- [Class.js](Class.js), [OOP.js](OOP.js): the basic syntax
- [ThisBinding.md](ThisBinding.md): arrow functions as fields
- [Prototypes.md](Prototypes.md): what `extends` connects
- [WebComponents.md](../05-Browser-Platform/WebComponents.md): classes as elements of a page
- [WeakReferences.md](../08-Performance-and-Memory/WeakReferences.md): data for objects that you did not create
- [ProxyReflect.md](ProxyReflect.md): why private members fail behind a proxy
- [DesignPatterns.md](DesignPatterns.md): when a class is worth it, and when a function is enough
- [ErrorHandling.md](../01-Language-Core/ErrorHandling.md): `cause`, where to catch
- [Bundling.md](../10-Modules-and-Tooling/Bundling.md): names after minifying, static members and tree shaking
