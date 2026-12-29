# Legacy Tests

## What it is

Old code without tests has to be changed, and nobody knows exactly what it does. A **characterization test** writes down
what the code does today, also where that is wrong. It does not say "this is right". It says "this has changed".

## When to use it

- Before a change in code that has no tests, and that people depend on.
- Before you move a function, split it, or replace a library under it.
- Not for new code: there you know what is right, so test that. See [TestDesign.md](TestDesign.md).

## How it works

| Step | What you do | Green means |
|---|---|---|
| 1. list | inputs from the code: each side of every condition, empty, the error paths, real cases without personal data | |
| 2. control | clock, random numbers, network and globals from outside, the code stays as it is | the same lines in each run |
| 3. write down | run it once and keep the result as a table or a snapshot | nothing has changed |
| 4. test the tests | change the code on purpose, one place at a time | every change is noticed |
| 5. cut | move one part, run, commit; then the next one | the behaviour is the same |
| 6. repair | one old error, in a commit of its own | only the expected lines are different |

**A place to cut.** Michael Feathers calls it a *seam*: a place where you can change what the program does without
editing the code there. In JavaScript there are three usual ones:

- **A parameter with a default value.** `{ getNow = () => new Date() } = {}`: every old call still works, and a test
  passes its own clock. The best one for most cases *(team advice)*.
- **A function taken out.** The calculation moves into a function that gets values and returns a value. It needs no mock
  at all.
- **A module replaced.** If the code imports something and you cannot touch it, replace the module in the test
  (`mock.module`, see [Mocking.md](Mocking.md)). It is a help for the start, not a goal.

The first test often needs a crowbar: a mocked `Date`, `Math.random` and `fetch`. That is fine. After the cut, most
tests no longer need it.

**Old errors.** Keep them in steps 1 to 5, and mark them in the name of the case: `WRONG: rate service is down`.
Without the mark, the next reader takes the line for a rule. Somebody may even depend on the error, for example an
export that expects it. So ask first, then repair, one error for each commit *(team advice)*.

| Old error | Decision *(team advice)* |
|---|---|
| wrong money, lost data, a security hole | do not wait for the restructuring: repair it now, in a commit of its own |
| strange, but visible to users for years | keep, mark, ask |
| in code that nobody calls any more | delete the code, after a look at the calls |

The example does not follow its first row: the invoice with a wrong amount stays until step 6, only to show how one
repair changes two lines. In a real project it would come first.

## Trade-offs

- **A large snapshot is quick, and nobody reads it.** Ten lines with names find a mistake faster than 500 lines of JSON.
- **These tests are a scaffold.** They fix details that do not matter. When the parts have tests of their own, delete
  the lines that only repeat them.
- **Changing or rewriting?** Rewrite when the function is small and its rules are known, or when its platform goes away.
  Otherwise change in small steps: old code contains answers to questions that nobody remembers *(team advice)*. For a
  rewrite the list is useful as well: old and new version must give the same lines.

## Common mistakes

- **Repairing while cutting.** If a line changes, you do not know which of the two it was.
- **Only the good way in the list.** In [LegacyTests.js](LegacyTests.js), three of the four old errors are in cases that
  are easy to forget: the empty order, the service that is down, and the answer 500.
- **The expected value calculated by hand.** In step 3 you want what the code does, not what it should do.
- **Real customer data as input.** Invent it. The shape matters, not the person.
- **`{ getRandom = Math.random }` read only once.** A default value in the parameter list is read at each call, so a
  mock is seen. A constant at the top of the file keeps the original.
- **Too large a step.** If the list is red and you do not see why in a minute, go back to the last green commit.

## Version

- Nothing special: the example runs with Node.js 24.0 and later.

## Sources

- Michael Feathers: [Characterization Testing](https://michaelfeathers.silvrback.com/characterization-testing)
- Martin Fowler: [Legacy Seam](https://martinfowler.com/bliki/LegacySeam.html),
  [Definition of Refactoring](https://martinfowler.com/bliki/DefinitionOfRefactoring.html) (the behaviour that you can
  see stays the same)
- Danilo Sato: [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html) (when others call the function)
- Node.js: [mocking](https://nodejs.org/docs/latest-v24.x/api/test.html#mocking)

## Related files

- [LegacyTests.js](LegacyTests.js): one function before and after, with the same list
- [Migration.md](../11-TypeScript-Interop/Migration.md): the same small steps on the way to TypeScript
- [Coverage.md](Coverage.md): changing the code on purpose
- [Assertions.js](Assertions.js): snapshots
- [DesignPatterns.md](../03-Functions-and-Patterns/DesignPatterns.md): giving a part from outside
- [FunctionDesign.md](../03-Functions-and-Patterns/FunctionDesign.md): calculation inside, side effects at the edge
