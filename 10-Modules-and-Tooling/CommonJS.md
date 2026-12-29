# CommonJS

Examples: [CommonJS.cjs](CommonJS.cjs)

## What it is

CommonJS is the older module system of Node.js: `require()` loads a file, `module.exports` is what it gives. It is not
part of the language. Node.js wraps the file in a function and calls it with five arguments: `exports`, `require`,
`module`, `__filename` and `__dirname`. The differences to [ES modules](ESModules.md) follow from this: `require()` is a
normal call that runs at once, and what it returns is a normal object.

| | CommonJS | ES module |
|---|---|---|
| dependencies are known | when the line runs | before any code runs |
| an exported number | copied when you destructure it | live view |
| ending and `index.js` | may be left out | must be written |
| missing name | `undefined` | error before the start |
| top-level `await` | no | yes |
| `this` at the top | `module.exports` | `undefined` |
| strict code | only with `"use strict"` | always |

## When to use it

- To keep and understand old projects and packages. Many packages in the registry are still CommonJS.
- For one file that a tool loads with `require()`: name it `.cjs`.
- Not for new code. Browsers do not know `require()`.

## How it works

**`exports` is only a second name** for `module.exports`. `exports.iPrice = 10` changes the shared object. `exports =
{ … }` changes the local name, and the importer gets the old, empty object. Use `module.exports = { … }` for a whole
new object.

**Cache.** The first `require()` runs the file, all others get the same object. The key is the full path. So one
change to that object is visible everywhere, and a package that lies in two folders is loaded twice.

**Cycles.** `require()` returns what the other file has exported *until now*. No error tells you: the missing part is
`undefined`, and Node.js prints a warning only in some cases. Ways out: a third file, or `require()` inside the function
that needs it.

**`require()` of an ES module** works if neither the file nor anything it imports uses top-level `await`:

| The ES module has | `require()` returns |
|---|---|
| named exports | the namespace object with these names |
| a default export | the namespace object, the value is under `.default` |
| an export named `"module.exports"` | this value, and nothing else |
| top-level `await`, also further down | `ERR_REQUIRE_ASYNC_MODULE`; use `import()` |

**`import` of a CommonJS file** always gives `module.exports` as the default import. Named imports work only if
Node.js finds the names by reading the text: `exports.iPrice = …` is found, `Object.assign()` or a loop is not. A
named import is a copy from the moment of loading.

**`createRequire(import.meta.url)`** gives an ES module its own `require()`. A CommonJS package does not need it:
`import` loads that. The cases that remain are:

- a native addon (a `.node` file), which `import` supports only as an experiment
- a path without its ending, or one that names a folder
- `require.resolve()` with its option `paths`; to find one file, `import.meta.resolve()` is enough

## Trade-offs

**A package in both forms** (`"import"` and `"require"` in `exports`) serves everybody, but a program can load both: two
states, two classes, and `instanceof` is `false`. Three ways, the simplest first:

- **Only ES modules.** Since `require()` can load them, this serves CommonJS users too, as long as there is no top-level
  `await`. The best choice for a new package *(team advice)*.
- **Only CommonJS.** Works everywhere in Node.js, but in a browser only after a build.
- **Both, but the code only once:** one file passes on the exports of the other.

**Moving an old project** goes file by file, because both forms can load each other *(team advice)*:

1. Write `"type": "commonjs"` into `package.json`, so that nothing depends on guessing.
2. Rename one file to `.mjs`, starting with helpers that need little themselves. Replace `require()` by `import` with
   the full ending, and `module.exports` by named exports. Then correct the lines that load it: `require()` does not try
   `.mjs`, so the ending must be there.
3. Replace `__dirname` by `import.meta.dirname`, `require.main === module` by `import.meta.main` (Node.js 24.2), and
   JSON files by an import with `with { type: "json" }`.
4. Look for code that was not strict: assigned names without a declaration, `this` in plain functions. See
   [ScopeAndClosures.md](../01-Language-Core/ScopeAndClosures.md).
5. When most files are done, change `"type"` to `"module"`, the `.mjs` files back to `.js`, and the rest to `.cjs`.

Do not add top-level `await` before the last `require()` of the file is gone.

## Common mistakes

- **`exports = …`.** The export is empty, and no error says so.
- **`module.exports = …` below a `require()` in a cycle.** The other file keeps the old object.
- **Named imports from a file that builds its exports.** Import the default and destructure it in the next line.
- **`.default` forgotten or doubled.** After `require()` of an ES module the default export is under `.default`. The
  same happens with `import` of code that a tool has compiled to CommonJS: there `__esModule` is only a sign for other
  tools.
- **`require()` in the middle of a function that runs often.** The file comes from the cache, but the first call reads
  the disk and blocks the event loop.
- **`require()` with a name from outside.** It runs code, see [Injection.md](../07-Security/Injection.md).
- **Different upper and lower case in a path.** On Windows and macOS the file is found, but it can be loaded twice. On
  Linux it is missing.

AMD, UMD and the environment variable `NODE_PATH` are from the time before ES modules: you only meet them in old code,
and `import` ignores `NODE_PATH`.

## Version

- `require()` of an ES module works without a flag in Node.js 24 and 26, and is stable since 24.15. Before 23.0 and
  22.12 it needed a flag. `process.features.require_module` tells you whether it is there.
- The examples pass in Node.js 24.0, 24.24 and 26.15 (own test, 2026-12-29).

## Sources

- Node.js: [CommonJS modules](https://nodejs.org/api/modules.html), sections on the wrapper, caching, cycles and
  [loading ES modules with `require()`](https://nodejs.org/api/modules.html#loading-ecmascript-modules-using-require)
- Node.js: [interoperability with CommonJS](https://nodejs.org/api/esm.html#interoperability-with-commonjs),
  [`createRequire()`](https://nodejs.org/api/module.html#modulecreaterequirefilename),
  [module resolution and loading](https://nodejs.org/api/packages.html#module-resolution-and-loading)
- Node.js Learn: [publishing a package](https://nodejs.org/en/learn/modules/publishing-a-package) (both forms)

## Related files

- [ESModules.md](ESModules.md): live bindings, order and cycles there
- [ThisBinding.md](../03-Functions-and-Patterns/ThisBinding.md): `this` at the top of a file
- [Fundamentals.js](../01-Language-Core/Fundamentals.js): a CommonJS file where `this` surprises
- [PackageJSON.md](PackageJSON.md): `type`, `exports` and conditions
- [Publishing.md](Publishing.md): a change of the module system as a breaking change
