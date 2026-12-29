# JSDoc Types

## What it is

TypeScript can check a JavaScript file. The types stand in comments (`/** @param {number} fPrice */`), so the file stays
JavaScript: no build, no other ending, and it runs in every browser and in every Node.js.

## When to use it

- A JavaScript project that wants checks and completion in the editor, but no build.
- The first step on the way to TypeScript: one file after the other, with `// @ts-check` in the first line.
- A small library: the comments are documentation and types at the same time.
- Not for a file full of generic types. There the comments get longer than the code; use `.ts`.

## How it works

`// @ts-check` switches the check on for one file. `checkJs: true` in `tsconfig.json` does it for all, and
`// @ts-nocheck` leaves one out. Editors with TypeScript show the errors at once. In the pipeline run `tsc --noEmit`.

| Tag | For |
|---|---|
| `@param {number} [iCount]`, `@returns {string}` | functions; brackets mean optional |
| `@typedef` with `@property` | a name for the form of an object |
| `@type {Order[]}` | a variable or a field, important for an empty list |
| `@template T` | generic functions |
| `@satisfies {Record<string, number>}` | checking a value without losing what is known about it |
| `@import { Order } from "./types.ts"` | a type from another file; nothing is loaded at run time |
| `/** @type {Order} */ (xValue)` | a cast, with parentheses; a promise and not a check |

**`@type` or `@satisfies`?** With `@type {Record<string, number>}` every name is allowed, so `LIMITS.Medium` is no error
although it does not exist. With `@satisfies` the value is checked too, and TypeScript still knows its two names.

**An expected error** gets `// @ts-expect-error` with a reason above the line. If the error disappears later, the
comment itself becomes an error. `// @ts-ignore` stays silent for ever.

## Trade-offs

- **No build, but longer comments.** For a function with two parameters it is little; for a union of five forms put
  the type into a `.ts` or `.d.ts` file and take it with `@import`.
- **Strict from the start or later?** Strict is the default. In an old file switch single options off for a while
  instead of adding `any` in a hundred places *(team advice)*.
- **The check reads your comment, not your intention.** A comment that is out of date is now an error, which is a gain.

## Common mistakes

- **A comment with one star.** `/* @type {number} */` is a normal comment, and nothing is checked.
- **A cast without parentheses.** `/** @type {Order} */ JSON.parse(sText)` does not cast.
- **An empty list without a type** in a class: say what belongs into it.
- **Believing that a parameter is checked while the program runs.** `getTotal("2,5", 4)` gives `NaN`.

**What TypeScript 7 changed.** It reads comments as strictly as types in a `.ts` file. Our test with 7.1.2:

| Older form | Now | Instead |
|---|---|---|
| `@enum {string}` | the name is not a type (TS2749) | `as const` object and `@typedef` |
| `{function(string): void}` | not understood | `{(sText: string) => void}` |
| `{?}` | not understood | `{any}`, better `{unknown}` |
| `{V}` for a constant `V` | a value is not a type (TS2749) | `{typeof V}` |
| `@class` above a function | `new` is an error (TS7009) | a `class` |

The release post also calls `{string!}` unsupported. Our test gave no error for it. Write `{string}`.

## Version

- Measured with TypeScript 7.1.2 (2026-12-29). `strict` is the default since 6.0.

## Sources

- TypeScript: [JSDoc reference](https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html),
  [checking JavaScript files](https://www.typescriptlang.org/docs/handbook/type-checking-javascript-files.html),
  [JavaScript in 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/),
  [`strict`](https://www.typescriptlang.org/tsconfig/strict.html)

## Related files

- [JsDocTypes.js](JsDocTypes.js): every tag of the table, with the errors that `tsc` reports
- [Narrowing.md](Narrowing.md): `unknown`, unions and traps of a cast
- [TypeStripping.md](TypeStripping.md): types in the code, still without a build
- [Migration.md](Migration.md): from these comments to `.ts` files
- [Declarations.md](Declarations.md): making a `.d.ts` from these comments
- [RuntimeValidation.md](RuntimeValidation.md): the check that a cast does not do
- [CodeQuality.md](../10-Modules-and-Tooling/CodeQuality.md): linter, formatter and type check in one order
