# 09 — Testing

What to test, and how with the tools that belong to Node.js.

The rows are the reading order. Begin with the first three. Then take what your code needs: `Mocking.js` and
`AsyncTesting.js` for parts and time, `UnstableTests.js` when a test is red only sometimes, `IntegrationTests.js` for
server, files and database. The next three are for a project that has tests already, `LegacyTests.js` for one that has none.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [TestDesign.md](TestDesign.md) | what is worth a test, behaviour instead of steps, names, one reason to fail, values at the limits, kinds of tests and their price, stub, spy, fake and mock, deleting a test | — | — | — |
| [NodeTest.js](NodeTest.js) | `test`, `describe`, hooks and their order, subtests, `skip`, `todo`, `only`, name filter, files as processes, time limits, exit codes, `run()`, a known bug | Node.js | `await test()`, Node.js 24.3 | [NodeTest.md](NodeTest.md) |
| [Assertions.js](Assertions.js) | strict against loose, `equal`, `deepEqual`, `partialDeepStrictEqual`, prototypes, `NaN` and `-0`, `throws` and `rejects` with a check, `match`, own messages, snapshots | Node.js | — | — |
| [Mocking.js](Mocking.js) | injecting first, `mock.fn`, `mock.method`, who restores what, the clock and `Date`, `fetch`, `mock.property`, `mock.module`, the same checks for fake and real part | Node.js | `mock.property()`, Node.js 24.3 | [Mocking.md](Mocking.md) |
| [AsyncTesting.js](AsyncTesting.js) | forgotten `await`, `t.plan`, events with a time limit, `t.waitFor`, `t.signal`, cancellation, the clock with promises, order without sleeping, open servers, `--test-force-exit` | Node.js | `await test()`, Node.js 24.3 | — |
| [UnstableTests.js](UnstableTests.js) | order, random values, dates, time zone, language, fixed waits, folder names, ports, repeating until green | Node.js | — | [UnstableTests.md](UnstableTests.md) |
| [IntegrationTests.js](IntegrationTests.js) | own server on port 0, wrong answers on purpose, no foreign network, a folder for each test, test data, SQLite in memory, rollback after each test, a program in a second process | Node.js | `await test()`, Node.js 24.3; `node:sqlite` release candidate | — |
| [Coverage.js](Coverage.js) | lines, branches and functions, files that no test imports, thresholds, comments that hide code, 100 % without a check, testing the tests by hand | Node.js | coverage is experimental | [Coverage.md](Coverage.md) |
| [PropertyTesting.js](PropertyTesting.js) | rules instead of single values, a generator with seed and borders, a smaller failing input, comparing with a simple version, traps | Node.js | — | — |
| [BrowserTesting.md](BrowserTesting.md) | what needs a real browser, a simulated DOM measured, a click from a script against a real one, finding elements as a user does, waiting for a state, more than one browser, end-to-end tests | — | — | — |
| [LegacyTests.js](LegacyTests.js) | old code without tests: writing down what it does today, control over clock, network and globals, testing the tests, cutting, repairing one old error | Node.js | — | [LegacyTests.md](LegacyTests.md) |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `—` marks a topic with only a chapter.
- **Version:** the feature or Node.js version to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

A test that must fail is a text that a helper `runTests()` writes into a temporary folder and starts there with
`node --test`. The result has one part for each test and the exit code: `ok: adds, not ok: rounds, exit code 1`. In the
text, `test`, `describe`, the hooks and `assert` are already imported.

Back to the [overview](../README.md#topics-covered).
