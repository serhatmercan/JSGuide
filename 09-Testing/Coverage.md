# Coverage

> ⚠️ **VERSION-DEPENDENT: coverage of `node:test`.** The flag `--experimental-test-coverage` and all its options are
> marked as experimental (stability 1) in Node.js 24 and 26.

## What it is

Coverage says which parts of the code ran while the tests ran. It does not say that a test looked at the result. So it
answers one question well: *what has no test ever touched?*

## When to use it

- **Before you change old code:** is there a test for this part?
- **In a review:** did the new lines run at all?
- **After writing tests:** the list of open lines shows the forgotten cases, mostly errors and empty input.

Not for *(team advice)*: a goal for a person or a team, a comparison between teams or projects, or the statement "the
tests are good".

## How it works

`node --test --experimental-test-coverage` adds a table to the report. V8 counts which blocks of the code have run, and
the runner turns that into three numbers for each file:

| Number | Counts | Is 100 % although |
|---|---|---|
| lines | lines that ran | a condition in one line went only one way: `bPaid ? "paid" : "open"` |
| branches | the ways that a condition can take | a function was never called |
| functions | functions that were called | a part inside the function never ran |

Look at all three, and at the list of open lines beside them.

**What is not in the table.** Only files that were loaded are in it. A file that no test imports is missing, without a
warning, and does not lower the number for all files. `--test-coverage-include` does not change that, because it only
filters. From Node.js 24.23 on, `--test-coverage-include-all` adds such files with 0 % of the lines. In our test they
still had 100 % of branches and functions, so look at the lines *(own test with 24.24 and 26.15)*. Before that
version: write one test that imports every file.

**Thresholds.** `--test-coverage-lines=80` gives exit code 1 below 80 %, and the same exists for `branches` and
`functions`. They count for all files together, not for each one.

**Leaving code out.** `/* node:coverage ignore next 3 */` hides three lines, `/* node:coverage disable */` hides
everything until `enable`. It fits code that cannot run in a test, for example for another operating system. Write the
reason next to it.

**Testing the tests.** Change the code on purpose and run the tests. If they stay green, nobody checks this part. Change
one thing at a time:

1. a border: `>=` to `>`,
2. a sign: `+` to `-`, `true` to `false`,
3. remove a line, first of all a check.

[Coverage.js](Coverage.js) does this with four changes. Tests without assertions notice none of them, with 100 %
coverage. Tests with values from the middle notice two. With the borders, all four are noticed. For a large project
there are tools that change the code automatically (*mutation testing*), for example
[StrykerJS](https://stryker-mutator.io/docs/) *(third-party, not tested here)*.

## Trade-offs

- **A high number is cheap, good tests are not.** The last percent often cost tests that check nothing.
- **A threshold stops a fall, but it also becomes the goal.** Use it as a lower limit a little below the present value
  *(team advice)*.
- **Testing the tests by hand** takes minutes for each function. Do it for prices, rights and dates, not for everything
  *(team advice)*.

## Common mistakes

- **A threshold without the coverage flag.** It is ignored, and the exit code is 0.
- **A pattern that fits no loaded file.** The table is empty, and the line for all files says 100 %.
- **`disable` without `enable`.** The rest of the file is left out, also the code that is added later.
- **`--test-coverage-exclude` for one file.** It replaces the default, so the test files are counted too and raise the
  number.
- **Looking only at the total.** One large file with 100 % hides a small one with 20 %.

## Version

- `--test-coverage-include-all`: Node.js 24.23. The other options of this chapter work in Node.js 24.0.

## Sources

- Node.js: [Collecting code coverage](https://nodejs.org/docs/latest-v24.x/api/test.html#collecting-code-coverage),
  [command line](https://nodejs.org/docs/latest-v24.x/api/cli.html#--experimental-test-coverage)
- V8: [JavaScript code coverage](https://v8.dev/blog/javascript-code-coverage) (functions and blocks)
- Martin Fowler: [Test Coverage](https://martinfowler.com/bliki/TestCoverage.html) (finds untested code, is no grade)
- StrykerJS: [What is mutation testing?](https://stryker-mutator.io/docs/)

## Related files

- [Coverage.js](Coverage.js): every trap of this chapter, and the test of the tests
- [LegacyTests.md](LegacyTests.md): the same changes on purpose, in old code
- [TestDesign.md](TestDesign.md): values at the limits
- [NodeTest.md](NodeTest.md): exit codes
- [CodeQuality.md](../10-Modules-and-Tooling/CodeQuality.md): the order in the pipeline
