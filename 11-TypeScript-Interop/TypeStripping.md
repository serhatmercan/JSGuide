# Type Stripping

## What it is

Node.js can run a `.ts` file directly. It puts spaces in the place of the types and runs the rest as JavaScript.
Nothing is checked, and nothing is built. The check is a step of its own, in the editor or with `tsc`.

## When to use it

- Scripts, tools, tests and services that run in your own Node.js: no build step, no source maps.
- Not for a package that others install, and not for the browser: both need JavaScript files.
- Not if the code uses `enum`, parameter properties or decorators and you cannot change that. Then take a build tool.

## How it works

| In the file | What Node.js does |
|---|---|
| `: number`, `as Order`, `value!`, `<T>`, `interface`, `type`, `satisfies` | replaced by spaces |
| `private`, `readonly`, `abstract` | replaced by spaces: a private field is a normal field |
| `import type` | removed |
| `import { type Order }` | only the name is removed: the empty import still loads and runs the file |
| `enum`, parameter properties, a `namespace` with code, `<number>value`, `import x = require()` | `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX` |
| decorators | a syntax error, as in JavaScript |

Because of the spaces, line and column in an error message are those of your file.

**No check.** `const iCount: number = "3"` runs, and `iCount + 1` is `"31"`. So the pipeline needs `tsc --noEmit` as a
step of its own, next to the tests. See [CodeQuality.md](../10-Modules-and-Tooling/CodeQuality.md).

**Imports** need the real file name with its ending: `./price.ts`. `./price` and `./price.js` are not found. A type
needs the word `type`, because Node.js looks at one file at a time and cannot know that `Price` is only a type.

**`tsconfig.json` is not read.** Node.js ignores it completely, so `paths` do not work. The setting is only for `tsc`
and the editor. These options make `tsc` report what Node.js could not run:

```json
{
    "compilerOptions": {
        "noEmit": true,
        "target": "esnext",
        "module": "nodenext",
        "types": ["node"],
        "allowImportingTsExtensions": true,
        "erasableSyntaxOnly": true,
        "verbatimModuleSyntax": true
    }
}
```

| Option | Without it |
|---|---|
| `erasableSyntaxOnly` | `enum` and parameter properties are fine for `tsc` and stop in Node.js |
| `verbatimModuleSyntax` | an import of a type without `type` is fine for `tsc` and stops in Node.js |
| `allowImportingTsExtensions` | `tsc` refuses `./price.ts`; only possible with `noEmit` or a similar option |
| `types: ["node"]` | `process` and `node:fs` are unknown, because the list is empty since TypeScript 6.0 |

**Module or CommonJS** is decided as for `.js`: `"type": "module"` in `package.json`, or the endings `.mts` and `.cts`.
`.tsx` does not run.

## Trade-offs

- **No build against no check:** the start is simple, but a wrong type is found only by whoever runs `tsc`.
- **`enum` or an object:** an object with `as const` and a type of the same name does the same, runs everywhere, and
  prints readable values. For new code take the object *(team advice)*.
- **One tool or two:** a build tool checks nothing either in most cases. The check with `tsc` stays in both ways.

## Common mistakes

- **"It runs, so the types are right."** Node.js never looked at them.
- **`private` for a secret.** It is gone at run time. Use `#`.
- **A package with `.ts` files.** Node.js refuses them under `node_modules`
  (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`). Publish JavaScript and type declarations.
- **`--experimental-transform-types` as a way out.** The flag exists in 24 and is gone in 26.0: there the start fails
  with "bad option" (own test).
- **Types as protection from wrong input.** See [RuntimeValidation.md](RuntimeValidation.md).

## Version

> ⚠️ **VERSION-DEPENDENT: type stripping.** Stable since Node.js 24.12 and 25.2. In 24.0 to 24.2 it works too, but
> prints a warning that it is experimental.

- A `.ts` file with `import` prints a warning if the next `package.json` above it has no `type`. Set `type`, or use
  `.mts`.
- Measured with TypeScript 7.1.2 and Node.js 24.0.0, 24.24.0 and 26.15.1 (2026-12-29).

## Sources

- Node.js: [TypeScript in version 24](https://nodejs.org/docs/latest-v24.x/api/typescript.html), [in version
  26](https://nodejs.org/docs/latest-v26.x/api/typescript.html),
  [`stripTypeScriptTypes()`](https://nodejs.org/docs/latest-v24.x/api/module.html#modulestriptypescripttypescode-options)
- TypeScript: [`erasableSyntaxOnly`](https://www.typescriptlang.org/tsconfig/erasableSyntaxOnly.html),
  [`verbatimModuleSyntax`](https://www.typescriptlang.org/tsconfig/verbatimModuleSyntax.html),
  [changed defaults in 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)

## Related files

- [TypeStripping.ts](TypeStripping.ts): every case of this chapter
- [JsDocTypes.md](JsDocTypes.md): types without another file ending
- [RuntimeValidation.md](RuntimeValidation.md): checking data while the program runs
- [PackageJSON.md](../10-Modules-and-Tooling/PackageJSON.md): `type`, and short names with `imports`
- [Publishing.md](../10-Modules-and-Tooling/Publishing.md): what belongs into a package
