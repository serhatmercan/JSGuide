# ES Modules

Examples: [ESModules.js](ESModules.js). The syntax is in [Module.js](Module.js).

## What it is

A module is a file with its own scope. It names what it gives (`export`) and what it needs (`import`). These lines are
fixed in the text, so the engine knows the whole graph of files before it runs the first line. Everything else in this
chapter follows from that: missing names are found early, each file runs once, and an import is a view of the variable
in the other file, not a copy.

## When to use it

- For all new code, in Node.js and in the browser. CommonJS remains for old projects.
- `import()` when a file is needed only sometimes, when its name is known only at run time, or when it may be missing.
- Top-level `await` when a file is useless without a result: settings, an opened database, a second choice of a library.

## How it works

Loading has three steps, and the order explains most errors:

| Step | What happens | Typical error |
|---|---|---|
| 1. load | read all files of the graph | file not found, syntax error |
| 2. link | connect every `import` with its `export` | `does not provide an export named` |
| 3. evaluate | run the files, dependencies first | errors of your own code |

A wrong name in the last file therefore stops the program before the first file has run.

**Order.** The files run depth first, in the order of the `import` lines. The place of an `import` in the file does not
matter: code above it runs later than the imported file.

**Live binding.** `iCount` in the importer always shows the current value of the exporter. Only the exporter can assign
it. `export default iPrice` is the exception: it exports the value of this moment. `export { iPrice as default }` stays
live.

**One instance per address.** The address after resolving is the key, not the text in the `import`. Two paths to the
same file give the same module. `./money.js?v=2` is another address: the file runs again, with its own state and its
own classes, and `instanceof` fails between them.

**Cycles.** When two files import each other, one of them runs first and sees names that have no value yet. For
`const`, `let` and `class` this is a `ReferenceError`. A function declaration is ready after step 2, so it can be
called. Ways out, the best first:

1. Move what both need into a third file.
2. Pass the value as an argument.
3. Use the import only inside a function that runs later.

**`import()`** returns a promise for the namespace object of the module. A failure is a rejection, so handle it.

| Failure | The next `import()` of the same address |
|---|---|
| the file was not there | tries again |
| the module threw an error while it ran | gives the same error again, the file does not run |

**`import.meta`** describes the current file. `url` and `resolve()` exist everywhere, `filename`, `dirname` and `main`
only in Node.js. `new URL("./data.json", import.meta.url)` finds a file beside the module, from wherever the program was
started.

**Top-level `await`.** The file that imports a waiting module waits too, and so does everything above it. Siblings that
do not depend on it go on. If the promise is rejected, no importer runs.

**In the browser** the address is asked for exactly as written, so the file ending belongs to it. The server must send a
JavaScript content type, and a module from another origin needs [CORS](../07-Security/CORS.md). A module does not
stop the parser while it loads. It runs after the page has been parsed, or with `async` as soon as it is there. How to
avoid a chain of requests is in [ResourceLoading.md](../08-Performance-and-Memory/ResourceLoading.md).

## Trade-offs

- **Named or default export:** a wrong named import is an error, a wrong default name is not noticed. Editors also find
  and rename named exports more easily. Use a default export where a tool expects one *(team advice)*.
- **Work at import or a function:** a file that connects, reads settings or registers something while it is imported is
  short to use. But the importer cannot choose the moment, pass a value or test the file alone. Export a function, and
  keep such work in the file that starts the program *(team advice)*.
- **Top-level `await` or a function that returns a promise:** the first is right if really nobody can work without the
  result. In a library it makes every user wait, and `require()` can no longer load the file.
- **Barrel file (`index.js` that exports everything):** one short address for the users of a package. Inside a project
  it loads all files for one name and easily creates cycles. Import from the file itself there *(team advice)*.

## Common mistakes

- **Setting something above the `import`.** It comes too late, because imports run first. Pass it to a function, or set
  it in a file that is imported before.
- **`catch()` after `import()` that hides everything.** Take the second choice only for `ERR_MODULE_NOT_FOUND` and throw
  other errors again, see [ErrorHandling.md](../01-Language-Core/ErrorHandling.md).
- **No file ending.** `./price` works with `require()` and in some build tools, but not here.
- **`import()` with a name from outside.** It runs the code that it finds. Choose from a fixed list, see
  [Injection.md](../07-Security/Injection.md).
- **`?v=2` to load a file again.** The old module stays in memory, and objects of both do not fit together.
- **Two files of a barrel with the same name.** `export *` drops this name without a word. Only an `import` of exactly
  this name fails.
- **A cycle with top-level `await`.** `main.js` waits for `import("./plugin.js")`, and the plugin imports `main.js`:
  both wait forever. Node.js ends with exit code 13.
- **Destructuring the namespace.** `const { iCount } = oCounter` makes a copy. The live binding is gone.

## Version

> ⚠️ **VERSION-DEPENDENT: top-level `await`.** ES2022, Baseline newly available since 2026-09-14.

> ⚠️ **VERSION-DEPENDENT: `import.meta.main`.** Node.js 24.2 or later, stability 1.0 (early development). In 24.0 and
> 24.1 it is `undefined`, so a check with it would never start the program (own test with 24.0).

- Modules and `import()` are widely available, `import.meta.resolve()` since 2025-09-27.
- If a file *below* the module was missing, Node.js tries it again only since 24.12 (own test with six versions).
- Second try in the browser: after an answer with status 503, a second `import()` worked in Chrome 159, Edge 159 and
  Firefox 162 (own test, 2026-12-29). Older versions and Safari keep the failure: web-features names Chrome 156 and
  Firefox 155 as the first ones without it, and no Safari.

## Sources

- ECMAScript: [cyclic module records](https://tc39.es/ecma262/#sec-cyclic-module-records) (link, evaluate, cycles),
  [ResolveExport](https://tc39.es/ecma262/#sec-resolveexport) (the same name twice),
  [module namespace objects](https://tc39.es/ecma262/#sec-module-namespace-exotic-objects)
- Node.js: [ES modules](https://nodejs.org/api/esm.html), sections on addresses, `import()`, `import.meta` and top-level
  `await`
- V8: [JavaScript modules](https://v8.dev/features/modules), [top-level
  `await`](https://v8.dev/features/top-level-await)
- MDN: [JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- Baseline: web-features data 3.51.0 (read 2026-12-29)

## Related files

- [ScopeAndClosures.md](../01-Language-Core/ScopeAndClosures.md): the scope of a file, and why `const` is not ready yet
- [AsyncErrors.md](../04-Async-and-Concurrency/AsyncErrors.md): rejections that nobody handles
- [Process.md](../06-Node/Process.md): exit codes, also 13
- [ResourceLoading.js](../08-Performance-and-Memory/ResourceLoading.js): a loader for `import()` that asks only once
- [CommonJS.md](CommonJS.md): the older system, and how both work together
- [PackageJSON.md](PackageJSON.md): how Node.js finds a package and the format of a file
- [Bundling.md](Bundling.md): what a build does with the graph
- [Mocking.md](../09-Testing/Mocking.md): why a test cannot replace an export
