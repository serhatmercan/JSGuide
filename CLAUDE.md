# CLAUDE.md — JSGuide

Coding rules: follow the existing examples. JSGuide has no numbered rules,
on purpose: it is a collection of lookup snippets and short chapters, so do
not add a rules file. UI5 code follows UIGuide's docs/UI-Development-Rules.md
(https://github.com/serhatmercan/UIGuide/blob/master/docs/UI-Development-Rules.md).

## Purpose and scope
- Personal, example-driven JavaScript reference up to senior level: short
  snippets, one topic per file, plus a chapter where the reasons matter. A
  reference, not a runnable project; add no `package.json`, build, linter
  config or test setup. The exceptions are the two example runners in `tools/`.
  A `package.json` as text inside an example, which writes it into a temporary
  folder, is allowed.
- Covers the language, browser APIs, Node.js, security, performance,
  testing, modules and interop with TypeScript. Third-party libraries and
  APIs (Axios, jQuery, Google Maps) are marked *(third-party)*. UI5-specific
  code belongs in UIGuide (https://github.com/serhatmercan/UIGuide); do not
  add new UI5 code here.
- Supported Node.js versions: 24 and 26. Run every Node.js example with both.
- Legacy patterns (`var`, `XMLHttpRequest`, prototype-style code) are kept
  for comparison: never modernize or delete them for style.
- Fix only deterministic defects (syntax errors, wrong results in comments,
  wrong API names); explain a non-obvious fix with a `// NOTE:` comment.

## Structure
- Topic files sit in numbered area folders `NN-Title-Words/`: `01` language
  core, `02` data, `03` functions, `04` async, `05` browser, `06` Node.js,
  `07` security, `08` performance, `09` testing, `10` modules, `11`
  TypeScript, `12` third-party. No subfolders. Create a folder with its
  first topic. The only other folders are `ai/` (entry file for AI
  assistants) and `tools/` (its generator and the two example runners, Python
  standard library plus Node.js scripts without packages).
- Each folder has a `README.md`: title `# NN — Title` (em dash), one
  sentence (folder 05 also names the order of its rows), then the table
  `File | Covers | Runs in | Version | Chapter`, the only table in the file.
  "Runs in" is exactly `Node.js`, `Node.js, stops`, `Browser` or
  `Node.js, browser` (checked in both). `—` marks an empty cell. A topic with
  only a chapter has `[Topic.md](Topic.md)` under File and `—` under Runs in
  and Chapter.
- File names are `PascalCase.js` named after the topic (`ArrayObject.js`);
  acronyms stay upper case (`DOM.js`, `AJAX.js`); `jQuery.js` keeps the
  library's own spelling.
- New files are `.js`, with `import` and `export` where they need modules;
  Node.js detects the syntax. Use `.cjs` only to show CommonJS and `.ts` only
  in `11`.
- A chapter `Topic.md` has the name of its example file and exists only where
  the why matters. A topic without a runnable example has only a chapter.
  60 to 150 lines, sections in this order: `## What it is`,
  `## When to use it`, `## How it works`, `## Trade-offs`,
  `## Common mistakes`, `## Performance` (only if measured), `## Version`,
  `## Sources`, `## Related files`. Code blocks stay short.
- A new file gets a row in its folder README only. The root README lists no
  files: its table "Topics Covered" has the number of rows per folder, which
  changes with the row and is checked by the generator. A folder's first topic
  replaces its *planned* row. Example, chapter, row and count go into one
  commit.
- `ai/AGENTS.md` is generated from the folder READMEs by
  `tools/build_agents_map.py`; never edit it by hand. Its fixed text (rules,
  labels) lives in the script. Before a commit that touches a folder README or
  "Topics Covered", adds, moves or removes a topic file, or changes the
  script, regenerate it;
  `python tools/build_agents_map.py --check` must pass.
- `ai/AGENTS.md` stays short, because it is loaded in every session of a project
  that imports it. It holds for each folder its topics ("Covers" in "Topics
  Covered") and one line per file: the name, the marks `B` (browser), `NB`
  (both), `stops` and `+ch` (chapter), and the version. "Covers" of the folder
  README is not in it. So a topic that nobody would guess from a file name
  belongs into "Topics Covered".
- The generator also compares the numbers under "At a glance" in the root README
  (example files, chapters, files per runtime). A wrong number stops the normal
  build too, not only `--check`. After adding a file: correct the root README
  numbers first, regenerate, enter the size of `ai/AGENTS.md` that the build
  prints, then run `--check`.
- Move files with `git mv` in a commit without edits.
- A file is a flat list of independent examples, each introduced by a
  Title Case label comment: `// Set Time Out w/ Timer`. Collection files
  prefix the subject: `// Array: Find Index`. Keep `w/` and `w/out`.
  Upper-case group labels (`// WINDOW`, `// METHODS`) and the
  `// =====` banners in `Fundamentals.js` stay as they are.

## Code examples
- Keep each file's indentation; new files use 4 spaces (the most common
  style). Double quotes and semicolons.
- Hungarian-style prefixes: `s` string, `i` integer, `f` float, `b`
  boolean, `o` object, `a` array, `x` mixed or unknown; errors `oError`,
  events `oEvent`. Functions are camelCase verbs (`fetchPosts`,
  `getProduct`). Classes and own object keys are PascalCase (`ID`,
  `FirstName`); keys required by an external API keep its spelling.
- Show a result as a trailing comment `// => <value>`, aligned within a
  block of similar lines.
- A longer result (a JSON response) follows as a `/* */` block under
  `// => Response Text`. Required HTML is shown as a comment
  (`// <div id="map"></div>`) or a `/* */` block above the code using it.
- Use public demo endpoints (`jsonplaceholder.typicode.com`) and
  placeholders for keys (`const GOOGLE_API_KEY = "xxx";`); never a real
  key, internal URL or real service path.

## Example runner
- `python tools/run_examples.py` runs every file whose "Runs in" is not
  Browser and compares its `// =>` comments with the real results. It must
  pass with Node.js 24 and 26 before a commit that touches such a file. Set
  `JSGUIDE_NODE` to the binaries, separated like PATH; never write a machine
  path into the repository.
- The runner compares only comments with an arrow, and a comment that it does
  not reach fails. Write the text after `// => ` in one of these forms:
  - `<value>`: the value of the statement or of the declared variable, or
    what the statement prints, also later in a callback. A promise is
    compared once it is settled.
  - `<value> (<explanation>)`: the last part in parentheses is not compared.
  - `aData = <value>, sName = <value>`: variables after the statement. Use it
    after a destructuring declaration.
  - `J o h n` or `John, Anna`: all results of a statement that runs or prints
    several times, in order.
  - `// => <label>` on its own line and a `/* */` block below it: the block is
    the result of the statement above.
  - `e.g. <value>` anywhere in the text: a sample, not compared. Use it only
    for dates, time zones, locales, random numbers, timings and counts that
    depend on threads or timing (a race between workers).
  - `Chrome and Edge 159: <value>; Firefox 162: <value>`, only in Browser files:
    the result differs between browsers, and each part is compared in its own
    browser. Use it when the difference is stable, so when each browser gives
    the same value in every run, and name the versions tested. `e.g.` would hide
    such a difference; keep it for values that change from run to run.
- Text that is not a result gets a comment without an arrow.
- The runner sets the time zone to UTC. Use a fixed date, or mark a sample.
- A `Node.js, stops` file names its error in one line at the top:
  `// STOPS IN NODE.JS: ReferenceError: alert is not defined`.
- In a file whose first line says `Node.js 26+` or `Node.js 24.5+`, older
  versions are skipped.

## Tests in examples (folder 09)
- A test that must fail never stands directly in an example file: it would set the exit code of the whole file.
  Write it as text for the helper `runTests()`, which starts `node --test` in a temporary folder and returns
  `ok: adds, not ok: rounds, exit code 1`. A test that passes may stand in the file.
- The helper gives the second process `env: {}` and a time limit (`timeout`). A test that never ends also gets
  `--test-timeout`. The text of a test contains no `// =>`.
- Every file has its own copy of the helper, like `runFiles()` in `10`, so that it can be read and run alone.
  Keep the copies identical.

## Type errors in examples (folder 11)
- The line above an expected type error is `// @ts-expect-error TS2322 (a text is not a number)`: the code of the
  error, then the reason in parentheses. No arrow: the runner compares only what Node.js does with the line.
- Before a commit, check every `.ts` file and every file with `// @ts-check` with `tsc` outside of the repository, with
  the options in `TypeStripping.md`: with the comments no error, without them exactly the named errors. The chapter
  names the TypeScript version under `## Version`.

## Browser example runner
- `python tools/run_browser_examples.py` does the same in Chrome and Edge for
  the browser files listed under `PAGES` in `tools/browser_pages.mjs`. It must
  pass in both before a commit that touches such a file. `JSGUIDE_BROWSERS` can
  list other browser binaries; never write a machine path into the repository.
- A new browser file gets an entry under `PAGES`, with the HTML and the server
  answers it needs, or under `NOT_COVERED` with the reason.
- The runner has no clicks and no keys, and Firefox is not covered. Test both by
  hand, and write date and version into "Running Examples" of the root README.
- A result must not depend on a fixed waiting time: wait for the event or for
  the next picture (`requestAnimationFrame`).

## Versions and sources
- A file that needs a feature newer than Node.js 24 or not yet widely
  available starts with this comment as its first line:
  `// VERSION-DEPENDENT: ES2027, Node.js 26+, Baseline newly available (2026-12-14)`.
  "Newer than Node.js 24" means: the file does not work in Node.js 24.0.0. The
  label then names the first minor version that works, for example
  `Node.js 24.12+`.
  In a chapter: `> ⚠️ **VERSION-DEPENDENT: <feature>.** <text>`.
- Take editions from the TC39 finished proposals, Node.js versions from its
  documentation or a test run, and Baseline from MDN or the web-features data.
  Never from memory; "verify" is better than a guess.
- Write chapters in your own words and with your own examples from the primary
  sources (ECMAScript specification, MDN, Node.js, web.dev, V8, TypeScript)
  and the standards bodies (W3C, WHATWG, IETF RFCs and drafts, NIST special
  publications), and link each page used under `## Sources`. Never copy text
  or code from them; MDN text is licensed CC-BY-SA.
- For security topics the OWASP Cheat Sheet Series may also be a source. Its text
  is licensed CC BY-SA like MDN's: link it, never copy it. Give the reading date
  for parameters that change over time (`read 2026-12-23`).
- For profiling and memory topics the Chrome DevTools documentation
  (`developer.chrome.com/docs/devtools`) may also be a source: link it, never copy it.
- For the Sqlite topic, SQLite's own documentation (`sqlite.org`) may also be a
  source: link it, never copy it.
- For the Unicode topic, the Unicode Standard Annexes (`unicode.org`, for example
  UAX 15 and UAX 29) may also be a source: link them, never copy them.
- For folder 10, npm (`docs.npmjs.com`), Semantic Versioning (`semver.org`), the
  source map format (ECMA-426, `tc39.es/ecma426`) and the documentation of a tool
  that the chapter names may also be sources: link them, never copy them.
- For folder 09, texts by the authors of a term or method (for example Martin Fowler, Kent Beck) and the
  documentation of a tool that the chapter names may also be sources: link them, never copy them.
- A primary source by the original author of a claim (a paper or slides, such as
  Norvig 1996) may be linked like the other allowed sources: link it, never copy it.
- For folder 11, the TypeScript blog (`devblogs.microsoft.com/typescript`) may also be a source, only for what a version
  changed: link it, never copy it.
- Mark advice without a primary source as team advice.

## Links
- Folder READMEs link files relatively, plain file name as link text
  (`[Map.js](Map.js)`); the root README links the folder READMEs. API names
  are in backticks. In-page anchors use the heading text
  (`[Topics Covered](#topics-covered)`).
- Code comments name other files by file name (`./Module.js`).
- External links: sibling guides in github.com/serhatmercan, the primary
  sources above, and the documentation or CDN of a library the example loads.
