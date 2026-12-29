# Function Design

Examples: [FunctionDesign.js](FunctionDesign.js)

## What it is

A function has a visible side: its name, its parameters, its result and its errors. Everyone who calls it depends on
this side. The code inside can change every day, the visible side cannot. This chapter is about cutting that side so
that a wrong call is hard to write and easy to notice.

How parameters, defaults and `length` behave is part of the language, see Sources. The advice on how to use them is
*team advice*.

## When to use it

Spend this care on functions that other files or other teams call. A helper of three lines that is used once needs a
good name and nothing else.

## How it works

**Parameters.** One or two positions are clear, for example `getRange(iStart, iEnd)`. From the third on, or with a
boolean, use an options object:

```js
createUser("John", undefined, false, true, 10);       // what is what?
createUser("John", { Role: "admin", Limit: 10 });     // reads by itself
```

The most important value stays in front as a normal parameter, the rest goes into the options.

**Defaults** apply when the value is `undefined` or missing. `null` is a value and stays. This matters for data from
JSON or a database, where "nothing" is usually `null`. `??` covers both. `||` also replaces `0`, `""` and `false`, which
is often wrong.

A destructured options object needs its own default, `{ … } = {}`. Without it, a call without options throws a
`TypeError`. A default is calculated at each call, so `aTags = []` gives a new array each time.

**The result** has one kind. A function that finds many things returns an array, also for none or one. Then the caller
needs no check before the loop.

**Failure** has three forms, and the question is who can do something about it:

| Form | Fits when | Example |
|---|---|---|
| `undefined` | "nothing there" is a normal answer | `find()`, a search |
| result object with a reason | the caller shows or handles several expected cases | checking a form |
| `throw` | the caller made a mistake, or the work cannot go on | missing option, no connection |

**Pure functions.** The same input gives the same result, and nothing else changes. They need no preparation in a test.
Real programs must also read and write, so put this at the edge: load, then calculate with pure functions, then save.
The clock belongs to the edge, too. Pass it in as a parameter with a default, see
[DesignPatterns.md](DesignPatterns.md).

**Objects are shared.** The function gets the same object as the caller, not a copy. If it changes a property, the
caller sees it. Assigning the parameter itself has no effect outside.

**Early return.** Handle special cases first and leave. The main case then stands at the end without indentation.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| options object | names, any order, easy to extend | a wrong name is silent unless you check it |
| positions | short, the editor shows the order | each new parameter goes to the end |
| check of the options | a clear message at the right place | more code; with TypeScript only needed for data from outside |
| result object | the reason is part of the result | nobody is forced to look at `OK` |
| `throw` | cannot be overlooked by accident | the way out is not visible at the call |
| copy instead of change | no surprise for the caller | more memory; slow for large data in a loop |

**Changing a large array in place** can be right. Then the name should say it, as in `sortInPlace()`, and the function
should not return the array as if it were a new one.

## Common mistakes

- **A boolean as a parameter.** `save(oOrder, true)`. Write two functions, or `{ Draft: true }`.
- **`null` for "use the default".** The default does not apply. Leave the option out or pass `undefined`.
- **`null` in place of the options object.** `= {}` does not help here, and destructuring throws.
- **A list, one object or `null`** from the same function.
- **An error swallowed inside:** `catch { return null; }`. The caller cannot tell "not found" from "no connection".
- **`throw` for a normal answer.** A search without a hit is no error.
- **A function named `get…` that also changes something.** The reader does not look for it there.
- **Changing an argument without saying so.** Two calls then give another result than one.
- **`Date.now()` or `Math.random()` deep inside a calculation.** The test then depends on the day.
- **A default added in the middle.** `length` counts only the parameters before the first default, without rest. A curry
  function or a framework that reads `length` then behaves differently. See
  [HigherOrderFunctions.md](HigherOrderFunctions.md).
- **Too many small functions.** If you must open five of them to understand one line, the cut is wrong.

## Version

- Default parameters, destructuring and rest belong to ES2015, `??` to ES2020. All are widely available.

## Sources

- ECMAScript: [ExpectedArgumentCount](https://tc39.es/ecma262/#sec-static-semantics-expectedargumentcount), [`length` of functions](https://tc39.es/ecma262/#sec-function-instances-length)
- MDN: [Default parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters), [Destructuring](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring) (default value, function parameters), [Rest parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/rest_parameters), [`length`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/length), [Functions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions) (return value, passing arguments)

## Related files

- [Function.js](Function.js): the syntax of parameters
- [Destructuring.js](../01-Language-Core/Destructuring.js): patterns, defaults and missing objects
- [DesignPatterns.md](DesignPatterns.md): strategy and injection with a default parameter
- [HigherOrderFunctions.md](HigherOrderFunctions.md): functions that take or return functions
- [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md): errors in functions that return a promise
- [ErrorHandling.md](../01-Language-Core/ErrorHandling.md): where to catch an error
- [TestDesign.md](../09-Testing/TestDesign.md): what is worth a test
- [Mocking.md](../09-Testing/Mocking.md): test doubles for the edge
