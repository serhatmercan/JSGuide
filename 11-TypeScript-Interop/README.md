# 11 — TypeScript Interop

Types for people who write JavaScript: checking without a build, running `.ts` in Node.js, and data that no type checks.

The rows are the reading order. Begin with the first two: what Node.js does with types, and what no type can do. Then
`JsDocTypes.js` for a project that stays JavaScript, and `Narrowing.ts` for everybody who writes types.
`Declarations.md` is for a package that others use, `Migration.md` for a project that shall move.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [TypeStripping.ts](TypeStripping.ts) | what Node.js removes, no type check, line and column, `private`, syntax that does not run and what to write instead, imports with `.ts`, `import type`, `tsconfig.json`, packages | Node.js | stable since Node.js 24.12 | [TypeStripping.md](TypeStripping.md) |
| [RuntimeValidation.js](RuntimeValidation.js) | a small validator, JSON, unknown fields and `__proto__`, `NaN`, empty text, forms, environment variables by name, useful messages, one check at the border | Node.js | — | [RuntimeValidation.md](RuntimeValidation.md) |
| [JsDocTypes.js](JsDocTypes.js) | `@ts-check`, `@param`, `@typedef`, `@import`, `@template`, `@satisfies` against `@type`, fixed values without `@enum`, casts, empty lists | Node.js | TypeScript 7 | [JsDocTypes.md](JsDocTypes.md) |
| [Narrowing.ts](Narrowing.ts) | `unknown` against `any`, `typeof`, `in`, unions with a kind, `never` for a forgotten case, guards that lie, `as` and `!`, callbacks, what strict finds | Node.js | TypeScript 7 | [Narrowing.md](Narrowing.md) |
| [Declarations.md](Declarations.md) | what a `.d.ts` is, making it from JSDoc, `types` in `exports`, `.d.mts` and `.d.cts`, a declaration that lies, `@types`, what gets into the package | — | TypeScript 7 | — |
| [Migration.md](Migration.md) | from JavaScript to TypeScript in small steps: check, JSDoc, renaming file by file, strict options in order, counting `@ts-expect-error`, when not to migrate | — | TypeScript 7 | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `—` marks a topic with only a chapter.
- **Version:** the feature or version to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

A comment `// @ts-expect-error TS2322 (reason)` names the error that TypeScript reports for the next line. Node.js runs
that line, and `// =>` shows what really happens. The errors were measured with TypeScript 7.1.2 and its strict default.

Back to the [overview](../README.md#topics-covered).
