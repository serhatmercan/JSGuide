# JSGuide — entry file for AI assistants

JSGuide is a JavaScript reference for lookup: short examples, one topic per file, and chapters that explain the reasons. An example shows how a feature works; adapt it to the project, do not paste it.

Generated from the folder READMEs of JSGuide (https://github.com/serhatmercan/JSGuide) by `tools/build_agents_map.py`; do not edit by hand.

## 1 Rules

This file has no rules, and JSGuide has no numbered rules to cite; name the file instead (`02-Data-and-Collections/Array.js`). UI5 code follows the UI rules of UIGuide (https://github.com/serhatmercan/UIGuide); import UIGuide's `ai/AGENTS.md` next to this file and cite its rules by number (UI Rule 6.4).

## 2 Where to look

Each heading is a folder in the root of JSGuide; the lines below it are its files. In a project that imports this file, read them under `../JSGuide/` when the guide is cloned next to the project, or under https://github.com/serhatmercan/JSGuide/blob/master/. Brackets show the version to watch.

### 01-Language-Core

- `Definition.js`: `const` / `let` / `var`, destructuring, `typeof`
- `Condition.js`: nullish coalescing, ternary, `isNaN`, `Number.isNaN` and `Number.isFinite`, logical operators, double NOT
- `SwitchCase.js`: `switch`: strict comparison, fall-through, `default`, one scope for all cases, `switch (true)`
- `Loop.js`: `for`, `for...in`, `for...of`, `while`, `do...while`, labelled loops, `forEach`, `Object.hasOwn` [ES2022]
- `TryCatch.js`: error handling with `try` / `catch` / `finally`, `throw`
- `Fundamentals.js`: scope, hoisting, closures, `this`, prototype chain, equality, shallow vs deep copy, event loop, `WeakMap` / `WeakSet`
- `ScopeAndClosures.js`: block, function, module and global scope, hoisting, temporal dead zone, closures, loops with `var` and `let`, strict mode; chapter `ScopeAndClosures.md`
- `Coercion.js`: conversion to boolean, number and text, `+` and `-`, `==` step by step, `== null`, `<`, hints of `ToPrimitive`, `Object.is`; chapter `Coercion.md`
- `ErrorHandling.js`: where to catch, `cause`, traps of `finally`, `AggregateError`, `Error.isError`, errors in JSON and copies, stack [ES2026]; chapter `ErrorHandling.md`
- `ResourceManagement.js`: `using`, `await using`, closing order, `SuppressedError`, `DisposableStack`, `AsyncDisposableStack`, `move()`, Node.js objects, traps [ES2027, Node.js 24.5+]; chapter `ResourceManagement.md`
- `Destructuring.js`: objects and arrays, defaults only for `undefined`, nested patterns, computed names, rest, swap, `Map` entries, function parameters, the missing semicolon
- `Operators.js`: `??` against logical OR, logical assignment, optional chaining, precedence, `**`, bitwise operators and 32 bits, a line break after `return` [ES2021]
- `TemplateLiterals.js`: expressions, line breaks and indentation, tagged templates, `raw` and `String.raw`, the same list of texts at each call, invalid escapes

### 02-Data-and-Collections

- `Array.js`: add, remove, search, iterate, sort, copy and merge
- `ArrayObject.js`: arrays of objects: grouping, duplicates, mapping, sorting [ES2024]
- `Object.js`: destructuring, spread, optional chaining, `Object` static methods [ES2022]
- `Map.js`: `Map`: keys and their equality, order, changes in a loop, counting, grouping, merging, JSON; chapter `Map.md`
- `Set.js`: `Set`: removing duplicates, equality, `union`, `intersection`, `difference` and other set methods, JSON [ES2025]
- `String.js`: search, replace, split, slice, case conversion, padding
- `Math.js`: `Math` methods, parsing, rounding, random numbers
- `Date.js`: `Date` object, UTC and local time, formatting
- `RegExp.js`: regular expressions, common patterns
- `PropertyDescriptors.js`: `defineProperty`, assign against define, `freeze` and `seal`, strict errors, order of keys, `Object.create(null)`, copies with getters
- `ArrayNonMutating.js`: `toSorted`, `toReversed`, `toSpliced`, `with`, `at`, `findLast`, `flat`, `Object.groupBy`, `Map.groupBy`, holes [ES2024]
- `Sorting.js`: default order, comparators, several fields, stability, missing values, text with `Intl.Collator`, numbers in text, cost [ES2023]
- `Cloning.js`: assignment, spread, JSON, `structuredClone` and what each one loses, nested updates, when no copy is needed; chapter `Cloning.md`
- `JSON.js`: replacer and reviver, `toJSON`, dates, `BigInt`, large numbers, invalid input, `__proto__` as a key [ES2026]
- `Numbers.js`: `0.1 + 0.2`, tolerance, safe integers, `BigInt`, money, rounding, parsing, `NaN` and `-0`; chapter `Numbers.md`
- `Unicode.js`: code units, code points, graphemes, safe cutting, `normalize`, lone surrogates, case that changes the length [ES2024]; chapter `Unicode.md`
- `RegExpAdvanced.js`: named groups, lookaround, `matchAll`, sticky, `d` and `v` flag, `RegExp.escape`, modifiers, safe replacement text [ES2025]; chapter `RegExpAdvanced.md`
- `Intl.js`: numbers, currency, units, dates with a time zone, relative time, plurals, lists, names of codes, durations, missing languages, reuse of a formatter
- `Temporal.js`: plain and zoned types, `Instant`, `Duration`, clock changes, ambiguous local times, comparing, conversion from and to `Date` [ES2027, Node.js 26+]; chapter `Temporal.md`
- `TypedArrays.js`: `ArrayBuffer` and views, overflow, `subarray` and `slice`, `DataView` and byte order, resizable buffers, `transfer`, `Float16Array` [ES2025]

### 03-Functions-and-Patterns

- `Function.js`: `arguments`, rest and default parameters, recursion, `call` / `apply` / `bind`, IIFE
- `Arrow.js`: arrow function syntax and usage
- `Class.js`: `class`, constructors, getters and setters, static methods, inheritance, `instanceof`
- `OOP.js`: a small practical example (product list)
- `Symbols.js`: symbols as keys, description, registry, why they are not private, JSON and copies, well-known symbols, `WeakMap` keys [ES2023]
- `ThisBinding.js`: the four rules, their order, lost `this`, `bind`, arrow functions as class fields, listeners, top level; chapter `ThisBinding.md`
- `Prototypes.js`: lookup, shadowing, `Object.create`, what `class` adds, `super`, limits of `instanceof`, cost of `setPrototypeOf`; chapter `Prototypes.md`
- `ClassFeatures.js`: private members, brand check, static blocks, order of construction, `extends` for errors and arrays, mixins, composition [ES2022]; chapter `ClassFeatures.md`
- `HigherOrderFunctions.js`: `pipe`, currying, once, memoization with key and limit, promises in a cache, debounce and throttle with a clock; chapter `HigherOrderFunctions.md`
- `Iterators.js`: iterable and iterator protocol, `return()`, iterator helpers, `Iterator.from`, lazy and early end, single use, cost [ES2025]
- `Generators.js`: `yield`, `yield*`, values in both directions, `return()` and `throw()`, `finally`, endless sequences; the chapter also explains `Iterators.js`; chapter `Generators.md`
- `ProxyReflect.js`: traps, the receiver, validation, observing changes, invariants, private members and `Map` behind a proxy, cost; chapter `ProxyReflect.md`
- `DesignPatterns.js`: factory, strategy, observer, state, dependency injection, command with undo, each with the plain function; chapter `DesignPatterns.md`
- `Recursion.js`: base case, depth limit, no tail calls, own stack, trampoline, memoization, trees, cycles, deep copy, cost
- `FunctionDesign.js`: options object, defaults with `undefined` and `null`, required options, return values and errors, pure functions, `length`; chapter `FunctionDesign.md`

### 04-Async-and-Concurrency

- `AsyncErrors.js`: `try` / `catch` with `await`, `finally`, `cause`, loops, unhandled rejections; chapter `AsyncErrors.md`
- `AsyncIteration.js`: `for await...of`, async generators, cleanup, `Array.fromAsync`, `events.on`, timers [ES2026]; chapter `AsyncIteration.md`
- `Cancellation.js`: `AbortController`, `AbortSignal.timeout` / `any`, abortable functions, latest wins; chapter `Cancellation.md`
- `ConcurrencyLimits.js`: batches, worker pool, limiter (semaphore), mutex, errors in a pool, deadlock, retry with backoff; chapter `ConcurrencyLimits.md`
- `EventLoop.js`: order of tasks and microtasks, `await`, `queueMicrotask`, splitting long work; chapter `EventLoop.md`
- `Promise.js`: `Promise`, `async` / `await`, `Promise.all` / `allSettled` / `race`; for Node.js see `PromiseCombinators.js`
- `PromiseCombinators.js`: `Promise.all` / `allSettled` / `any` / `race`, `Promise.try`, `Promise.withResolvers` [ES2025]; chapter `PromiseCombinators.md`
- `SharedMemory.js`: copy, transfer or share with a worker, `SharedArrayBuffer`, `Atomics`, wait and notify, mutex [ES2024]; chapter `SharedMemory.md`
- `Time.js`: `setTimeout`, `setInterval` and how to clear them
- `WebStreams.js`: `ReadableStream`, `WritableStream`, `TransformStream`, backpressure, `pipeTo`, `tee`, text and gzip; chapter `WebStreams.md`

### 05-Browser-Platform

- `DOM.js`: selecting, creating and changing elements
- `BOM.js`: `window`, `screen`, `location`, `history`, `navigator`, clipboard, pop-ups, timers
- `Event.js`: `addEventListener`, `removeEventListener`, `onclick`
- `Storage.js`: `localStorage`, `sessionStorage`, cookies, first steps with IndexedDB
- `AJAX.js`: `XMLHttpRequest` (legacy), `fetch`
- `Http.js`: GET, POST and DELETE with `fetch`, error status, empty answer, no answer
- `EventModel.js`: bubbling and capture, `target`, `currentTarget`, delegation, `once`, `signal`, `passive`, `stopPropagation`, `CustomEvent`, `composed`; chapter `EventModel.md`
- `DOMUpdates.js`: `NodeList`, attribute and property, `dataset`, `<template>`, `DocumentFragment`, `replaceChildren`, `closest`, `cloneNode`, `moveBefore`, list by key
- `Observers.js`: `IntersectionObserver`, `ResizeObserver`, `MutationObserver`, `takeRecords`, `matchMedia`
- `Forms.js`: `FormData`, `submitter`, `requestSubmit`, validation, `setCustomValidity`, error messages for screen readers, `valueAsDate`, double submit
- `UIPrimitives.js`: `<dialog>`, `showModal`, focus, Escape, popover, `command`, `inert`, top layer, `startViewTransition` [popover, `requestClose`, `command`, `closedby`, view transitions]
- `WebComponents.js`: custom elements, life cycle, shadow DOM, slots, `::part`, events, focus, `ElementInternals`; chapter `WebComponents.md`
- `Navigation.js`: `URL`, `URLSearchParams`, `pushState`, `popstate`, hash, scroll position, `URLPattern`, routes, Navigation API, `intercept`, focus after a change [Navigation API, `URLPattern`]
- `FetchAdvanced.js`: error handling, `clone`, progress, `AbortSignal`, `credentials`, `mode`, `cache`, `redirect`, `keepalive`, `Headers`, `Request`, `FormData` [`keepalive`]; chapter `FetchAdvanced.md`
- `WebSocketAndSSE.js`: `EventSource`, `WebSocket`, reconnecting, close codes, heartbeat, `bufferedAmount`, binary data
- `ServiceWorker.js`: scope, install, activate, `skipWaiting`, cache strategies, offline page, update, removing one; chapter `ServiceWorker.md`
- `IndexedDB.js`: requests as promises, transactions, `onupgradeneeded`, indexes, `IDBKeyRange`, cursor, `durability`, quota, `persist`; chapter `IndexedDB.md`
- `Files.js`: `Blob`, `File`, `slice`, object URLs, download, drag and drop, preview, clipboard, `ClipboardItem`, OPFS, `FileReader` (legacy) [`createWritable`, `ClipboardItem.supports`]
- `PageLifecycle.js`: `visibilitychange`, `pagehide`, `pageshow`, back/forward cache, `sendBeacon`, `beforeunload`, `unload`, saving a draft; chapter `PageLifecycle.md`
- `WebWorkers.js`: `Worker`, `postMessage`, transfer, module workers, errors, `terminate`, `SharedWorker` [`SharedWorker`]; chapter `WebWorkers.md`
- `CrossContext.js`: `postMessage` with a check of `origin`, `MessageChannel`, `BroadcastChannel`, Web Locks, deadlock

### 06-Node

- `AsyncContext.js`: `AsyncLocalStorage`: a request ID without passing it on, the context in listeners and queues, `bind` and `snapshot`, `AsyncResource`, `enterWith` against `run` [`enterWith` experimental; `Promise.try`, ES2025]; chapter `AsyncContext.md`
- `Buffers.js`: encodings, wrong input without an error, a character cut in half, shared memory of `subarray` and `slice`, the pool, `alloc` against `allocUnsafe`, numbers and byte order [`allocUnsafe`, Node.js 24.11.1]
- `ChildProcess.js`: `execFile`, `exec` and the shell, `spawn` with streams, exit code and signal, output nobody reads, `env`, a time limit, `AbortSignal`, `fork` with messages, `spawnSync`
- `CommandLine.js`: `parseArgs` and its errors, stdin in a pipe, `readline`, stdout and stderr, exit code, `--env-file` and `loadEnvFile` [`--env-file` stable since 24.10]
- `Diagnostics.js`: `diagnostics_channel` and `TracingChannel`, built-in HTTP channels, the diagnostic report and the secrets in it, `debuglog`, warnings with a stack [`TracingChannel` experimental in 24, stable in 26; HTTP channels experimental]; chapter `Diagnostics.md`
- `EventEmitter.js`: order of listeners, `error` without a listener, async listeners and `captureRejections`, `once` as a promise, the warning about too many listeners, `EventTarget`
- `FileSystem.js`: error codes, `wx` instead of checking first, lost changes, replacing a file safely, file handles, lines, `glob`, file URLs and paths; chapter `FileSystem.md`
- `HttpClient.js`: connections that `http.Agent` reuses, limits per host, an answer nobody reads, `ECONNRESET` on a reused connection and when to repeat, time limits, differences from `fetch`
- `HttpServer.js`: routes, one place for errors, a body with a size limit, the timeouts, errors after the headers, slow clients and clients that leave, stopping without lost requests [`URL.parse`, `ReadableStream.from`, `duplex`]; chapter `HttpServer.md`
- `NodeEventLoop.js`: phases, `nextTick` against promises, `setImmediate`, a blocked loop and its delay, work in portions, utilization, the thread pool [`eventLoopUtilization`]; chapter `NodeEventLoop.md`
- `NodeStreams.js`: reading in portions, `pipeline`, `write()` that returns `false` and `drain`, errors with `pipe`, own transforms, characters and lines across chunks, a size limit, web streams; chapter `NodeStreams.md`
- `Process.js`: exit codes, `exitCode` against `exit()`, `beforeExit` and `exit`, `uncaughtException`, environment variables, graceful shutdown [top-level await]; chapter `Process.md`
- `Sqlite.js`: prepared statements, constraints and `STRICT`, transactions and `await`, types, `Date` and `BigInt`, calls that block the thread [`node:sqlite` release candidate; boolean parameters, Node.js 24.21]
- `WorkerThreads.js`: result, error and exit of a worker, copy and transfer, the buffer pool, a small worker pool, limits for time and memory, `cluster`; chapter `WorkerThreads.md`

### 07-Security

- `ContentSecurityPolicy.js`: policy header, nonces, hashes, `strict-dynamic`, report-only rollout, violation reports [CSP `report-to`]; chapter `ContentSecurityPolicy.md`
- `CORS.js`: origins, allowlist, preflight, credentials, wrong fixes, `Vary: Origin`, limits of CORS; chapter `CORS.md`
- `CSRF.js`: Fetch Metadata and origin check, signed token, JSON only, session cookie attributes; chapter `CSRF.md`
- `Framing.md`: clickjacking, `frame-ancestors`, `sandbox`, checks for `postMessage`, `window.opener` and the opener policy
- `Injection.js`: shell commands, program options, file paths, SQL placeholders, query objects, `eval`, `node:vm` [`node:sqlite`, Node.js 24.9]; chapter `Injection.md`
- `NodePermissions.js`: `--permission` and allowed paths, `process.permission`, audit mode, dropping a permission, links, workers and other limits [audit mode and `drop`, Node.js 24.20; `drop` experimental]; chapter `NodePermissions.md`
- `Passwords.js`: `scrypt`, `argon2`, stored parameters, new hash at the login, constant-time comparison, reset tokens [`crypto.argon2`, Node.js 24.7; top-level await]; chapter `Passwords.md`
- `PrototypePollution.js`: `__proto__` and `constructor` in merges and paths, safe lookups, `--disable-proto`, freezing; chapter `PrototypePollution.md`
- `RegExpDoS.js`: catastrophic backtracking, measuring growth, safe patterns, length limit, worker with a time limit [ES2025]; chapter `RegExpDoS.md`
- `SupplyChain.md`: lockfile and `npm ci`, install scripts, audit, provenance, Subresource Integrity, choosing a dependency [npm 12]
- `TokenStorage.md`: session cookie or web storage, `__Host-`, session ID or token, rotation, logout, passkeys
- `UrlValidation.js`: `URL.parse`, checks that fail, open redirect, SSRF: allowlist, redirects, private addresses with `net.BlockList` [`URL.parse`]; chapter `UrlValidation.md`
- `WebCrypto.js`: digest, HMAC, AES-GCM and its IV, HKDF, PBKDF2, non-extractable keys, Ed25519 [Ed25519, top-level await; `InvalidAccessError`, Node.js 24.18]; chapter `WebCrypto.md`
- `XSS.js`: sinks, escaping per context, safe URLs, JSON in a page, Sanitizer API, Trusted Types [Trusted Types, Sanitizer API]; chapter `XSS.md`

### 08-Performance-and-Memory

- `Benchmarking.js`: warm-up, work that the engine removes, order of the candidates, one process per candidate, variance, coarse clock, a good helper, `timerify`; chapter `Benchmarking.md`
- `Complexity.js`: growth with 4 times the data, hidden loops, `Set` and `Map` as an index, spread in `reduce`, `shift`, binary search; chapter `Complexity.md`
- `EngineBasics.md`: hidden classes, `delete` and dictionary mode, kinds of arrays, many shapes at one place, optimizing and falling back [V8 details, Node.js 24 and 26]
- `HttpCaching.js`: `Cache-Control` per kind of response, hashed file names, `ETag` and 304, `Vary`, `no-cache` against `no-store` [`immutable`]; chapter `HttpCaching.md`
- `LayoutThrashing.js`: forced layout, reading before writing, a queue per picture, `transform`, `contain`; chapter `LayoutThrashing.md`
- `LongLists.js`: rows in portions, `content-visibility` on groups, virtual rows, and what they break: search, focus, screen readers [`content-visibility`]; chapter `LongLists.md`
- `LongTasks.js`: work in portions with a time budget, `scheduler.yield` with a fallback, cancelling, observers for long tasks, frames and interactions [`scheduler`, Long Tasks, Event Timing]; chapter `LongTasks.md`
- `Measuring.js`: `performance.now`, async work, percentiles, cold run, marks and measures, `PerformanceObserver`; chapter `Measuring.md`
- `MemoryLeaks.js`: what keeps an object alive: closures, listeners, timers, caches; LRU cache, buffers, heap limit [listeners with a signal, Node.js 24.22]; chapter `MemoryLeaks.md`
- `Profiling.md`: which tool for which question: CPU profile, heap snapshots, garbage collection trace, DevTools
- `ResourceLoading.js`: order of scripts, `import()` on demand and on intent, `preload`, `fetchPriority`, lazy pictures, speculation rules [`fetchPriority`; speculation rules and `prefetch`, limited]; chapter `ResourceLoading.md`
- `WeakReferences.js`: `WeakMap` for extra data, `WeakSet`, `WeakRef` cache, `FinalizationRegistry`, clean-up that must happen [ES2021]; chapter `WeakReferences.md`
- `WebVitals.md`: LCP, INP and CLS, the 75th percentile, field and lab data, which change helps which value

### 09-Testing

- `TestDesign.md`: what is worth a test, behaviour instead of steps, names, one reason to fail, values at the limits, kinds of tests and their price, stub, spy, fake and mock, deleting a test
- `NodeTest.js`: `test`, `describe`, hooks and their order, subtests, `skip`, `todo`, `only`, name filter, files as processes, time limits, exit codes, `run()`, a known bug [`await test()`, Node.js 24.3]; chapter `NodeTest.md`
- `Assertions.js`: strict against loose, `equal`, `deepEqual`, `partialDeepStrictEqual`, prototypes, `NaN` and `-0`, `throws` and `rejects` with a check, `match`, own messages, snapshots
- `Mocking.js`: injecting first, `mock.fn`, `mock.method`, who restores what, the clock and `Date`, `fetch`, `mock.property`, `mock.module`, the same checks for fake and real part [`mock.property()`, Node.js 24.3]; chapter `Mocking.md`
- `AsyncTesting.js`: forgotten `await`, `t.plan`, events with a time limit, `t.waitFor`, `t.signal`, cancellation, the clock with promises, order without sleeping, open servers, `--test-force-exit` [`await test()`, Node.js 24.3]
- `UnstableTests.js`: order, random values, dates, time zone, language, fixed waits, folder names, ports, repeating until green; chapter `UnstableTests.md`
- `IntegrationTests.js`: own server on port 0, wrong answers on purpose, no foreign network, a folder for each test, test data, SQLite in memory, rollback after each test, a program in a second process [`await test()`, Node.js 24.3; `node:sqlite` release candidate]
- `Coverage.js`: lines, branches and functions, files that no test imports, thresholds, comments that hide code, 100 % without a check, testing the tests by hand [coverage is experimental]; chapter `Coverage.md`
- `PropertyTesting.js`: rules instead of single values, a generator with seed and borders, a smaller failing input, comparing with a simple version, traps
- `BrowserTesting.md`: what needs a real browser, a simulated DOM measured, a click from a script against a real one, finding elements as a user does, waiting for a state, more than one browser, end-to-end tests
- `LegacyTests.js`: old code without tests: writing down what it does today, control over clock, network and globals, testing the tests, cutting, repairing one old error; chapter `LegacyTests.md`

### 10-Modules-and-Tooling

- `Module.js`: short syntax: named, renamed, namespace and default `import` and `export`, `import()`, `globalThis` [ES2020]
- `ESModules.js`: live bindings, order, cycles, one instance per address, barrel files, `import()` that fails, `import.meta`, top-level `await` [top-level `await`; `import.meta.main`, Node.js 24.2]; chapter `ESModules.md`
- `CommonJS.cjs`: `require`, `module.exports`, cache, cycles, `require()` of an ES module, named imports from CommonJS, `createRequire`, a package in both forms; chapter `CommonJS.md`
- `PackageJSON.js`: `type` and file endings, `exports`, conditions, `imports` with `#`, self-reference, `engines`, `node --run`; chapter `PackageJSON.md`
- `ImportMaps.js`: names for modules in a page without a build, folders, `scopes`, a second map, `integrity`, wrong content type, limits [multiple import maps; `integrity` in a map]
- `Dependencies.md`: semver ranges, four kinds of dependencies, lock file, `npm install` and `npm ci`, duplicates, `overrides`, updates, choosing a package [npm 12]
- `Bundling.md`: when a build pays off, tree shaking and what stops it, `sideEffects`, code splitting, hashed names, minified names, targets, libraries [Rollup 5.2.1, esbuild 0.28.2]
- `ImportAttributes.js`: JSON modules `with { type: "json" }`, why the attribute is a must, one shared object, wrong type, against `JSON.parse()` and `fetch()`, state of CSS and text modules and `import defer` [JSON modules, ES2025]
- `SourceMaps.js`: what a map contains, `findEntry()`, `findSourceMap()`, `--enable-source-maps`, hidden maps, `sourcesContent`
- `CodeQuality.md`: linter, formatter and what neither sees, few rules with a reason, disabling a rule, an old project, order in the pipeline [ESLint 10.17.0, Prettier 3.10.3]
- `Workspaces.md`: several packages in one repository, links, one lock file, imports that are not declared, own names and the public registry, scripts and their order [npm 11.6]
- `Publishing.md`: what gets into a package, breaking changes that are often missed, pre-releases and tags, deprecating, limits of unpublish, a list before a release [npm 11.6]

### 11-TypeScript-Interop

- `TypeStripping.ts`: what Node.js removes, no type check, line and column, `private`, syntax that does not run and what to write instead, imports with `.ts`, `import type`, `tsconfig.json`, packages [stable since Node.js 24.12]; chapter `TypeStripping.md`
- `RuntimeValidation.js`: a small validator, JSON, unknown fields and `__proto__`, `NaN`, empty text, forms, environment variables by name, useful messages, one check at the border; chapter `RuntimeValidation.md`
- `JsDocTypes.js`: `@ts-check`, `@param`, `@typedef`, `@import`, `@template`, `@satisfies` against `@type`, fixed values without `@enum`, casts, empty lists [TypeScript 7]; chapter `JsDocTypes.md`
- `Narrowing.ts`: `unknown` against `any`, `typeof`, `in`, unions with a kind, `never` for a forgotten case, guards that lie, `as` and `!`, callbacks, what strict finds [TypeScript 7]; chapter `Narrowing.md`
- `Declarations.md`: what a `.d.ts` is, making it from JSDoc, `types` in `exports`, `.d.mts` and `.d.cts`, a declaration that lies, `@types`, what gets into the package [TypeScript 7]
- `Migration.md`: from JavaScript to TypeScript in small steps: check, JSDoc, renaming file by file, strict options in order, counting `@ts-expect-error`, when not to migrate [TypeScript 7]

### 12-Third-Party

- `Axios.js`: HTTP requests with the Axios library *(third-party)*
- `jQuery.js`: jQuery selectors, DOM manipulation and `$.ajax` *(third-party)*
- `GoogleMap.js`: Google Maps JavaScript API example *(third-party)*

## 3 Labels to respect

- Browser files need a page, and some also a library; do not run them in Node.js: `04-Async-and-Concurrency/Promise.js`, `05-Browser-Platform/DOM.js`, `05-Browser-Platform/BOM.js`, `05-Browser-Platform/Event.js`, `05-Browser-Platform/Storage.js`, `05-Browser-Platform/AJAX.js`, `05-Browser-Platform/Http.js`, `05-Browser-Platform/EventModel.js`, `05-Browser-Platform/DOMUpdates.js`, `05-Browser-Platform/Observers.js`, `05-Browser-Platform/Forms.js`, `05-Browser-Platform/UIPrimitives.js`, `05-Browser-Platform/WebComponents.js`, `05-Browser-Platform/Navigation.js`, `05-Browser-Platform/FetchAdvanced.js`, `05-Browser-Platform/WebSocketAndSSE.js`, `05-Browser-Platform/ServiceWorker.js`, `05-Browser-Platform/IndexedDB.js`, `05-Browser-Platform/Files.js`, `05-Browser-Platform/PageLifecycle.js`, `05-Browser-Platform/WebWorkers.js`, `05-Browser-Platform/CrossContext.js`, `07-Security/XSS.js`, `08-Performance-and-Memory/LayoutThrashing.js`, `08-Performance-and-Memory/LongLists.js`, `08-Performance-and-Memory/LongTasks.js`, `08-Performance-and-Memory/ResourceLoading.js`, `10-Modules-and-Tooling/ImportMaps.js`, `12-Third-Party/Axios.js`, `12-Third-Party/jQuery.js`, `12-Third-Party/GoogleMap.js`.
- `Node.js, browser` files run in both: `02-Data-and-Collections/Intl.js`, `02-Data-and-Collections/Temporal.js`, `04-Async-and-Concurrency/Cancellation.js`, `04-Async-and-Concurrency/EventLoop.js`, `04-Async-and-Concurrency/WebStreams.js`, `07-Security/WebCrypto.js`, `08-Performance-and-Memory/Measuring.js`, `10-Modules-and-Tooling/Module.js`, `10-Modules-and-Tooling/ImportAttributes.js`.
- Files that stop in Node.js as expected, which is not a defect to fix: `01-Language-Core/TryCatch.js`, `04-Async-and-Concurrency/Time.js`. Their `// STOPS IN NODE.JS:` line names the error.
- All other examples run to the end with Node.js 24 and 26, unless their first line names a newer version.
- `VERSION-DEPENDENT`: the first line of a file, or a note in a chapter, names the edition, the Node.js version and the browser support. Check them against the target before you use the feature.
- Chapters are the `.md` files next to the examples. Read the chapter before you choose between alternatives; it explains trade-offs and links its sources.
- `// NOTE:` explains a trap or a fix that is not obvious. Read it before you reuse the lines below it.
- `// => <value>` is the result of the statement. Results marked `e.g.` are samples and differ between runs or machines.
- Third-party libraries, not plain JavaScript: everything in `12-Third-Party`. Use them only if the project already does.
- Legacy patterns are kept on purpose for comparison: `XMLHttpRequest` in `AJAX.js`, `$.ajax` in `jQuery.js`, `substr` in `String.js`, `var` in `Definition.js` and `Fundamentals.js`. Do not modernize them; in new code use `fetch`, `slice`, `const` and `let`.
- Demo endpoints (`jsonplaceholder.typicode.com`), service paths, keys (`"xxx"`) and names are placeholders. Replace them with values of the project.
