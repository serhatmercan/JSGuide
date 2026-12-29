# Error Handling

Examples: [ErrorHandling.js](ErrorHandling.js)

## What it is

`throw` ends the running function and every caller above it, until a `catch` takes the value. Error handling is the
decision *where* this `catch` stands, what it does, and what the people who read the log will find.

This chapter is about synchronous code. With promises the same questions have other traps, see
[AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md).

## When to use it

Catch an error only where you can do one of these *(team advice)*:

- **Go on in a useful way:** a default value, a second source, the next row.
- **Add what the caller cannot know:** the file, the order, the step. Throw a new error with `cause`.
- **End the task properly at the top:** one answer to the user, one entry in the log. The top is an event handler, a
  request handler, a job or `main()`.

Everywhere else write no `try`. To clean up, `finally` without `catch` is enough.

An expected answer such as "not found" is often no error at all, see
[FunctionDesign.md](../03-Functions-and-Patterns/FunctionDesign.md).

## How it works

**`cause`** keeps the first error when you throw a second one:

```js
try {
    return readPort(sText);
} catch (oError) {
    throw new Error(`Cannot use ${sFile}`, { cause: oError });
}
```

The second argument is an options object. `new Error(sText, oError)` runs, but drops the reason. A `cause` can be any
value, also an object with a code and details. `console.error()` in Node.js shows the first three errors of a chain.

**`finally`** runs in every case, also after `return` and `throw`. What leaves the `finally` block wins:

| In `finally` | What the caller gets |
|---|---|
| nothing special | the result or error of `try` |
| `return`, or `break` and `continue` of a loop around it | the error is gone |
| a second error | only the second one |

**`AggregateError`** carries a list in `errors`. It fits when you try all steps and report afterwards: closing three
files, checking a form. `Promise.any()` uses it too.

**Is it an error?** `throw` accepts any value, so a `catch` cannot be sure what it gets:

| Value | `instanceof Error` | `Error.isError()` |
|---|---|---|
| normal error, or an instance of an own class | `true` | `true` |
| error from an iframe or a `vm` context | `false` | `true` |
| `Object.create(Error.prototype)` | `true` | `false` |
| `{ name, message }`, a text, `null` | `false` | `false` |

`instanceof` is still right for the question "is it *my* `OrderError`?". How to write such a class is in
[ClassFeatures.md](../03-Functions-and-Patterns/ClassFeatures.md).

**What gets lost.** `name` usually stands on the prototype, and `message`, `stack` and `cause` are not enumerable:

| Way | Kept | Lost |
|---|---|---|
| `JSON.stringify()` | own properties such as `OrderID` | `name`, `message`, `stack`, `cause` |
| `structuredClone()`, `postMessage()` to a worker | `message`, `name` of a built-in type; in Node.js also `stack` and `cause` | the class, its name, own properties |

For a log or another thread, build a plain object. Name the allowed fields instead of copying all own properties: one of
them may be a password. Limit the depth, because a chain of causes can lead back to itself.

**The stack** is taken when the error is *created*, not when it is thrown. Throwing the same object again keeps it. V8
keeps ten lines. `Error.captureStackTrace(oError, check)` leaves out `check` and the functions that it called, so
that the first line shows the caller of a helper. Neither is part of ECMAScript.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| let it pass | no code, the original stack | the message may mean nothing to the caller |
| new error with `cause` | says what was going on | long chains if every level does it; do it where the topic changes |
| `catch` for one kind only | mistakes in the code stay visible | a check for the kind in each `catch` |
| stop at the first error | simple | the user corrects one field at a time |
| collect in an `AggregateError` | all problems at once | the caller must read `errors` |

- **Recognize by class, `name` or `code`:** a class is safe inside one program. Across contexts and package copies use
  `code` or `name`. The message is for people, and Node.js may change its texts in any version.
- **Large or small `try` block:** a small one says what can fail. A large one also catches what you did not think of.

## Common mistakes

- **`catch` with only a log line.** The function goes on and returns `undefined`. Throw again, or do not catch.
- **Log and throw at each level.** One problem then fills the log five times. Log once, at the top *(team advice)*.
- **`catch { return 0; }`** for every error. It also hides a spelling mistake in your own code.
- **`return` in `finally`.** The error disappears without a trace. A linter finds it.
- **A clean-up that can fail, in `finally`.** Its error hides the reason. Catch it there, or collect both.
- **`throw "text"`.** No stack, no `name`. `throw null` even lets a `catch` fail that reads `oError.message`.
- **`new Error(oError.message)`.** Stack, type and `cause` of the first error are lost. Use `cause`.
- **Comparing the message.** The next version, or another engine, has another text.
- **The full error in an answer to a user.** Stack and `cause` show paths. Send a short text and an ID *(team advice)*.
- **`try` around code that runs later.** A timer or an event handler starts its own chain of calls. Its error does not
  come back to this `catch`. What happens then is in [Process.md](../06-Node/Process.md).

## Performance

Called 20,000 times per round, median of 50 rounds after 30 rounds of warm-up, each way in its own process, three starts
each with Node.js 24.24 and 26.15 on one computer. The call that does not fail is 1:

| Way on Windows 11 | Ratio, all six starts |
|---|---|
| `try` with a call that does not fail | 1 |
| throw and catch an error object that already exists | 14 to 34 |
| create an error, throw and catch it | 300 to 590 |
| the same, and read `stack` | 1,150 to 2,500 |

The table has no row without `try`. The price of an error is its stack: taking it, and even more turning it into
text. A new error took 2 to 4 microseconds. That matters only if a loop fails thousands of times, for example when it
checks a million rows. Return a value there. Do not share one error object to save time, its stack shows the wrong
place.

## Version

> ⚠️ **VERSION-DEPENDENT: `Error.isError()`.** ES2026, limited availability: Safari does not have it (read 2026-12-28).
> Node.js 24 and 26 have it; for a `DOMException` the answer is right from 24.3 on. Without it, `instanceof Error`
> covers everything except errors from another context.

- `cause`: ES2022, widely available since 2024-03-20. `AggregateError`: ES2021, since 2023-03-16. `catch` without a
  variable: ES2019, since 2022-07-15.
- `stack` and `Error.captureStackTrace()`: not in ECMAScript. The web-features data has no entry for the second one, so
  check that it exists before you call it.

## Sources

- ECMAScript: [Error Objects](https://tc39.es/ecma262/#sec-error-objects), [InstallErrorCause](https://tc39.es/ecma262/#sec-installerrorcause), [`Error.isError()`](https://tc39.es/ecma262/#sec-error.iserror), [AggregateError Objects](https://tc39.es/ecma262/#sec-aggregate-error-objects), [The `try` Statement](https://tc39.es/ecma262/#sec-try-statement)
- MDN: [`Error`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error), [`cause`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause), [`isError()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/isError), [`AggregateError`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AggregateError), [`try...catch`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch), [`throw`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/throw), [`captureStackTrace()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/captureStackTrace), [Structured clone](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm) (error types)
- V8: [Error causes](https://v8.dev/features/error-cause), [Stack trace API](https://v8.dev/docs/stack-trace-api)
- Node.js: [Errors](https://nodejs.org/api/errors.html) (`cause`, `code`, `captureStackTrace`)
- Baseline: web-features data 3.51.0 (read 2026-12-28)

## Related files

- [TryCatch.js](TryCatch.js): the syntax
- [ClassFeatures.md](../03-Functions-and-Patterns/ClassFeatures.md): own error classes
- [FunctionDesign.md](../03-Functions-and-Patterns/FunctionDesign.md): throw, or return an object with a reason
- [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md): promises, `await` and unhandled rejections
- [Process.md](../06-Node/Process.md): `uncaughtException` and the end of a process
- [ResourceManagement.md](ResourceManagement.md): `using` keeps both errors
