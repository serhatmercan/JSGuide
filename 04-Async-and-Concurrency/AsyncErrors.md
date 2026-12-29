# Errors in Asynchronous Code

Examples: [AsyncErrors.js](AsyncErrors.js)

## What it is

An error in asynchronous code travels along the promise, not along the call stack. `throw` inside an `async`
function rejects its promise. The error becomes an exception again only where somebody awaits that
promise. If nobody does, it becomes an *unhandled rejection*.

## When to use it

Decide for each function that calls something asynchronous:

- **Let it pass** if the function can add nothing. This is the normal case and needs no code.
- **Add context** if the caller cannot understand the error: throw a new one with `cause`.
- **Handle it** where a useful answer exists: a default value, another source, a message to the user.
- **Clean up** in `finally`, whatever the outcome is.

## How it works

`try` / `catch` sees a rejection only through `await`. That makes one word important:

```js
async function getUser() {
    try {
        return await loadUser();  // without await, the catch block never runs
    } catch {
        return "guest";
    }
}
```

Without `await` the function has already left the `try` block when the promise rejects.

In a chain, `catch()` handles every error above it and returns a new promise. If the handler returns, the
chain goes on as a success; if it throws, the error goes on. `then(onSuccess, onError)` is different:
`onError` does not see errors from `onSuccess`.

A promise that rejects without a handler is reported by the host: Node.js raises `unhandledRejection` on
`process`, a browser fires `unhandledrejection` on `window`. If the Node.js event has no listener, the
rejection becomes an uncaught exception and the process ends with exit code 1.

## Trade-offs

- **`return await` or `return`:** outside a `try` block both give the caller the same result. `return await`
  also keeps the function in the stack trace, and with a native promise it is not slower. Use it as the default.
- **Catch early or late:** early handling knows the details, late handling knows what the user needs. Catch
  low only to add context or to recover, and log in one place at the top *(team advice)*.
- **Own error classes or a code property:** a class works well with `instanceof` in one code base. Across
  package copies, workers or frames `instanceof` fails, and a property such as `name` or `code` is safer.
- **Stop or go on after an unhandled rejection:** the state of the program is unknown then. A listener should
  log, release resources and end the process; a supervisor starts it again.

## Common mistakes

- **A catch block that only logs.** The caller gets `undefined` and takes it for a success. Throw again after
  the log, or do not catch.
- **`return` in `finally`.** It replaces the result and swallows the error.
- **`forEach` with an `async` callback.** `forEach` ignores the returned promises: nobody waits, and an error
  is unhandled. Use `for...of` or `Promise.all` with `map`.
- **`try` around `setTimeout`.** The callback runs later, outside the `try` block. Turn the timer into a
  promise and put the work behind it.
- **A promise without `await` or `catch()`.** If you do not want to wait, say so and still handle the error:
  `sendStatistics().catch(logError)`.
- **A new error without `cause`.** The original message and stack are lost.
- **`throw "text"`.** A string has no stack, and `oError.message` is `undefined`. Throw `Error` objects.
- **Every error treated as the expected one.** `catch { return null; }` also hides a typo. Check the type and
  throw the rest again.

## Version

- `async` / `await`: ES2017. `finally()` on promises: ES2018. `cause`: ES2022. All widely available.
- Since Node.js 15 an unhandled rejection ends the process; before, it was only a warning. The option
  `--unhandled-rejections` changes this.

## Sources

- ECMAScript: [Await](https://tc39.es/ecma262/#await),
  [HostPromiseRejectionTracker](https://tc39.es/ecma262/#sec-host-promise-rejection-tracker),
  [evaluation of `try`](https://tc39.es/ecma262/#sec-try-statement-runtime-semantics-evaluation)
- MDN: [`await`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await),
  [`async function`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function),
  [Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises),
  [`Error.cause`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause),
  [JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model),
  [`unhandledrejection`](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event),
  [`rejectionhandled`](https://developer.mozilla.org/en-US/docs/Web/API/Window/rejectionhandled_event)
- Node.js: [`unhandledRejection`](https://nodejs.org/api/process.html#event-unhandledrejection),
  [`uncaughtException`](https://nodejs.org/api/process.html#event-uncaughtexception),
  [`--unhandled-rejections`](https://nodejs.org/api/cli.html#--unhandled-rejectionsmode),
  [`error.cause`](https://nodejs.org/api/errors.html#errorcause)

## Related files

- [AsyncTesting.js](../09-Testing/AsyncTesting.js): a forgotten `await` in a test
- [PromiseCombinators.md](PromiseCombinators.md): what happens when one of several promises rejects
- [EventLoop.md](EventLoop.md): why a timer callback runs outside your `try` block
- [TryCatch.js](../01-Language-Core/TryCatch.js): synchronous errors
- [ErrorHandling.md](../01-Language-Core/ErrorHandling.md): where to catch, `cause`, what a log entry may contain
- [ResourceManagement.md](../01-Language-Core/ResourceManagement.md): `await using`, both errors stay visible
