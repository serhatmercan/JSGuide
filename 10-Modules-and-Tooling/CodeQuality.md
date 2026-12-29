# Code Quality

## What it is

Three tools read the code without running it. A **linter** finds places that are probably wrong. A **formatter**
writes the same code in one fixed layout. A **type check** compares what a function gets with what it expects. All
results below come from own small inputs with **ESLint 10.17.0** (`@eslint/js` 10.0.1) and **Prettier 3.10.3** on
2026-12-29. This repository has no linter, because it is a collection of snippets that keeps old patterns on purpose,
and not a project.

## When to use it

- As soon as more than one person changes the code, or when you will still change it in a year.
- Formatter first: it costs one decision and ends every discussion about layout *(team advice)*.
- Type check when objects travel through many files, and before a big rebuild *(team advice)*.

## How it works

| Example | Linter | Formatter |
|---|---|---|
| a variable that nobody uses, `==`, a missing `break` | finds it | leaves it as it is |
| `const a={b:1,'c':2}` | no rule of the recommended set | `const a = { b: 1, c: 2 };` |
| `if (a) b(); c();` | no rule of the recommended set | writes `c();` on a line of its own, so you see it |
| `const add = (a, b) => a - b` | silent | silent |
| `save()` without `await`, `o.b.c` of a missing `b`, `[10, 9].sort()` | silent | silent |

The last two rows need tests, a type check, or a person who reads the code.

**A small set of rules.** `js.configs.recommended` has 64 rules, all as an error and none about layout. The first five
below belong to it, the others you switch on yourself:

| Rule | Finds | Why |
|---|---|---|
| `no-unused-vars` | import, variable, `catch (oError)` never used | often a forgotten step or a typing error |
| `no-undef` | `iTotl` | otherwise a `ReferenceError` in the one branch that nobody tested |
| `no-fallthrough` | `case` without `break`; a comment `// falls through` allows it | the next case runs, too |
| `no-unsafe-finally` | `return` in `finally` | it swallows the error, see [ErrorHandling.md](../01-Language-Core/ErrorHandling.md) |
| `no-async-promise-executor` | `new Promise(async …)` | an error inside is lost |
| `eqeqeq` | `==` | hidden conversion; `{ null: "ignore" }` allows `x == null` |
| `no-promise-executor-return` | `new Promise((r) => setTimeout(r, 10))` | the value is lost, and you may have expected it; braces solve it |
| `array-callback-return` | `map()` without `return` | gives a list of `undefined` |

**A rule with false alarms:** `require-atomic-updates` found the real mistake `iTotal += await load()`, where another
call can change `iTotal` during the wait. It also reported this correct function, so it is not in the recommended set.
Use it for a search, not as an error *(team advice)*:

```js
async function loadUser(oRequest) {
    const oUser = await fetch(oRequest.URL);
    oRequest.User = oUser;  // reported, although nobody else writes it
}
```

**The settings** are a list in `eslint.config.js`. Every entry that fits the file counts, and a later one wins:

```js
import js from "@eslint/js";

export default [
    { ignores: ["dist/"] },
    {
        files: ["src/**/*.js"],
        languageOptions: { globals: { console: "readonly", fetch: "readonly" } },
        rules: {
            ...js.configs.recommended.rules,
            eqeqeq: ["error", "always", { null: "ignore" }],
            "prefer-const": "warn"
        }
    }
];
```

Without `globals`, `no-undef` reports `console`. Errors give the exit code 1, warnings give 0. `--max-warnings 0` makes
warnings count, too. Nobody reads 300 warnings, so a rule is an error or off, and a warning only for a short time
*(team advice)*.

**One exception, with a reason:** the text after `--` is for the reader. If the comment is no longer needed, ESLint
reports it by itself, as a warning:

```js
// eslint-disable-next-line eqeqeq -- the old server sends "1" or 1
if (oOrder.Status == "1") close(oOrder);
```

**Type check without a build:** `// @ts-check` in a file or `checkJs` for all lets TypeScript check JavaScript with
JSDoc comments. See [JsDocTypes.md](../11-TypeScript-Interop/JsDocTypes.md).

## Trade-offs

- **Every rule costs time** when it is wrong. Take one because of a mistake that really happened, not because it exists.
- **Formatter and linter:** ESLint has marked its 66 rules for layout as deprecated, and the recommended set has none of
  them. With an older or foreign set of rules, switch off what Prettier decides. Prettier names `eslint-config-prettier`
  for that *(documentation, not tested)*.
- **Automatic repair:** `--fix` changed `let` to `const` and removed the comment that was not needed. It left
  `iSum == 1` alone: ESLint repairs `==` only where the result cannot change.

**An old project,** step by step:

1. Format everything once, in a commit of its own that changes nothing else *(team advice)*. Write its hash into
   `.git-blame-ignore-revs`, so that `git blame` skips it. Git 2.43 read the file only after
   `git config blame.ignoreRevsFile .git-blame-ignore-revs` (own test). The documentation of Git 2.98 calls it a
   default, that of 2.56 does not yet.
2. Switch on the recommended rules. `eslint --suppress-all` writes the present errors into `eslint-suppressions.json`.
   After that the exit code was 0, and a new `==` in another file was an error.
3. In a file from that list one mistake more shows **all** of its errors. One mistake less ends with exit code 2, until
   `--prune-suppressions` cleans the list. But a second `--suppress-all` simply adds the new errors, and the exit code
   is 0 again. So the list gets shorter only as long as nobody does that: look at its changes in every review.
4. Add one rule at a time, and repair what it finds in its own commit *(team advice)*.

**The order** *(team advice)*: the editor formats when you save and shows the linter while you write. In the pipeline
the fast steps come first: format check (`prettier --check`), linter, type check, tests, build. The first error stops
the rest.

## Common mistakes

- **A hook before the commit as the only check.** Everybody can skip it with `git commit --no-verify`, and it is
  missing after a fresh clone until somebody installs it. It is a help, the pipeline decides. Check only the changed
  files there.
- **A rule switched off for the whole file** because of one line. Take `disable-next-line`, with a reason.
- **Clean code taken for right code.** The linter was silent about `a - b` in `add()`.
- **Format changes and logic in one commit.** Nobody finds the one line that matters.
- **A new version of the tool without a look.** New recommended rules can stop the pipeline. Fix the version, see
  [Dependencies.md](Dependencies.md).

## Version

- The results belong to ESLint 10.17.0 and Prettier 3.10.3. The set of recommended rules changes with a main version.

## Sources

- ESLint: [configuration files](https://eslint.org/docs/latest/use/configure/configuration-files),
  [rules](https://eslint.org/docs/latest/use/configure/rules),
  [suppressions](https://eslint.org/docs/latest/use/suppressions),
  [require-atomic-updates](https://eslint.org/docs/latest/rules/require-atomic-updates)
- Prettier: [linters](https://prettier.io/docs/integrating-with-linters), [hooks](https://prettier.io/docs/precommit)
- Git: [git blame](https://git-scm.com/docs/git-blame) (`--ignore-revs-file`, `blame.ignoreRevsFile`)
- TypeScript: [checking JavaScript](https://www.typescriptlang.org/docs/handbook/type-checking-javascript-files.html)

## Related files

- [Dependencies.md](Dependencies.md): exact versions of the tools
- [Bundling.md](Bundling.md): the last step of the pipeline
- [NodeTest.md](../09-Testing/NodeTest.md): tests and their exit code
- [Coverage.md](../09-Testing/Coverage.md): what the tests reach
- [JsDocTypes.md](../11-TypeScript-Interop/JsDocTypes.md): types in comments, checked without a build
- [Migration.md](../11-TypeScript-Interop/Migration.md): from JavaScript to TypeScript in small steps
