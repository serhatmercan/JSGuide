# The Test Runner of Node.js

> ⚠️ **VERSION-DEPENDENT: Node.js 24.3.** From this version `test()`, `t.test()` and `describe()` give a promise again.
> In 24.0 to 24.2, `await` does not wait for the test *(tested)*.

## What it is

`node:test` defines tests, `node --test` finds the files, runs them and sets the exit code. Both belong to Node.js, so
there is nothing to install and nothing to configure.

## When to use it

It is enough when the code runs in Node.js: a library, a server, a script, or rules without a page.

A team takes another tool when *(team advice)*

- the tests must run in a real page,
- the code only runs after a build step, for example with JSX,
- the project already has a tool that works. Two runners cost more than either of them saves.

## How it works

**Files are processes.** `node --test` looks for names such as `cart.test.js`, `cart-test.js` or everything in a folder
`test`, and starts each file as a process of its own, several at the same time. What follows from that:

- Variables and `globalThis` are not shared between files. Inside a file they are.
- A port, a folder or a database *is* shared. Use port 0 and a new folder for each file.
- Tests inside a file run one after the other, unless you set `concurrency`.
- With `--test-isolation=none` all files share one process. That saves the start of the processes, and a file can
  disturb the next one.

**The result** is in the report and in the exit code. `await test()` gives `undefined`, also after a failure. To work
with results, use `run()`: it gives an event for each test, but it does not set the exit code after a failure.

| Case | Report | Exit code |
|---|---|---:|
| a test fails | `not ok` | 1 |
| `skip` | `ok`, with the reason | 0 |
| `todo`, and the test fails | `not ok`, with the reason | 0 |
| `t.skip()`, and the lines behind it fail | `not ok`, with the reason | 0 |
| `expectFailure`, and the test fails | `ok` | 0 |
| `expectFailure`, and the test passes | `not ok` | 1 |
| a filter that fits no test | the file is `ok` | 0 |
| a pattern or the default search finds no file | no test at all | 0 |
| the plain name of a missing file | `Could not find …` | 1 |
| `process.exit(0)` in the tested code | the file is `ok`, its tests are missing | 0 |

**Hooks** run around the suite (`before`, `after`) or around each test (`beforeEach`, `afterEach`). When one fails
*(own tests)*:

| Hook | What happens |
|---|---|
| `before` | no test of the suite runs, all are red; `after` still runs |
| `beforeEach` | the test does not run and is red; `afterEach` still runs |
| `afterEach` | the test ran, and is red |
| `after` | the tests stay green, the suite is red |

In the last case the exit code was 0 in 24.0 to 24.12 *(own tests)*; the changelog names the repair in 24.15.0.
`after` and `afterEach` must also work when the preparation stopped halfway.

**Subtests.** `t.test()` starts a test inside a test. With `await` the next line waits, without it the next line runs
earlier. The parent waits for its subtests in both cases *(tested, and in the changelog of 24.3.0)*, although the
documentation still says that open ones are cancelled. Write `await`, then it does not matter.

**While you work.** `--test-only` runs only tests with `only`, `--test-name-pattern` only those with a fitting name. The
flag is necessary: without it `only` has no effect. `node --test --watch` runs a file again when the file or one of its
imports changes; in our test a change of `price.js` started only the test file that imports it.

## Trade-offs

- **Nothing to install, but less comfort.** Module mocks need a flag, and coverage is marked as experimental.
- **A process for each file** costs its start and gives real separation.
- **`describe` or subtests.** Suites are read before they run, so a filter sees them all. Subtests can be created from
  data while the test runs. One form for each project is enough *(team advice)*.

## Common mistakes

- **No time limit.** The default is none. A promise that never settles kept `node --test` waiting until we stopped it.
  Set `--test-timeout` in the pipeline.
- **A wrong folder or file name in the pipeline.** A pattern that fits nothing is green, also with a limit for coverage.
  Count the tests: the last examples about files in [NodeTest.js](NodeTest.js) use a small reporter that sets the exit
  code when there are fewer tests than expected.
- **The name of a folder.** `node --test unit/` is red in Node.js 24.24 and runs the tests of the folder in 26.15 *(own
  test)*. The pattern `node --test "unit/**/*.test.js"` works in both.
- **A time limit against a loop.** The limit is a timer in the same thread, and a loop blocks it. A slow loop passes.
  A loop that never ends keeps the whole run waiting: with `timeout`, `--test-timeout`, `--test-force-exit` and
  `--test-isolation=none` *(own tests)*. The parent process does not stop the file. Only a limit from outside does,
  such as the one of the pipeline. On Windows, the looping file ended together with the stopped parent; not tested
  elsewhere.
- **`t.skip()` without `return`.** The rest of the test runs, and its failure does not count.
- **`only` forgotten in a commit.** With `--test-only` in the pipeline, all the others are silently left out.
- **A typing error in the filter.** The run is green, and no test has run. Look at the number of tests.
- **`todo` as a waste basket.** It stays green for years. Give it a reason and a ticket.

## Version

- `node:test` is stable in Node.js 24 and 26; watch mode of the runner is experimental in the documentation of 24 and
  stable in that of 26.
- `expectFailure`: Node.js 24.14. Tags (24.19) and a random order of tests (24.16) are marked as early development.

## Sources

- Node.js: [Test runner](https://nodejs.org/docs/latest-v24.x/api/test.html),
  [`--test` and its options](https://nodejs.org/docs/latest-v24.x/api/cli.html#--test),
  [Test runner in version 26](https://nodejs.org/docs/latest-v26.x/api/test.html),
  [changelog of version 24](https://github.com/nodejs/node/blob/main/doc/changelogs/CHANGELOG_V24.md)
- Own tests with Node.js 24.0 to 24.12, 24.24 and 26.15 (2026-12-29)

## Related files

- [NodeTest.js](NodeTest.js): every case of the first table
- [Assertions.js](Assertions.js): comparing values and errors, snapshots
- [TestDesign.md](TestDesign.md): what is worth a test
- [ESModules.md](../10-Modules-and-Tooling/ESModules.md): one instance of a module for each process
- [Process.md](../06-Node/Process.md): exit codes
- [CodeQuality.md](../10-Modules-and-Tooling/CodeQuality.md): the order in the pipeline
- [Mocking.md](Mocking.md): replacing functions, the clock and `fetch`
- [AsyncTesting.js](AsyncTesting.js): events, cancellation, open servers
- [Coverage.md](Coverage.md): what the tests reach, and what the number does not say
