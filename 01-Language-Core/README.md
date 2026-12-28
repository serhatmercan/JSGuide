# 01 — Language Core

Values, conditions, loops, errors, and the concepts behind them.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Definition.js](Definition.js) | `const` / `let` / `var`, destructuring, `typeof` | Node.js | — | — |
| [Condition.js](Condition.js) | nullish coalescing, ternary, `isNaN`, `Number.isNaN` and `Number.isFinite`, logical operators, double NOT | Node.js | — | — |
| [SwitchCase.js](SwitchCase.js) | `switch`: strict comparison, fall-through, `default`, one scope for all cases, `switch (true)` | Node.js | — | — |
| [Loop.js](Loop.js) | `for`, `for...in`, `for...of`, `while`, `do...while`, labelled loops, `forEach`, `Object.hasOwn` | Node.js | ES2022 | — |
| [TryCatch.js](TryCatch.js) | error handling with `try` / `catch` / `finally`, `throw` | Node.js, stops | — | — |
| [Fundamentals.js](Fundamentals.js) | scope, hoisting, closures, `this`, prototype chain, equality, shallow vs deep copy, event loop, `WeakMap` / `WeakSet` | Node.js | — | — |
| [ScopeAndClosures.js](ScopeAndClosures.js) | block, function, module and global scope, hoisting, temporal dead zone, closures, loops with `var` and `let`, strict mode | Node.js | — | [ScopeAndClosures.md](ScopeAndClosures.md) |
| [Coercion.js](Coercion.js) | conversion to boolean, number and text, `+` and `-`, `==` step by step, `== null`, `<`, hints of `ToPrimitive`, `Object.is` | Node.js | — | [Coercion.md](Coercion.md) |
| [ErrorHandling.js](ErrorHandling.js) | where to catch, `cause`, traps of `finally`, `AggregateError`, `Error.isError`, errors in JSON and copies, stack | Node.js | ES2026 | [ErrorHandling.md](ErrorHandling.md) |
| [ResourceManagement.js](ResourceManagement.js) | `using`, `await using`, closing order, `SuppressedError`, `DisposableStack`, `AsyncDisposableStack`, `move()`, Node.js objects, traps | Node.js | ES2027, Node.js 24.5+ | [ResourceManagement.md](ResourceManagement.md) |
| [Destructuring.js](Destructuring.js) | objects and arrays, defaults only for `undefined`, nested patterns, computed names, rest, swap, `Map` entries, function parameters, the missing semicolon | Node.js | — | — |
| [Operators.js](Operators.js) | `??` against logical OR, logical assignment, optional chaining, precedence, `**`, bitwise operators and 32 bits, a line break after `return` | Node.js | ES2021 | — |
| [TemplateLiterals.js](TemplateLiterals.js) | expressions, line breaks and indentation, tagged templates, `raw` and `String.raw`, the same list of texts at each call, invalid escapes | Node.js | — | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Node.js, stops` means it stops there
  as expected, `Browser` means it needs a page.
- **Version:** the ECMAScript edition to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

`TryCatch.js` ends with an error that it throws on purpose, so Node.js stops with exit code 1.

Back to the [overview](../README.md#topics-covered).
