# Scope and Closures

Examples: [ScopeAndClosures.js](ScopeAndClosures.js)

## What it is

A *scope* is the part of the source text in which a name is known. It depends on where the name is written, not on who
calls the function. A *closure* is a function together with the variables around the place where it was written. It
keeps access to them, also after the outer function has ended. Every JavaScript function works this way.

## When to use it

- **Scope:** always. Give a name the smallest scope that works, and start with `const` *(team advice)*.
- **Closure:** when a function needs data that nobody else should touch, or that is known earlier than the call:
  settings, a counter, a cache. What is built with this is in
  [HigherOrderFunctions.md](../03-Functions-and-Patterns/HigherOrderFunctions.md).
- **Strict mode:** in all code. Modules and classes have it without a line of yours.

## How it works

**Four scopes.** A name belongs to the nearest scope that fits its keyword:

| Scope | `let`, `const`, `class` | `var` |
|---|---|---|
| block `{ }`, also the head of a `for` | yes | no, it goes to the function around it |
| function | yes | yes |
| module or CommonJS file | yes | yes, and it is no property of `globalThis` |
| top of a classic script (`<script src>`) | visible to all later scripts, no property of `globalThis` | the same, and a property of `globalThis` |

**Before the line.** All names of a scope are known when the scope starts. What you get from them then differs:

| Written | Used before its line |
|---|---|
| `function run() {}` | works |
| `var` | `undefined` |
| `let`, `const`, `class` | `ReferenceError`, also with `typeof` |

The time until the line runs is the *temporal dead zone*. It is about time, not place: a function above the line may use
the name if it is called later. An inner name also hides an outer one from the start of its block, so
`const iPrice = iPrice * 2` fails even if an outer `iPrice` exists.

Default parameters are filled from left to right. `(iStart = iEnd, iEnd = 10)` therefore fails without arguments. They
do not see the variables of the function body.

**A closure shares the variable, not its value.** If the variable changes, the function sees the new value. Two
functions that were created in the same call share it. The next call of the outer function creates a new one.

**Loops.** `for (let i …)` creates a new variable for each turn and copies the value over. `for (var i …)`, or a `let`
above the loop, is one variable, and all functions from the loop see its last value.

**Strict mode.** Code is strict in a module, in a class body, and in a script or function that starts with
`"use strict"`. A CommonJS file and the text of `new Function()` are not strict by themselves. The main differences:

| Code | Not strict | Strict |
|---|---|---|
| assign to an unknown name | creates a global variable | `ReferenceError` |
| write to a read-only property | nothing happens | `TypeError` |
| function declared in a block | visible outside too, once the block has run | visible only in the block |
| `this` in a plain call | the global object | `undefined`, see [ThisBinding.md](../03-Functions-and-Patterns/ThisBinding.md) |
| `010`, the same parameter name twice | allowed | `SyntaxError` |

Leave `with`, `eval` and `arguments.callee` to old code: strict mode forbids the first and the last, and limits `eval`.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| closure for private data | nobody can reach it, no `this` to lose | new functions for every object |
| class with a `#` field | one set of methods for all objects | `this` can get lost |
| function declaration | may stand below its first use, so the main story comes first | can be used before the variables it needs are ready |
| function in a `const` | cannot be replaced, clear order | must stand above its first call |

- **Many objects or one:** for thousands of objects take a class, for a single service a closure is enough
  *(team advice)*.
- **Move old scripts to modules:** strict mode comes at once for the whole file. Look for unknown names and for `this`
  in plain functions first. A linter finds most of them *(team advice)*.

## Common mistakes

- **`var` in a loop with a callback.** All callbacks report the last value. Use `let` in the head of the loop.
- **An old value in a returned object.** `return { Balance: iBalance }` copies the number once. Return a function or a
  getter if it must stay current.
- **The opposite: a value that should not change.** A callback that runs later sees what the variable holds *then*. Copy
  it into a `const` before you hand the callback over.
- **`typeof` as a safe check.** It is safe for a name that does not exist, not for a `let` further down.
- **`"use strict"` below another statement.** It is then a text without effect, and nothing warns you.
- **Joined script files.** One `"use strict"` at the top now covers all of them, or none, if it is no longer first.
- **A function declared inside `if`.** It behaves differently with and without strict mode. Assign it to a variable.
- **A name in a classic script that another script also declares** with `let` or `const`. The second script does not run
  at all. Modules end this.
- **A large object in a closure that lives long.** It stays in memory with the function, see
  [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md).

## Version

- `let`, `const`, `class` and functions in blocks: ES2015, widely available since 2019-03-20. `globalThis`: ES2020,
  widely available since 2022-07-15.

## Sources

- ECMAScript: [Environment Records](https://tc39.es/ecma262/#sec-environment-records), [CreatePerIterationEnvironment](https://tc39.es/ecma262/#sec-createperiterationenvironment), [Strict Mode Code](https://tc39.es/ecma262/#sec-strict-mode-code), [Functions in blocks](https://tc39.es/ecma262/#sec-block-level-function-declarations-web-legacy-compatibility-semantics) (code that is not strict)
- MDN: [Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures), [`let`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let) (temporal dead zone), [Hoisting](https://developer.mozilla.org/en-US/docs/Glossary/Hoisting), [`function`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function), [Strict mode](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode)
- Baseline: web-features data 3.51.0 (read 2026-12-28)

## Related files

- [Fundamentals.js](Fundamentals.js), [Definition.js](Definition.js): the first steps
- [HigherOrderFunctions.md](../03-Functions-and-Patterns/HigherOrderFunctions.md): functions that keep settings, a cache
  or a timer
- [ThisBinding.md](../03-Functions-and-Patterns/ThisBinding.md): `this` follows the call, not the scope
- [ClassFeatures.md](../03-Functions-and-Patterns/ClassFeatures.md): private data with `#`
- [MemoryLeaks.md](../08-Performance-and-Memory/MemoryLeaks.md): what a closure keeps in memory
- [Module.js](../10-Modules-and-Tooling/Module.js): `import` and `export`
- [ESModules.md](../10-Modules-and-Tooling/ESModules.md): names of other files that are not ready yet
