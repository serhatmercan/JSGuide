# Declarations

## What it is

A file with the ending `.d.ts` describes the types of a JavaScript file: names, parameters, results, and no code.
Node.js never reads it. TypeScript and the editor read it instead of the JavaScript file, and they believe every word.

## When to use it

- You publish a JavaScript package, or share one inside the company, and the users want types.
- You use a package without types: then `@types/name`, or a small declaration of your own.
- Not inside your own project. There TypeScript reads the JSDoc comments of your files, see
  [JsDocTypes.md](JsDocTypes.md).

## How it works

**Make it, do not write it.** With JSDoc types in the code, `tsc` writes the declaration:

```text
tsc src/index.js --ignoreConfig --allowJs --checkJs --declaration --emitDeclarationOnly --outDir types \
    --target esnext --module nodenext
```

A function, a class with a private field and a `@typedef` came out right in our test: the comments were still there,
the private field was only `#private`, and the `@typedef` was an exported type. Do this in the same script that
publishes, so that the declaration is never older than the code.

**Where TypeScript looks**, tested with one small package:

| In the package | Result |
|---|---|
| `"types"` as the first condition in `exports` | found |
| `index.d.ts` next to `index.js`, no `types` anywhere | found |
| `"types"` beside `exports` and not inside | **not found** (TS7016), and the message names the file that it saw |
| `"types"` beside `main`, without `exports` | found |
| nothing, but `@types/shop` is installed | found |
| nothing at all | TS7016, with the advice to install `@types/shop` |

```json
{
    "type": "module",
    "files": ["src", "types"],
    "exports": {
        ".": { "types": "./types/index.d.ts", "default": "./src/index.js" }
    }
}
```

**Why `types` comes first.** The conditions are read from top to bottom. With `default` first, TypeScript looks for a
declaration next to the `.js` file. Without one there, it goes on and still finds `types`. But an old `index.d.ts`
beside the code wins without a message *(tested)*. In the first place, `types` always wins.

**Two module systems, two declarations.** The ending decides, as for JavaScript:

| Declaration | Describes |
|---|---|
| `.d.mts` | an ES module (`.mjs`) |
| `.d.cts` | CommonJS (`.cjs`) |
| `.d.ts` | what `type` in the nearest `package.json` says |

A package with both forms needs a declaration for each, inside `import` and inside `require`:

```json
{
    "import": { "types": "./types/index.d.ts", "default": "./src/index.js" },
    "require": { "types": "./types/index.d.cts", "default": "./src/index.cjs" }
}
```

With one `.d.ts` for both, a CommonJS user with `module: "node18"` got error TS1471: for TypeScript the package is
only an ES module. With `nodenext` there was no error, because there `require()` may load one.

**What gets into the package.** Look at `npm pack --dry-run` (npm 11.6, own test):

| Setting | `types/index.d.ts` |
|---|---|
| `"files": ["src"]` | **missing**, without a message |
| no `files`, and `types` in `.gitignore` | **missing**, without a message |
| `"files": ["src", "types"]`, also with `types` in `.gitignore` | in the package |

## Trade-offs

- **Types in the package or in `@types`:** in the package they fit the version. `@types` is for packages whose authors
  do not want them, and it can be behind.
- **Generated or by hand:** a file by hand can be nicer for complicated generic types. Then nobody compares it with
  the code except you.
- **`skipLibCheck: true`** saves time and hides mistakes in the declarations of others. Never use it for the check of
  your own package: a missing type in a `.d.ts` then becomes `any` without an error *(tested)*.

## Common mistakes

- **A declaration that lies.** Nobody compares it with the code. Three tests, all without an error from `tsc`:
  - It says `number`, the code returns `"5"`: `getTotal() + 1` is `"51"`.
  - It names a function that does not exist: the import stops with a `SyntaxError`.
  - It says `export default`, the code says `module.exports = …`: `f.default()` is a TypeError. Right is `export = f`.
- **A changed type as a small version.** For users a narrower parameter breaks the build. See
  [Publishing.md](../10-Modules-and-Tooling/Publishing.md).
- **Types of another package only in `devDependencies`.** If your declaration imports them, your users need them too:
  put them into `dependencies`.
- **`.ts` files instead of `.d.ts`.** Node.js does not run them under `node_modules`.

**A test for the declaration:** install the packed file in an empty folder, use every export in one small `.ts` file,
let `tsc` check it, and run it.

## Version

- Measured with TypeScript 7.1.2 and npm 11.6 (2026-12-29).

## Sources

- TypeScript: [declarations from
  JavaScript](https://www.typescriptlang.org/docs/handbook/declaration-files/dts-from-js.html),
  [publishing](https://www.typescriptlang.org/docs/handbook/declaration-files/publishing.html),
  [consumption](https://www.typescriptlang.org/docs/handbook/declaration-files/consumption.html), [how modules are
  found](https://www.typescriptlang.org/docs/handbook/modules/reference.html)

## Related files

- [Migration.md](Migration.md): a whole project in small steps
- [JsDocTypes.md](JsDocTypes.md): the comments from which `tsc` makes the declaration
- [PackageJSON.md](../10-Modules-and-Tooling/PackageJSON.md): `exports` and conditions
- [Publishing.md](../10-Modules-and-Tooling/Publishing.md): `files`, versions and the check before a release
- [CommonJS.md](../10-Modules-and-Tooling/CommonJS.md): a package in both forms
