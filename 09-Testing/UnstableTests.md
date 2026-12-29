# Unstable Tests

## What it is

An unstable test passes and fails with the same code. The usual word is *flaky*. The harm is larger than one red run:
after a few of them, nobody believes a red run any more, also when it is right.

## When to use it

Read this when a test was red, you started it again, and it was green. That is not the end of the search. It is the
first finding: the result depends on something that the test does not control.

## How it works

| Cause | Sign | Repair |
|---|---|---|
| fixed wait | red on a busy computer | wait for the event or the result, with a time limit as a safeguard |
| order | green in the file, red alone, or the other way round | each test prepares its own data |
| shared state | red after a new test was added somewhere else | no variables outside the test, restore mocks |
| port | `EADDRINUSE` | port 0 |
| folder or file name | `EEXIST`, or the data of another run | `mkdtemp()` |
| network, foreign server | red without a change, often for all at the same time | replace `fetch`, or use an own server |
| date | red at the end of a month or at midnight | pass the date in, or mock the clock |
| time zone, language | green here, red in the pipeline | name both in the code, or set them for the run |
| random values | red once in hundred runs | a fixed seed, and print it when the test fails |
| load | red only in the full run | find the hidden wait; a higher limit is only a delay |

**How to find it.** Change one thing at a time:

| Question | How |
|---|---|
| alone? | `node --test --test-name-pattern="name of the test" file.test.js` |
| all together? | `node --test`, then with `--test-concurrency=1` |
| many times? | a loop of 50 runs that stops at the first red one |
| in another order? | `--test-randomize`, and `--test-random-seed=…` to repeat it |
| under load? | start a second full run beside it |
| in another time zone? | set the variable `TZ` for the run |

When it fails alone, the cause is inside. When it fails only together, look for something shared.

**Our own cases:**

- **A fixed wait of 100 ms** in `06-Node/HttpServer.js`: the server had to notice that a client was gone. The file was
  right in 36 of 36 runs of its own, and failed in 2 of 7 full runs. Now it waits for the report of the server.
- **A request with `keepalive`** in `05-Browser-Platform/FetchAdvanced.js`: Firefox frees the space of a finished
  request a moment later. Now the example tries again until there is space.
- **A folder name from `Date.now()`:** two of our test scripts started in the same millisecond, `EEXIST`.
- **A foreign server:** a check of our links was red because one page did not answer in time.
- **Examples that disturb each other:** three files of folder 08 measure the page, and cannot run together in one.

## Trade-offs

**Repeating until green hides the cause.** An error in 1 of 5 runs is red in only 8 of 1,000 runs if three tries are
allowed. Your users get no second try.

A repeat is acceptable *(team advice)* when the cause is outside of your code and known, for example a foreign test
system, or for a few days when the test blocks everyone. Then write down, next to the test:

- which test, and since when,
- the ticket, and who looks after it,
- the end date. After it, the test is repaired or deleted.

**What Node.js offers:**

- `--test-rerun-failures=state.json` (Node.js 24.7): the next run starts only tests that have not passed yet. In our
  test the second run was green, and its report did not say that the test had failed before. Only the file knows it,
  so keep the file.
- `--test-randomize` and `--test-random-seed` (Node.js 24.16, marked as early development): another order, for files
  and for tests inside a file. The seed is in the report.
- There is no option that repeats a single failed test inside the same run.

## Common mistakes

- **A longer wait as a repair.** 100 ms become 500 ms: the test is slower and still fails, only less often.
- **Skipping without a date.** The test never comes back.
- **Blaming the test.** Sometimes the code itself has the race, and the test is the only one who noticed it.
- **A time limit that is close to the normal duration.** It is a safeguard, so make it generous.

## Version

`--test-rerun-failures` and the random order are newer than Node.js 24.0, see above. The examples need neither of them.

## Sources

- Node.js: [Rerunning failed tests](https://nodejs.org/docs/latest-v24.x/api/test.html#rerunning-failed-tests),
  [Randomizing tests execution
  order](https://nodejs.org/docs/latest-v24.x/api/test.html#randomizing-tests-execution-order), [command
  line](https://nodejs.org/docs/latest-v24.x/api/cli.html)
- Martin Fowler: [Eradicating Non-Determinism in Tests](https://martinfowler.com/articles/nonDeterminism.html)
  (isolation, waiting, remote services, time)
- Own tests with Node.js 24.8, 24.24 and 26.15 (2026-12-29)

## Related files

- [UnstableTests.js](UnstableTests.js): each cause in a form that always gives the same result
- [AsyncTesting.js](AsyncTesting.js): waiting for an event, order without sleeping
- [Mocking.md](Mocking.md): clock, `fetch` and restoring
- [NodeTest.md](NodeTest.md): files as processes, time limits
- [HttpServer.md](../06-Node/HttpServer.md): the example that waited for 100 ms
