# JavaScript Guide

Personal Notes, Practical Examples & JavaScript Reference

**At a glance**

- **137 example files**, about 24,000 lines of JavaScript, in 12 folders
  ([Topics Covered](#topics-covered)). **Chapters:** 89.
- **What runs where:** 104 files run to the end in Node.js, 2 stop there as expected, and 31 need
  a browser ([Running Examples](#running-examples)).
- **Tested:** `python tools/run_examples.py` runs the Node.js files with Node.js 24 and 26 and
  compares their `// =>` comments with the real results. `python tools/run_browser_examples.py`
  does the same for 24 of the 31 browser files in Chrome and Edge
  ([Running Examples](#running-examples)).
- **AI entry file:** [ai/AGENTS.md](ai/AGENTS.md) (10.2 KB) maps topics to files and names the
  labels an assistant must respect; `python tools/build_agents_map.py --check` keeps it current
  ([For AI Assistants](#for-ai-assistants)).
- **Conventions** for folders, chapters, file names and comments: [CLAUDE.md](CLAUDE.md).
- **Context7:** not indexed yet.
- **Latest release:** none yet.

## Overview

This repository contains my personal JavaScript notes and practical, example-driven code snippets collected while learning and working with JavaScript. Each file focuses on a single topic and contains short examples. The guide is growing from the basics toward senior level; new topics also get a short chapter where the reasons matter: trade-offs, pitfalls and performance.

## Purpose

- Reinforce JavaScript fundamentals through practice.
- Explain the trade-offs that experienced developers have to decide.
- Provide reusable examples to adapt.
- Serve as a quick personal reference during development.
- Track my own learning journey with JavaScript.

## Target Audience

- Experienced JavaScript developers who want a compact reference with the reasons behind a choice.
- Frontend and Node.js developers who look up a single topic.
- Developers refreshing JavaScript fundamentals.
- Beginners looking for practical examples, starting with folder 01.

## Repository Structure

Files are grouped by area in numbered folders. Each folder has a `README.md` with a table of its files.

```
NN-Area/
  README.md   what each file covers, where it runs, version, chapter
  Topic.js    examples with "// => " results
  Topic.md    chapter, only where the why matters
ai/           entry file for AI assistants, generated
tools/        generator and example runners (Python standard library, Node.js without packages)
```

The conventions are in [CLAUDE.md](CLAUDE.md).

## Topics Covered

| Folder | Covers | Files |
|---|---|---:|
| [01-Language-Core](01-Language-Core/README.md) | values, conditions, loops, error handling, scope, closures, strict mode, `this`, type coercion, resource management, destructuring, operators, template literals | 13 |
| [02-Data-and-Collections](02-Data-and-Collections/README.md) | arrays, objects, `Map`, `Set`, strings, numbers, dates, regular expressions, property descriptors, copying array methods, sorting, cloning, JSON, floating point and `BigInt`, Unicode, advanced patterns, `Intl`, `Temporal`, typed arrays | 20 |
| [03-Functions-and-Patterns](03-Functions-and-Patterns/README.md) | functions, `this`, prototypes, classes, private members, memoization, debounce and throttle, symbols, iterators, generators, proxies, design patterns, recursion, function design | 15 |
| [04-Async-and-Concurrency](04-Async-and-Concurrency/README.md) | event loop, promises and combinators, `async` / `await`, errors, cancellation, concurrency limits, retries with backoff, async iteration, web streams, shared memory, timers | 10 |
| [05-Browser-Platform](05-Browser-Platform/README.md) | DOM, events and delegation, observers, storage, `fetch` and its options, page lifecycle, workers, messages and locks between tabs, service workers, live connections, web components, a database, files, forms, changing the page, routes, dialogs | 21 |
| [06-Node](06-Node/README.md) | processes, events, the event loop, files, streams, buffers, HTTP servers, HTTP clients, worker threads, child processes, SQLite, command line, request context, diagnostics | 14 |
| [07-Security](07-Security/README.md) | cross-site scripting, Content Security Policy, framing, CORS, CSRF, token storage, prototype pollution, injection, URL validation, slow regular expressions, passwords, supply chain, Web Crypto, Node.js permissions | 14 |
| [08-Performance-and-Memory](08-Performance-and-Memory/README.md) | measuring, benchmarking, profiling, engine basics, memory leaks, weak references, long tasks, layout, Web Vitals, HTTP caching, resource loading, long lists, complexity | 13 |
| [09-Testing](09-Testing/README.md) | test design, the test runner of Node.js, assertions and snapshots, mocks, async tests, unstable tests, tests with server, files and database, coverage, property tests, tests in a browser, old code without tests | 11 |
| [10-Modules-and-Tooling](10-Modules-and-Tooling/README.md) | ES modules, live bindings, cycles, `import()`, CommonJS, `package.json` with `exports` and `imports`, import maps, dependencies and the lock file, bundling, import attributes, source maps, code quality, workspaces, publishing | 12 |
| [11-TypeScript-Interop](11-TypeScript-Interop/README.md) | running `.ts` files in Node.js, checking data from outside, types in comments, narrowing and `unknown`, types for a package, moving a project to TypeScript | 6 |
| [12-Third-Party](12-Third-Party/README.md) | Axios, jQuery, Google Maps *(third-party)* | 3 |

**Files** is the number of rows in the table of the folder's `README.md`, which lists every file.

## Learning Path

1. Start with `01-Language-Core`, `02-Data-and-Collections` and `03-Functions-and-Patterns`, in this order.
2. Continue with `04-Async-and-Concurrency` and `10-Modules-and-Tooling`; the later areas build on them.
3. Choose your platform: `05-Browser-Platform`, or `06-Node`.
4. Go deeper with `07-Security` and `08-Performance-and-Memory`, then `09-Testing` and `11-TypeScript-Interop`.
5. Use `12-Third-Party` only when a project already uses one of the libraries.

Experienced developers can skip the path and go to a folder directly.

## How to Use

Open a folder, find the file in its table, read the short comments above each example, and try running or modifying the snippets locally.

## Running Examples

The column "Runs in" in each folder README says where a file runs:

| Runs in | Meaning |
|---|---|
| Node.js | runs to the end with Node.js 24 and 26 |
| Node.js, stops | stops in Node.js as expected; a line at the top of the file names the error |
| Node.js, browser | runs in both |
| Browser | needs an HTML page with the elements it selects, and some files also need a library |

- **One file:** `node 02-Data-and-Collections/Array.js` from the repository root, or open a page that loads the browser file.
- **All Node.js files:** `python tools/run_examples.py` runs them and compares every `// =>` comment with the real result, except samples marked `e.g.` It uses `node` from the PATH; the environment variable `JSGUIDE_NODE` can list several Node.js binaries instead, separated like PATH.
- **Browser files:** `python tools/run_browser_examples.py` opens 24 of the 31 browser files in Chrome and Edge and compares their `// =>` comments in the same way. It needs Node.js 24 or later and the installed browsers, no package and no internet connection: a local server answers instead of the demo API. The environment variable `JSGUIDE_BROWSERS` can list the browser binaries, separated like PATH. The runner was tested only on Windows.

| Files | Chrome 159 and Edge 159 | Firefox 162 |
|---|---|---|
| 23 of the 24 files that the runner covers | `run_browser_examples.py` | by hand on 2026-12-29, every `// =>` comment compared |
| `10-Modules-and-Tooling/ImportMaps.js` | `run_browser_examples.py` | only single cases by hand on 2026-12-29: names, folders, scopes, a second map that adds a name, a missing name, a wrong content type |
| `05-Browser-Platform/WebSocketAndSSE.js`, `12-Third-Party/jQuery.js` | by hand on 2026-12-29, every `// =>` comment compared | the same |
| `LongLists.js`, `LongTasks.js` and `ResourceLoading.js` in `08-Performance-and-Memory`, the other files marked `Node.js, browser` | run once by hand, only in Chrome | not tested |
| `10-Modules-and-Tooling/Module.js` | by hand on 2026-12-29 as a module, every `// =>` comment compared | the same |
| `10-Modules-and-Tooling/ImportAttributes.js` | by hand on 2026-12-29 as a module, every `// =>` comment compared | only JSON with and without the attribute by hand on 2026-12-29 |
| `12-Third-Party/Axios.js` | by hand on 2026-12-29, with axios 1.22.0 from the CDN and the public demo API | syntax-checked only, not run |
| `12-Third-Party/GoogleMap.js` | by hand on 2026-12-29, with a stand-in for the library and its answers, never with the real service | syntax-checked only, not run |

"By hand" means: with scripts that are not part of this repository. Real clicks and keys, for example Escape, Tab, a middle click or a dropped file, were tested in this way in all three browsers on 2026-12-29, a dropped file only in Chrome and Edge. No file was tested in Safari. Opened by yourself, some files call the public demo API `jsonplaceholder.typicode.com` and need an internet connection.

## For AI Assistants

The entry file is [ai/AGENTS.md](ai/AGENTS.md). It has no rules of its own: it maps topics to
files and names the labels an assistant must respect.

1. **Import the entry file into your project.** Claude Code, GitHub Copilot and Cursor can read a
   file named AGENTS.md. Claude Code reads AGENTS.md only when the folder and the folders above it
   have no CLAUDE.md; with a CLAUDE.md, import the file there. With the guide cloned next to your
   project, the import line in your CLAUDE.md is:

   ```
   @../JSGuide/ai/AGENTS.md
   ```

2. **Rules for UI5 code.** JSGuide has no numbered rules and no UI5 code. In a UI5 project, clone
   UIGuide next to it and also import `@../UIGuide/ai/AGENTS.md`, the compact form of the
   [UI development rules](https://github.com/serhatmercan/UIGuide/blob/master/docs/UI-Development-Rules.md).
3. **Point the assistant to a file by name** ("sort by a string
   field as in `02-Data-and-Collections/ArrayObject.js`").
   An example is a pattern to adapt, not code to paste.
4. **Guide conventions.** [CLAUDE.md](CLAUDE.md) in this repository holds them: folders and
   chapters, file names, label comments, variable prefixes and the form of result comments.

`ai/AGENTS.md` is generated by `tools/build_agents_map.py` from the tables in the folder READMEs
and the table under [Topics Covered](#topics-covered). After a change to one of them, regenerate
it; `python tools/build_agents_map.py --check` must pass.

[context7.json](context7.json) describes the guide and its conventions for Context7. The guide is
not indexed there yet.

## JavaScript Version

The repository primarily uses modern JavaScript (ES6+): `const` / `let`, arrow functions, template literals, destructuring, spread/rest, optional chaining, nullish coalescing, and `async` / `await`. The supported Node.js versions are 24 and 26. Some legacy patterns (`var`, `XMLHttpRequest`, prototype-style code) are intentionally kept for comparison and are noted as such in the code.

## Disclaimer

These examples are educational/reference material. Some snippets assume a specific runtime context (browser or Node.js) and may need small adaptations depending on where you run them.

## Contributing

This is primarily a personal learning repository, but suggestions and corrections are welcome via issues or pull requests.

## Related Guides

| Guide | Focus |
|---|---|
| [ABAPGuide](https://github.com/serhatmercan/ABAPGuide) | ABAP language and techniques, classic to modern |
| [CDSGuide](https://github.com/serhatmercan/CDSGuide) | ABAP CDS, structured route through both generations |
| [CDS-Cookbook](https://github.com/serhatmercan/CDS-Cookbook) | CDS and AMDP pattern library |
| [GWGuide](https://github.com/serhatmercan/GWGuide) | SAP Gateway: SEGW and OData V2 |
| [UIGuide](https://github.com/serhatmercan/UIGuide) | SAPUI5 and Fiori control and pattern reference |
| **JSGuide** (this repository) | JavaScript up to senior level: language, browser, Node.js, security, performance, testing |
| [PYGuide](https://github.com/serhatmercan/PYGuide) | Python reference with verified outputs |

## Author

**Serhat Mercan** — SAP BTP & AI Technical Lead | Generative AI for SAP | ABAP & SAP Fiori/UI5

- LinkedIn: [serhat-mercan](https://www.linkedin.com/in/serhat-mercan/)
- E-mail: serhatmercan94@gmail.com
- GitHub: [serhatmercan](https://github.com/serhatmercan)

## License

See [LICENSE](LICENSE).
