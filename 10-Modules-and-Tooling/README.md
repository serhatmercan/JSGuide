# 10 — Modules and Tooling

How JavaScript files are connected, installed, built and published.

| File | Covers | Runs in | Version | Chapter |
|---|---|---|---|---|
| [Module.js](Module.js) | short syntax: named, renamed, namespace and default `import` and `export`, `import()`, `globalThis` | Node.js, browser | ES2020 | — |
| [ESModules.js](ESModules.js) | live bindings, order, cycles, one instance per address, barrel files, `import()` that fails, `import.meta`, top-level `await` | Node.js | top-level `await`; `import.meta.main`, Node.js 24.2 | [ESModules.md](ESModules.md) |
| [CommonJS.cjs](CommonJS.cjs) | `require`, `module.exports`, cache, cycles, `require()` of an ES module, named imports from CommonJS, `createRequire`, a package in both forms | Node.js | — | [CommonJS.md](CommonJS.md) |
| [PackageJSON.js](PackageJSON.js) | `type` and file endings, `exports`, conditions, `imports` with `#`, self-reference, `engines`, `node --run` | Node.js | — | [PackageJSON.md](PackageJSON.md) |
| [ImportMaps.js](ImportMaps.js) | names for modules in a page without a build, folders, `scopes`, a second map, `integrity`, wrong content type, limits | Browser | multiple import maps; `integrity` in a map | — |
| [Dependencies.md](Dependencies.md) | semver ranges, four kinds of dependencies, lock file, `npm install` and `npm ci`, duplicates, `overrides`, updates, choosing a package | — | npm 12 | — |
| [Bundling.md](Bundling.md) | when a build pays off, tree shaking and what stops it, `sideEffects`, code splitting, hashed names, minified names, targets, libraries | — | Rollup 5.2.1, esbuild 0.28.2 | — |
| [ImportAttributes.js](ImportAttributes.js) | JSON modules `with { type: "json" }`, why the attribute is a must, one shared object, wrong type, against `JSON.parse()` and `fetch()`, state of CSS and text modules and `import defer` | Node.js, browser | JSON modules, ES2025 | — |
| [SourceMaps.js](SourceMaps.js) | what a map contains, `findEntry()`, `findSourceMap()`, `--enable-source-maps`, hidden maps, `sourcesContent` | Node.js | — | — |
| [CodeQuality.md](CodeQuality.md) | linter, formatter and what neither sees, few rules with a reason, disabling a rule, an old project, order in the pipeline | — | ESLint 10.17.0, Prettier 3.10.3 | — |
| [Workspaces.md](Workspaces.md) | several packages in one repository, links, one lock file, imports that are not declared, own names and the public registry, scripts and their order | — | npm 11.6 | — |
| [Publishing.md](Publishing.md) | what gets into a package, breaking changes that are often missed, pre-releases and tags, deprecating, limits of unpublish, a list before a release | — | npm 11.6 | — |

- **Runs in:** `Node.js` means checked with Node.js 24 and 26, `Browser` means it needs a page, `Node.js, browser`
  means checked in both, `—` marks a topic with only a chapter.
- **Version:** the edition, feature or tool version to watch, `—` if there is none.
- **Chapter:** the text that explains the why, `—` if there is none.

**Reading order:**

1. How files are connected: `Module.js`, `ESModules`, `CommonJS`, `PackageJSON`, `ImportAttributes.js`.
2. Working with packages: `Dependencies`, then `Workspaces` and `Publishing` if you need them.
3. For a page: `ImportMaps.js` without a build, `Bundling` and `SourceMaps.js` with one.
4. `CodeQuality` fits at any time.

`Module.js` is an ES module. Node.js detects the module syntax; in a page, load it with `<script type="module">`.

Topics with several files write them as text into a temporary folder, start Node.js there with a helper such as
`runFiles()`, and remove the folder at the end.

Back to the [overview](../README.md#topics-covered).
