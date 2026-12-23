# JavaScript Guide

Personal Notes, Practical Examples & JavaScript Reference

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
```

The conventions are in [CLAUDE.md](CLAUDE.md).

## Topics Covered

| Folder | Covers | Files |
|---|---|---|
| [01-Language-Core](01-Language-Core/README.md) | values, conditions, loops, errors, scope, closures, `this` | [Definition.js](01-Language-Core/Definition.js), [Condition.js](01-Language-Core/Condition.js), [SwitchCase.js](01-Language-Core/SwitchCase.js), [Loop.js](01-Language-Core/Loop.js), [TryCatch.js](01-Language-Core/TryCatch.js), [Fundamentals.js](01-Language-Core/Fundamentals.js) |
| [02-Data-and-Collections](02-Data-and-Collections/README.md) | arrays, objects, `Map`, `Set`, strings, numbers, dates, regular expressions | [Array.js](02-Data-and-Collections/Array.js), [ArrayObject.js](02-Data-and-Collections/ArrayObject.js), [Object.js](02-Data-and-Collections/Object.js), [Map.js](02-Data-and-Collections/Map.js), [Set.js](02-Data-and-Collections/Set.js), [String.js](02-Data-and-Collections/String.js), [Math.js](02-Data-and-Collections/Math.js), [Date.js](02-Data-and-Collections/Date.js), [RegExp.js](02-Data-and-Collections/RegExp.js) |
| [03-Functions-and-Patterns](03-Functions-and-Patterns/README.md) | functions, classes, iterators, small patterns | [Function.js](03-Functions-and-Patterns/Function.js), [Arrow.js](03-Functions-and-Patterns/Arrow.js), [Class.js](03-Functions-and-Patterns/Class.js), [OOP.js](03-Functions-and-Patterns/OOP.js), [MetaProgramming.js](03-Functions-and-Patterns/MetaProgramming.js) |
| [04-Async-and-Concurrency](04-Async-and-Concurrency/README.md) | promises, `async` / `await`, timers | [Promise.js](04-Async-and-Concurrency/Promise.js), [Time.js](04-Async-and-Concurrency/Time.js) |
| [05-Browser-Platform](05-Browser-Platform/README.md) | DOM, events, storage, `fetch` | [DOM.js](05-Browser-Platform/DOM.js), [BOM.js](05-Browser-Platform/BOM.js), [Event.js](05-Browser-Platform/Event.js), [Storage.js](05-Browser-Platform/Storage.js), [AJAX.js](05-Browser-Platform/AJAX.js), [Http.js](05-Browser-Platform/Http.js) |
| 06-Node | processes, files, streams, HTTP servers, worker threads | *planned* |
| 07-Security | XSS, Content Security Policy, prototype pollution, CSRF, CORS | *planned* |
| 08-Performance-and-Memory | memory leaks, long tasks, layout, measuring | *planned* |
| 09-Testing | the Node.js test runner, mocks, test design | *planned* |
| [10-Modules-and-Tooling](10-Modules-and-Tooling/README.md) | ES modules, later CommonJS, packages and bundling | [Module.js](10-Modules-and-Tooling/Module.js) |
| 11-TypeScript-Interop | JSDoc types, type stripping, runtime validation | *planned* |
| [12-Third-Party](12-Third-Party/README.md) | Axios, jQuery, Google Maps *(third-party)* | [Axios.js](12-Third-Party/Axios.js), [jQuery.js](12-Third-Party/jQuery.js), [GoogleMap.js](12-Third-Party/GoogleMap.js) |

Folders marked *planned* do not exist yet.

## Learning Path

1. Start with `01-Language-Core`, `02-Data-and-Collections` and `03-Functions-and-Patterns`, in this order.
2. Continue with `04-Async-and-Concurrency` and `10-Modules-and-Tooling`; the later areas build on them.
3. Choose your platform: `05-Browser-Platform`, or `06-Node` *(planned)*.
4. Go deeper with `07-Security`, `08-Performance-and-Memory`, `09-Testing` and `11-TypeScript-Interop` *(all planned)*.
5. Use `12-Third-Party` only when a project already uses one of the libraries.

Experienced developers can skip the path and go to a folder directly.

## How to Use

Open a folder, find the file in its table, read the short comments above each example, and try running or modifying the snippets locally.

## Running Examples

| Folder | Node.js | Node.js, stops | Browser |
|---|---|---|---|
| `01-Language-Core` | `Definition.js`, `Condition.js`, `SwitchCase.js`, `Loop.js`, `Fundamentals.js` | `TryCatch.js` | — |
| `02-Data-and-Collections` | `Array.js`, `ArrayObject.js`, `Object.js`, `Map.js`, `Set.js`, `String.js`, `Math.js`, `Date.js`, `RegExp.js` | — | — |
| `03-Functions-and-Patterns` | `Function.js`, `Arrow.js`, `Class.js`, `OOP.js`, `MetaProgramming.js` | — | — |
| `04-Async-and-Concurrency` | — | `Time.js` | `Promise.js` |
| `05-Browser-Platform` | — | — | `DOM.js`, `BOM.js`, `Event.js`, `Storage.js`, `AJAX.js`, `Http.js` |
| `10-Modules-and-Tooling` | `Module.js` | — | — |
| `12-Third-Party` | — | — | `Axios.js`, `jQuery.js`, `GoogleMap.js` |

- The files in the first two columns were run with Node.js 24 and 26. Run one from the repository root: `node 02-Data-and-Collections/Array.js`.
- "Stops" is expected: `TryCatch.js` ends with an error that it throws on purpose, and `Time.js` calls `alert`, which exists only in a browser.
- The browser files need an HTML page with the elements they select. They were syntax-checked, not run as a whole.
- `Axios.js` and `jQuery.js` need their library, `AJAX.js` needs jQuery for its last example, and `GoogleMap.js` needs the Google Maps API and a key.
- `AJAX.js`, `Http.js` and `Axios.js` call the public demo API `jsonplaceholder.typicode.com` and need an internet connection.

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
| **JSGuide** (this repository) | Plain JavaScript and browser APIs |
| [PYGuide](https://github.com/serhatmercan/PYGuide) | Python reference with verified outputs |

## Author

**Serhat Mercan** — SAP BTP & AI Technical Lead | Generative AI for SAP | ABAP & SAP Fiori/UI5

- LinkedIn: [serhat-mercan](https://www.linkedin.com/in/serhat-mercan/)
- E-mail: serhatmercan94@gmail.com
- GitHub: [serhatmercan](https://github.com/serhatmercan)

## License

See [LICENSE](LICENSE).
