# JSGuide — entry file for AI assistants

JSGuide is a JavaScript reference for lookup: short examples, one topic per file, and chapters that explain the reasons. An example shows how a feature works; adapt it to the project, do not paste it.

Generated from the folder READMEs of JSGuide (https://github.com/serhatmercan/JSGuide) by `tools/build_agents_map.py`; do not edit by hand.

## 1 Rules

This file has no rules, and JSGuide has no numbered rules to cite; name the file instead (`02-Data-and-Collections/Array.js`). UI5 code follows the UI rules of UIGuide (https://github.com/serhatmercan/UIGuide); import UIGuide's `ai/AGENTS.md` next to this file and cite its rules by number (UI Rule 6.4).

## 2 Where to look

Each heading is a folder in the root of JSGuide. Below it stand its topics in one line, then its files. Choose the folder and the file by name. If the name does not tell enough, open the `README.md` of that folder: its table says what each file covers. In a project that imports this file, read them under `../JSGuide/` when the guide is cloned next to the project, or under https://github.com/serhatmercan/JSGuide/blob/master/.

Marks:

- `B`: needs a browser page, and in `12-Third-Party` also the library. Do not run it in Node.js.
- `NB`: runs in Node.js and in the browser.
- `stops`: stops in Node.js as expected, which is not a defect to fix. Its `// STOPS IN NODE.JS:` line names the error.
- `+ch`: a chapter with the same name and the ending `.md` explains the reasons.
- Brackets: the version or feature to watch.

### 01-Language-Core

values, conditions, loops, error handling, scope, closures, strict mode, `this`, type coercion, resource management, destructuring, operators, template literals

- `Definition.js`
- `Condition.js`
- `SwitchCase.js`
- `Loop.js` [ES2022]
- `TryCatch.js` stops
- `Fundamentals.js`
- `ScopeAndClosures.js` +ch
- `Coercion.js` +ch
- `ErrorHandling.js` +ch [ES2026]
- `ResourceManagement.js` +ch [ES2027, Node.js 24.5+]
- `Destructuring.js`
- `Operators.js` [ES2021]
- `TemplateLiterals.js`

### 02-Data-and-Collections

arrays, objects, `Map`, `Set`, strings, numbers, dates, regular expressions, property descriptors, copying array methods, sorting, cloning, JSON, floating point and `BigInt`, Unicode, advanced patterns, `Intl`, `Temporal`, typed arrays

- `Array.js`
- `ArrayObject.js` [ES2024]
- `Object.js` [ES2022]
- `Map.js` +ch
- `Set.js` [ES2025]
- `String.js`
- `Math.js`
- `Date.js`
- `RegExp.js`
- `PropertyDescriptors.js`
- `ArrayNonMutating.js` [ES2024]
- `Sorting.js` [ES2023]
- `Cloning.js` +ch
- `JSON.js` [ES2026]
- `Numbers.js` +ch
- `Unicode.js` +ch [ES2024]
- `RegExpAdvanced.js` +ch [ES2025]
- `Intl.js` NB
- `Temporal.js` NB +ch [ES2027, Node.js 26+]
- `TypedArrays.js` [ES2025]

### 03-Functions-and-Patterns

functions, `this`, prototypes, classes, private members, memoization, debounce and throttle, symbols, iterators, generators, proxies, design patterns, recursion, function design

- `Function.js`
- `Arrow.js`
- `Class.js`
- `OOP.js`
- `Symbols.js` [ES2023]
- `ThisBinding.js` +ch
- `Prototypes.js` +ch
- `ClassFeatures.js` +ch [ES2022]
- `HigherOrderFunctions.js` +ch
- `Iterators.js` [ES2025]
- `Generators.js` +ch
- `ProxyReflect.js` +ch
- `DesignPatterns.js` +ch
- `Recursion.js`
- `FunctionDesign.js` +ch

### 04-Async-and-Concurrency

event loop, promises and combinators, `async` / `await`, errors, cancellation, concurrency limits, retries with backoff, async iteration, web streams, shared memory, timers

- `AsyncErrors.js` +ch
- `AsyncIteration.js` +ch [ES2026]
- `Cancellation.js` NB +ch
- `ConcurrencyLimits.js` +ch
- `EventLoop.js` NB +ch
- `Promise.js` B
- `PromiseCombinators.js` +ch [ES2025]
- `SharedMemory.js` +ch [ES2024]
- `Time.js` stops
- `WebStreams.js` NB +ch

### 05-Browser-Platform

DOM, events and delegation, observers, storage, `fetch` and its options, page lifecycle, workers, messages and locks between tabs, service workers, live connections, web components, a database, files, forms, changing the page, routes, dialogs

- `DOM.js` B
- `BOM.js` B
- `Event.js` B
- `Storage.js` B
- `AJAX.js` B
- `Http.js` B
- `EventModel.js` B +ch
- `DOMUpdates.js` B
- `Observers.js` B
- `Forms.js` B
- `UIPrimitives.js` B [popover, `requestClose`, `command`, `closedby`, view transitions]
- `WebComponents.js` B +ch
- `Navigation.js` B [Navigation API, `URLPattern`]
- `FetchAdvanced.js` B +ch [`keepalive`]
- `WebSocketAndSSE.js` B
- `ServiceWorker.js` B +ch
- `IndexedDB.js` B +ch
- `Files.js` B [`createWritable`, `ClipboardItem.supports`]
- `PageLifecycle.js` B +ch
- `WebWorkers.js` B +ch [`SharedWorker`]
- `CrossContext.js` B

### 06-Node

processes, events, the event loop, files, streams, buffers, HTTP servers, HTTP clients, worker threads, child processes, SQLite, command line, request context, diagnostics

- `AsyncContext.js` +ch [`enterWith` experimental; `Promise.try`, ES2025]
- `Buffers.js` [`allocUnsafe`, Node.js 24.11.1]
- `ChildProcess.js`
- `CommandLine.js` [`--env-file` stable since 24.10]
- `Diagnostics.js` +ch [`TracingChannel` experimental in 24, stable in 26; HTTP channels experimental]
- `EventEmitter.js`
- `FileSystem.js` +ch
- `HttpClient.js`
- `HttpServer.js` +ch [`URL.parse`, `ReadableStream.from`, `duplex`]
- `NodeEventLoop.js` +ch [`eventLoopUtilization`]
- `NodeStreams.js` +ch
- `Process.js` +ch [top-level await]
- `Sqlite.js` [`node:sqlite` release candidate; boolean parameters, Node.js 24.21]
- `WorkerThreads.js` +ch

### 07-Security

cross-site scripting, Content Security Policy, framing, CORS, CSRF, token storage, prototype pollution, injection, URL validation, slow regular expressions, passwords, supply chain, Web Crypto, Node.js permissions

- `ContentSecurityPolicy.js` +ch [CSP `report-to`]
- `CORS.js` +ch
- `CSRF.js` +ch
- `Framing.md`
- `Injection.js` +ch [`node:sqlite`, Node.js 24.9]
- `NodePermissions.js` +ch [audit mode and `drop`, Node.js 24.20; `drop` experimental]
- `Passwords.js` +ch [`crypto.argon2`, Node.js 24.7; top-level await]
- `PrototypePollution.js` +ch
- `RegExpDoS.js` +ch [ES2025]
- `SupplyChain.md` [npm 12]
- `TokenStorage.md`
- `UrlValidation.js` +ch [`URL.parse`]
- `WebCrypto.js` NB +ch [Ed25519, top-level await; `InvalidAccessError`, Node.js 24.18]
- `XSS.js` B +ch [Trusted Types, Sanitizer API]

### 08-Performance-and-Memory

measuring, benchmarking, profiling, engine basics, memory leaks, weak references, long tasks, layout, Web Vitals, HTTP caching, resource loading, long lists, complexity

- `Benchmarking.js` +ch
- `Complexity.js` +ch
- `EngineBasics.md` [V8 details, Node.js 24 and 26]
- `HttpCaching.js` +ch [`immutable`]
- `LayoutThrashing.js` B +ch
- `LongLists.js` B +ch [`content-visibility`]
- `LongTasks.js` B +ch [`scheduler`, Long Tasks, Event Timing]
- `Measuring.js` NB +ch
- `MemoryLeaks.js` +ch [listeners with a signal, Node.js 24.22]
- `Profiling.md`
- `ResourceLoading.js` B +ch [`fetchPriority`; speculation rules and `prefetch`, limited]
- `WeakReferences.js` +ch [ES2021]
- `WebVitals.md`

### 09-Testing

test design, the test runner of Node.js, assertions and snapshots, mocks, async tests, unstable tests, tests with server, files and database, coverage, property tests, tests in a browser, old code without tests

- `TestDesign.md`
- `NodeTest.js` +ch [`await test()`, Node.js 24.3]
- `Assertions.js`
- `Mocking.js` +ch [`mock.property()`, Node.js 24.3]
- `AsyncTesting.js` [`await test()`, Node.js 24.3]
- `UnstableTests.js` +ch
- `IntegrationTests.js` [`await test()`, Node.js 24.3; `node:sqlite` release candidate]
- `Coverage.js` +ch [coverage is experimental]
- `PropertyTesting.js`
- `BrowserTesting.md`
- `LegacyTests.js` +ch

### 10-Modules-and-Tooling

ES modules, live bindings, cycles, `import()`, CommonJS, `package.json` with `exports` and `imports`, import maps, dependencies and the lock file, bundling, import attributes, source maps, code quality, workspaces, publishing

- `Module.js` NB [ES2020]
- `ESModules.js` +ch [top-level `await`; `import.meta.main`, Node.js 24.2]
- `CommonJS.cjs` +ch
- `PackageJSON.js` +ch
- `ImportMaps.js` B [multiple import maps; `integrity` in a map]
- `Dependencies.md` [npm 12]
- `Bundling.md` [Rollup 5.2.1, esbuild 0.28.2]
- `ImportAttributes.js` NB [JSON modules, ES2025]
- `SourceMaps.js`
- `CodeQuality.md` [ESLint 10.17.0, Prettier 3.10.3]
- `Workspaces.md` [npm 11.6]
- `Publishing.md` [npm 11.6]

### 11-TypeScript-Interop

running `.ts` files in Node.js, checking data from outside, types in comments, narrowing and `unknown`, types for a package, moving a project to TypeScript

- `TypeStripping.ts` +ch [stable since Node.js 24.12]
- `RuntimeValidation.js` +ch
- `JsDocTypes.js` +ch [TypeScript 7]
- `Narrowing.ts` +ch [TypeScript 7]
- `Declarations.md` [TypeScript 7]
- `Migration.md` [TypeScript 7]

### 12-Third-Party

Axios, jQuery, Google Maps *(third-party)*

- `Axios.js` B
- `jQuery.js` B
- `GoogleMap.js` B

## 3 Labels to respect

- Examples without the mark `B` or `stops` run to the end with Node.js 24 and 26, unless their first line names a newer version.
- `VERSION-DEPENDENT`: the first line of a file, or a note in a chapter, names the edition, the Node.js version and the browser support. Check them against the target before you use the feature.
- Chapters are the `.md` files next to the examples. Read the chapter before you choose between alternatives; it explains trade-offs and links its sources.
- `// NOTE:` explains a trap or a fix that is not obvious. Read it before you reuse the lines below it.
- `// => <value>` is the result of the statement. Results marked `e.g.` are samples and differ between runs or machines.
- Third-party libraries, not plain JavaScript: everything in `12-Third-Party`. Use them only if the project already does.
- Legacy patterns are kept on purpose for comparison: `XMLHttpRequest` in `AJAX.js`, `$.ajax` in `jQuery.js`, `substr` in `String.js`, `var` in `Definition.js`, `Fundamentals.js`, `ScopeAndClosures.js` and `LegacyTests.js`. Do not modernize them; in new code use `fetch`, `slice`, `const` and `let`.
- Demo endpoints (`jsonplaceholder.typicode.com`), service paths, keys (`"xxx"`) and names are placeholders. Replace them with values of the project.
