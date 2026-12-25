# 03 — Functions and Patterns

Functions, classes, and small object-oriented and metaprogramming examples.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Function.js](Function.js) | `arguments`, rest and default parameters, recursion, `call` / `apply` / `bind`, IIFE | Node.js | — | — |
| [Arrow.js](Arrow.js) | arrow function syntax and usage | Node.js | — | — |
| [Class.js](Class.js) | `class`, constructors, getters and setters, static methods, inheritance, `instanceof` | Node.js | — | — |
| [OOP.js](OOP.js) | a small practical example (product list) | Node.js | — | — |
| [Symbols.js](Symbols.js) | symbols as keys, description, registry, why they are not private, JSON and copies, well-known symbols, `WeakMap` keys | Node.js | ES2023 | — |
| [ThisBinding.js](ThisBinding.js) | the four rules, their order, lost `this`, `bind`, arrow functions as class fields, listeners, top level | Node.js | — | [ThisBinding.md](ThisBinding.md) |
| [Prototypes.js](Prototypes.js) | lookup, shadowing, `Object.create`, what `class` adds, `super`, limits of `instanceof`, cost of `setPrototypeOf` | Node.js | — | [Prototypes.md](Prototypes.md) |
| [ClassFeatures.js](ClassFeatures.js) | private members, brand check, static blocks, order of construction, `extends` for errors and arrays, mixins, composition | Node.js | ES2022 | [ClassFeatures.md](ClassFeatures.md) |
| [HigherOrderFunctions.js](HigherOrderFunctions.js) | `pipe`, currying, once, memoization with key and limit, promises in a cache, debounce and throttle with a clock | Node.js | — | [HigherOrderFunctions.md](HigherOrderFunctions.md) |
| [Iterators.js](Iterators.js) | iterable and iterator protocol, `return()`, iterator helpers, `Iterator.from`, lazy and early end, single use, cost | Node.js | ES2025 | — |
| [Generators.js](Generators.js) | `yield`, `yield*`, values in both directions, `return()` and `throw()`, `finally`, endless sequences; the chapter also explains `Iterators.js` | Node.js | — | [Generators.md](Generators.md) |
| [ProxyReflect.js](ProxyReflect.js) | traps, the receiver, validation, observing changes, invariants, private members and `Map` behind a proxy, cost | Node.js | — | [ProxyReflect.md](ProxyReflect.md) |
| [DesignPatterns.js](DesignPatterns.js) | factory, strategy, observer, state, dependency injection, command with undo, each with the plain function | Node.js | — | [DesignPatterns.md](DesignPatterns.md) |
| [Recursion.js](Recursion.js) | base case, depth limit, no tail calls, own stack, trampoline, memoization, trees, cycles, deep copy, cost | Node.js | — | — |
| [FunctionDesign.js](FunctionDesign.js) | options object, defaults with `undefined` and `null`, required options, return values and errors, pure functions, `length` | Node.js | — | [FunctionDesign.md](FunctionDesign.md) |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

Back to the [overview](../README.md#topics-covered).
