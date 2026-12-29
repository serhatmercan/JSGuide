# Test Design

## What it is

A test is a second user of your code. It calls a function as a caller would and compares what comes back with what the
rule says. This chapter is about the decisions before the first line: what gets a test, what its name says, and when a
test costs more than it gives. How a test runs is in [NodeTest.md](NodeTest.md).

## When to use it

*(team advice)*

| Worth a test | Rather not |
|---|---|
| a rule with a condition: price, access, date, state | a line that only passes a value on |
| an error that already happened once | what the language or a library promises |
| code that many others call | a layout that changes every week |
| the way of an input from outside: empty, too long, wrong type | a private function that a public one already uses |

Ask: *if this breaks, who notices it, and when?* If the answer is "a customer, next month", write the test.

## How it works

**Behaviour, not steps.** A test should fail when the result for the caller changes, and stay green when only the inside
is rebuilt. The first test below knows how the cart keeps its items:

```js
test("add() stores the item", () => {
    const oCart = new Cart();
    oCart.add("Pen", 2);
    assert.deepEqual(oCart.aItems, [{ Name: "Pen", Price: 2 }]);
});
```

We changed the array to a `Map`. The cart still gave the right sum, and this test was red *(tested)*. The better one
asks what a caller asks, and it was green before and after:

```js
test("the sum contains every item", () => {
    const oCart = new Cart();     // arrange
    oCart.add("Pen", 2);
    oCart.add("Ink", 5);
    const iSum = oCart.getSum();  // act
    assert.equal(iSum, 7);        // assert
});
```

**Arrange, act, assert.** Three parts in this order, and only one *act*. A second *act* is a second test *(team
advice)*.

**The name says the rule.** "gives a discount from 100 on" tells what is broken when the line is red. "getPrice works"
or "test 3" sends the reader into the code.

**One reason to fail.** One rule for each test. Several assertions are fine if they describe the same result. After the
first failed one, the others do not run.

**Values at the limits.** Errors sit where a rule changes. For "10 % discount from 100 on, amounts below 0 are refused":

| Value | Why |
|---|---|
| `99.99` and `100` | the last value without and the first one with the discount |
| `0` and `-0.01` | the last valid and the first invalid value |
| `null`, `undefined`, `"100"` | missing, or from a form |
| no item, one item, many items | for a list: empty, one, many |

**Kinds of tests and their price.** The borders between the names differ from team to team, so agree on them.

| Kind | What runs | Price |
|---|---|---|
| unit | one function or class, without a network and files | fast, says exactly where; does not see wrong wiring |
| integration | several parts with a real file, database or server | slower, needs setup; finds wrong wiring |
| end-to-end | the whole program as a user sees it | slowest, fails for many reasons; closest to reality |

The test pyramid recommends many fast tests and few through the user interface, because those are slow and break easily.
Its author adds the exception: if the high tests are fast, reliable and cheap to change, you need fewer low ones.

**Test doubles** stand in for a real part. How to build them is in [Mocking.md](Mocking.md).

- **Stub:** gives a fixed answer, for example always the same rate.
- **Spy:** also writes down how it was called, and the test looks at that afterwards.
- **Fake:** really works, but in a simple way, for example a store in a `Map`.
- **Mock:** knows beforehand which calls it expects, and is itself the check.

Many tools call all four a mock.

## Trade-offs

- **Close to the code or close to the user.** A small test finds the place, a large one finds out if the program works.
- **A double makes a test fast and less true.** It answers as you believe that the real part answers. Keep at least one
  test with the real part *(team advice)*.
- **Repeating is allowed.** A test that can be read alone is better than one with three helpers *(team advice)*.

**When to delete a test** *(team advice)*: the rule no longer exists; another test fails in the same cases; it was red
after every rebuild and never because of an error. Not a reason: it is red and nobody knows why.

## Common mistakes

*(team advice)*

- **The test repeats the formula.** `assert.equal(getPrice(100), 100 * 0.9)` has the same error as the code. Write `90`.
- **A test that was never red.** Break the code once on purpose. If the test stays green, it checks nothing.
- **Conditions and loops in a test.** They need a test, too.
- **Tests that need each other.** The second one uses what the first one left behind, and fails when it runs alone.
- **Today as an input.** `new Date()` in the code makes a test that fails next month. Pass the date in.
- **A private function made public for the test.** Test it through the public one, or give it a file of its own.

## Version

Nothing here depends on a version.

## Sources

- Martin Fowler: [Test Double](https://martinfowler.com/bliki/TestDouble.html) (the names, after Gerard Meszaros),
  [Mocks Aren't Stubs](https://martinfowler.com/articles/mocksArentStubs.html),
  [Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html)
- Kent Beck: [Test Desiderata](https://testdesiderata.com/) (sensitive to behaviour, not to structure)
- Andrew Trenk, Google:
  [Test Behavior, Not Implementation](https://testing.googleblog.com/2013/08/testing-on-toilet-test-behavior-not.html)
- web.dev: [what to test](https://web.dev/articles/ta-what-to-test),
  [strategies](https://web.dev/articles/ta-strategies)

## Related files

- [FunctionDesign.md](../03-Functions-and-Patterns/FunctionDesign.md): side effects at the edge make a function testable
- [DesignPatterns.md](../03-Functions-and-Patterns/DesignPatterns.md): giving a part from outside
- [Complexity.md](../08-Performance-and-Memory/Complexity.md): why a test with ten rows says nothing about growth
- [NodeTest.md](NodeTest.md): how tests run, and what makes a run green by mistake
- [Mocking.md](Mocking.md): replacing a part, and when not to
- [IntegrationTests.js](IntegrationTests.js): several parts with a real server, folder and database
- [PropertyTesting.js](PropertyTesting.js): a rule for many inputs
- [Coverage.md](Coverage.md): breaking the code on purpose to test the tests
- [BrowserTesting.md](BrowserTesting.md): what needs a real browser
- [LegacyTests.md](LegacyTests.md): old code that has no tests
- [UnstableTests.md](UnstableTests.md): a test that passes only sometimes
