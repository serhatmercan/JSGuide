# Bundling

## What it is

A bundler starts at an entry file, follows every `import`, and writes one file or a few files for the browser. On the
way it removes code that nobody uses, shortens names and gives the files names that fit a cache. All results below
come from own small inputs with **Rollup 5.2.1** and **esbuild 0.28.2** on 2026-12-29, without plugins. They say
nothing about other tools or versions. This chapter has no example file, because the repository installs no packages.

## When to use it

- A page with many modules or with packages from npm: fewer requests, and no waiting for one level of imports after the
  other.
- TypeScript or JSX, a CommonJS package in the browser, or old browsers that do not know the syntax.
- **Not** for a small page with a few modules: [ImportMaps.js](ImportMaps.js) shows how far it gets without a build.
- **Mostly not** for a program in Node.js. It reads its files from the disk *(team advice)*.

## How it works

**The graph** is all files that can be reached from the entry. The bundler puts them into one scope, in the order in
which they would run. That changes things that a program can see:

| Input | Rollup | esbuild |
|---|---|---|
| two files with a function `format`, `.name` of both | `format$1`, `format` | `format`, `format2` |
| `import.meta.url` in `lib/where.js` | address of the bundle | address of the bundle |
| a cycle that reads a `const` too early | warning, `ReferenceError` as without a build | no warning, prints `aundefined`: `const` became `var` |

**Tree shaking** starts at the used exports and leaves out what they do not need. It must not remove code that could
have an effect, so everything unclear stays:

| In an imported file, not used | Rollup | esbuild |
|---|---|---|
| function; class without static members, also with `extends Error` or an own class | removed | removed |
| `class Shape extends globalThis.Base {}` | removed | stays |
| `const oCache = new Map()` | removed | removed |
| `const oCache = create()`, `create` only returns `new Map()` | removed | stays |
| `static iSides = 4` | removed | removed |
| `static oMap = createMap()` | removed | stays |
| `static { Shape.iSides = 4; }` | stays | stays |
| `Shape.iSides = 4` after the class | removed | stays |
| `const oSettings = Object.freeze({ a: 1 })` | removed | stays |
| `const iFirst = oSettings.a`, only reading a member | removed | stays |
| unknown function, `console.log()` | stays | stays |
| `import * as oLib`, then `oLib.a()` | only `a` stays | only `a` stays |
| `oLib[sName]`, or `oLib` passed on | everything stays | everything stays |
| `export default { a, b }`, then `oLib.a()` | everything stays | everything stays |
| CommonJS file | error, needs a plugin | everything stays, with a wrapper |

So write named exports, and no work at the top of a file.

**Two hints** tell the bundler more than it can see. Both are promises, and nobody checks them:

- `/* @__PURE__ */ create()`: this **call** may go if its result is not used. Both tools obey. Before
  `register("cart")` the registration was gone from the program, without a warning.
- `"sideEffects": false` in the `package.json` of a package: a **file** may go if nothing from it is used. With it,
  `import "shop/setup.js"` was gone in esbuild (with a warning), and the currency that it set was `undefined`. The
  list `"sideEffects": ["./setup.js"]` keeps that file. Rollup itself does not read the field, only its plugin for
  packages does *(documentation)*.

**Code splitting:** each `import()` starts a file of its own, and what two of them share becomes a third one:

```js
oReport.onclick = () => import("./report.js").then((oModule) => oModule.show());
oChart.onclick = () => import("./chart.js").then((oModule) => oModule.show());
// both import ./format.js: Rollup and esbuild write main, report, chart, and one file with format
```

esbuild needs `splitting: true` and ES modules as output, otherwise all is in one file. It calls the feature
unfinished, with a known problem in the order of imports *(documentation)*. If the same file is also imported with
`import … from`, nothing is loaded later: Rollup keeps it in the main file. For a computed name such as
`import("./lang/" + sLang + ".js")` esbuild takes all files that fit, and Rollup leaves the line as it is, so the
files are missing.

**Hashed names** (`report-BpqzQ5V7.js`) change with the content, so a browser may keep the file for a year, see
[HttpCaching.md](../08-Performance-and-Memory/HttpCaching.md). An importing file contains the name of the imported
one. So its own content changes too, and so on up to the entry:

| Change | New names, both tools |
|---|---|
| `main.js` | main |
| `report.js` | report, main |
| `format.js`, used by both | all four |
| a comment in `format.js` | Rollup: all four; esbuild: none |

**Minifying** shortens names. With esbuild, `OrderError.name` became `o`. Rollup has no minifier of its own, it needs
a plugin *(documentation)*. So never compare `constructor.name`, and set `this.name = "OrderError"` in an error class.
`keepNames` of esbuild kept the names, for more code.

**Targets** change the syntax only. With `target: "es2019"` esbuild rewrote `?.` and `??`, but left `[1, 2].at(-1)` as
it was: the method is missing in an old browser, and you need a polyfill. Rollup left both as they were.

## Trade-offs

- **One file or many:** one file has no levels to wait for, but every change makes the whole file new for the cache.
  Start with one file per page and one `import()` per rarely used part, then measure *(team advice)*.
- **A library is mostly not bundled.** Its dependencies stay outside (`external: ["shop"]` left the `import` as it is
  in both tools). Inside the bundle they would be a second copy, see [Dependencies.md](Dependencies.md), and the user
  could not update them. Single files with named exports also let the user's bundler remove more *(team advice)*.
- **Two builds, two programs:** what you test should be what you ship. Run some tests against the built files
  *(team advice)*.

## Common mistakes

- **A constant that was not replaced.** `process.env.API_URL` does not exist in a browser, so the line fails there. With
  esbuild `define` replaces it, Rollup needs a plugin. Only `process.env.NODE_ENV` is special: for the platform
  `browser`, its default, esbuild writes `"development"`, or `"production"` if everything is minified. For `node` and
  `neutral` it leaves the name, and so does Rollup.
- **A warning of Rollup that is not read.** Without a plugin `import "shop"` stays in the output, and the browser cannot
  resolve the name.
- **`sideEffects: false` with a polyfill or a stylesheet in the package.** Test the built program, not only the source.
- **Secrets in the code.** A bundle hides nothing, and a replaced constant is in the file for everybody.
- **Source maps open on the server without a decision.** They show your source, see [SourceMaps.js](SourceMaps.js).

## Version

- The results belong to Rollup 5.2.1 and esbuild 0.28.2. Look at your own output after an update: it is readable without
  minifying.

## Sources

- Rollup: [configuration options](https://rollupjs.org/configuration-options/) (tree shaking, external, file names),
  [introduction](https://rollupjs.org/introduction/)
- esbuild: [API](https://esbuild.github.io/api/) (splitting, tree shaking, target, keep names),
  [content types](https://esbuild.github.io/content-types/) (no polyfills)

## Related files

- [TypeStripping.md](../11-TypeScript-Interop/TypeStripping.md): TypeScript in Node.js without a build
- [ESModules.md](ESModules.md): `import()`, barrel files and order
- [ResourceLoading.md](../08-Performance-and-Memory/ResourceLoading.md): `modulepreload` and what blocks the page
- [CommonJS.md](CommonJS.md): why the exports of CommonJS are only known at run time
