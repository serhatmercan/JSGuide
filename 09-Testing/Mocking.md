# Mocking

> ⚠️ **VERSION-DEPENDENT: Node.js 24.3 for `mock.property()`.** `mock.module()` needs the flag
> `--experimental-test-module-mocks` and is marked as early development in Node.js 24 and 26.

## What it is

A test replaces a part that is slow, random or not reachable: the network, the clock, a payment service. The names for
the replacements (stub, spy, fake, mock) are in [TestDesign.md](TestDesign.md). Node.js brings one tool for all of
them, `mock` from `node:test`.

## When to use it

Try it in this order *(team advice)*:

1. **The real part,** if it is fast and gives the same result every time: a function, a `Map`, a temporary folder.
2. **Inject.** The code takes its helper as a parameter with a default value, and the test passes its own. That is
   plain JavaScript and survives a change of the test tool. See
   [DesignPatterns.md](../03-Functions-and-Patterns/DesignPatterns.md).
3. **Replace a method** with `t.mock.method()`, for code that uses a global such as `fetch`.
4. **Replace a module** with `mock.module()`, for old code that you cannot change yet.

## How it works

**A mock writes down its calls.** `callCount()`, and for each call `arguments`, `result` and `error`. For an async
function `result` is the promise, not the value.

**`mock.method()` without an implementation is a spy.** The original still runs. For `sendMail()` that means: the mail
is sent.

**Who restores it?** `t.mock` belongs to one test and is restored when the test ends, also after a failure. The `mock`
that you import belongs to the file: it stays until `mock.restoreAll()` or `mock.reset()`. Prefer `t.mock`.

**The clock.** `t.mock.timers.enable()` stops the time, `tick()` moves it. What moves *(own tests)*:

| Moves with `tick()` | Stays real |
|---|---|
| `setTimeout`, `setInterval`, `setImmediate` as globals | the same functions imported by name from `node:timers` or `node:timers/promises` |
| `timers.setTimeout()` of the default import | `performance.now()`, `process.hrtime()` |
| `new Date()`, `Date.now()` | `Temporal.Now`, `Intl.DateTimeFormat().format()` without a date |
| `scheduler.wait()` | `queueMicrotask()`, `process.nextTick()` |

`AbortSignal.timeout()` moved in 24.24 and 26.15, but not in 24.3. One `tick(200)` does not run a timer that another
timer sets on the way: use several steps.

**An export of an ES module cannot be replaced.** `mock.method(oModule, "getRate")` throws, because the importer has
only a view of the variable. Only the module itself can change it, see
[ESModules.md](../10-Modules-and-Tooling/ESModules.md). `mock.module()` goes another way: it gives the next `import()`
a different module. So it must run before the import, and modules that are already loaded keep the real one.

## Trade-offs

- **A mock makes a test fast and less true.** It says what you believe about the other part.
- **Checking calls ties the test to the steps.** `callCount()` is right when the call *is* the result: a mail is sent
  once, a card is charged once. In other cases check the value.
- **A fake costs more than a stub** and pays off when many tests need the same part.

**How many are too many?** *(team advice)* When the preparation of the mocks is longer than the test, or a function
needs more than two or three of them, the function does too much. Separate the calculation from the calls: the
calculation needs no mock.

## Common mistakes

- **A test that only tests its mock.** `getRate` gives 2, the test calls `getRate()` and expects 2. No line of your
  own code has run. Break the code on purpose: this test stays green.
- **A mock that no longer fits.** The service now gives `Amount` instead of `Price`, the mock still gives `Price`, and
  all tests are green. What helps: the same checks for the real part and for the fake, as in the last example of
  [Mocking.js](Mocking.js). The check of the real part may run less often, for example once a day.
- **One `Response` for all calls.** Its body can be read only once. Create a new one in the function.
- **Mocking what you do not own, in detail.** Put a small function of your own around the library and replace that one
  *(team advice)*.

## Version

- `mock.property()`: Node.js 24.3. `mockReturnValue()` and similar short forms exist in Node.js 26.14, not in 24.24.
- `mock.module()`: the option is called `exports` from Node.js 24.15 on. The older `namedExports` and `defaultExport`
  are deprecated.

## Sources

- Node.js: [Mocking](https://nodejs.org/docs/latest-v24.x/api/test.html#mocking),
  [`MockTracker`](https://nodejs.org/docs/latest-v24.x/api/test.html#class-mocktracker),
  [`MockTimers`](https://nodejs.org/docs/latest-v24.x/api/test.html#class-mocktimers),
  [changelog of version 24](https://github.com/nodejs/node/blob/main/doc/changelogs/CHANGELOG_V24.md)
- Martin Fowler: [Mocks Aren't Stubs](https://martinfowler.com/articles/mocksArentStubs.html) (checking the result or
  the calls)
- Own tests with Node.js 24.3, 24.24 and 26.15 (2026-12-29)

## Related files

- [Mocking.js](Mocking.js): every case of this chapter
- [IntegrationTests.js](IntegrationTests.js): the real part instead of a mock
- [AsyncTesting.js](AsyncTesting.js): the clock together with promises
- [TestDesign.md](TestDesign.md): the names of the test doubles, behaviour instead of steps
- [DesignPatterns.md](../03-Functions-and-Patterns/DesignPatterns.md): injection with a default value
- [HigherOrderFunctions.md](../03-Functions-and-Patterns/HigherOrderFunctions.md): time as a parameter
- [HttpClient.js](../06-Node/HttpClient.js): the real `fetch` in Node.js
