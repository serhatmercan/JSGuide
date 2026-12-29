# Migration to TypeScript

## What it is

Moving a JavaScript project to TypeScript while it stays in use. The program must do the same after each step. So each
step is small, can be undone, and changes only one thing: the check, a name, or the types.

## When to use it

- The code lives for years, several people change it, and mistakes with wrong fields or missing values happen.
- **JSDoc is enough** when the project has no build and shall not get one, or the code runs directly in the browser: a
  `.ts` file does not. You get nearly the same check, see [JsDocTypes.md](JsDocTypes.md).
- **Do not migrate** code that nobody changes any more, code that is replaced soon, or code without any test. Write
  tests first.

## How it works

| Step | What changes | Done when |
|---:|---|---|
| 1 | tests for the most important functions, see [LegacyTests.md](../09-Testing/LegacyTests.md) | they are green and run in the pipeline |
| 2 | `tsconfig.json` with `allowJs` and `noEmit` | `tsc` runs in the pipeline with 0 errors |
| 3 | `// @ts-check` in one file, then in the next, with JSDoc types | every important file has it |
| 4 | `checkJs: true`, `// @ts-nocheck` in the rest | a new file is checked by default |
| 5 | one file from `.js` to `.ts`, beginning with files that import nothing | no `.js` is left, or you decide to stop |
| 6 | the options of `strict`, one after the other | `"strict": false` is gone |

You can stop after each step and keep what you have.

**Beginning with 0 errors.** With `allowJs` alone, three small files with real mistakes gave 0 errors. `checkJs`
without strict options gave 0 as well, with strict 5 *(own test)*. A green check in step 2 therefore says nothing
about the code yet.

**Two commits for each file.** Git recognises a renamed file by its similar content. In our test a commit that only
renamed kept the history (`git log --follow`). Renaming and rewriting in one commit became "one file deleted, one file
new".

1. **Rename only:** `git mv price.js price.ts`, `// @ts-nocheck` in the first line, and the new ending in the imports
   of the other files.
2. **Types only:** remove `// @ts-nocheck`, move the types from the comments into the code, and change no behaviour.

Why `// @ts-nocheck`? In a `.ts` file TypeScript ignores types in JSDoc comments. A file without errors had four after
the renaming (TS7006).

**Imports.** `tsc` accepts `./price.js` for the file `price.ts`, Node.js does not (`ERR_MODULE_NOT_FOUND`). Without a
build write `./price.ts` and set `allowImportingTsExtensions`, see [TypeStripping.md](TypeStripping.md). With a build
by `tsc` keep `./price.js`, or let `rewriteRelativeImportExtensions` change it.

**Strict, option by option.** Since TypeScript 6.0 `strict` is on. Write `"strict": false` at first, and then add the
options from few errors to many. The order comes from the 16 lines of old code in [Narrowing.md](Narrowing.md):

| Order | Option | New errors | Why here |
|---:|---|---:|---|
| 1 | `useUnknownInCatchVariables`, `strictBindCallApply`, `strictFunctionTypes`, `noImplicitThis` | 1 each | few places, each repaired alone |
| 2 | `noImplicitAny` | 2 | only with types can the next one find much |
| 3 | `strictNullChecks` | 3 | the most real mistakes, and the most work |
| 4 | `strictPropertyInitialization` | 1 | works only together with `strictNullChecks` |

Your numbers will be different. Count first: `tsc --noEmit --strictNullChecks` changes no file.

**Errors that stay for now** get `// @ts-expect-error TS18048 (order can be missing)`. Count them in the pipeline, and
refuse a higher number than in the last commit:

```text
git grep "@ts-expect-error" -- "*.js" "*.ts" | wc -l
```

`git grep -c` alone does not fit: it counts for each file, and without a match it ends with exit code 1.

When an error is repaired, its comment becomes an error (TS2578). So the number falls by itself. `// @ts-ignore` does
not do that.

**`any` at the edges.** A module without types may be `any` for a while, in one place, with a reason. It spreads:
every field of an `any` value is `any` again. Better is `unknown` with a check, see
[RuntimeValidation.md](RuntimeValidation.md).

## Trade-offs

- **File by file or all at once:** all at once stops the other work and gives a change that nobody can review. File by
  file means two kinds of files for months *(team advice)*.
- **Strict at first or at last:** for new files strict from the first day; for old ones the table above.
- **A tool that puts `any` everywhere** makes the check green in a day. Afterwards nobody sees which `any` was a
  decision.

## Common mistakes

- **Repairing behaviour while adding types.** If the check finds a real mistake, repair it in a commit of its own,
  with a test.
- **`as` and `!` until it is green.** The error is hidden and not solved, see [Narrowing.md](Narrowing.md).
- **`enum` and parameter properties** in new files. Node.js cannot run them.
- **No end.** Name the files that stay JavaScript, and why.

For SAPUI5 the [TYPESCRIPT folder of UIGuide](https://github.com/serhatmercan/UIGuide/tree/master/TYPESCRIPT) shows a
complete app. It uses an older version of TypeScript than this chapter.

## Version

- Measured with TypeScript 7.1.2, Node.js 24.24.0 and Git (2026-12-29). `strict` is the default since 6.0.

## Sources

- TypeScript: [migrating from JavaScript](https://www.typescriptlang.org/docs/handbook/migrating-from-javascript.html),
  [`strict`](https://www.typescriptlang.org/tsconfig/strict.html),
  [`rewriteRelativeImportExtensions`](https://www.typescriptlang.org/tsconfig/rewriteRelativeImportExtensions.html),
  [changed defaults in 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)

## Related files

- [JsDocTypes.md](JsDocTypes.md): the first step, and often the last one
- [Narrowing.md](Narrowing.md): what each strict option finds
- [TypeStripping.md](TypeStripping.md): which syntax Node.js runs
- [Declarations.md](Declarations.md): types for a package
- [LegacyTests.md](../09-Testing/LegacyTests.md): tests before the first change
- [CodeQuality.md](../10-Modules-and-Tooling/CodeQuality.md): the check in the pipeline
