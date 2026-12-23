# CLAUDE.md — JSGuide

Coding rules: follow the existing examples. JSGuide has no numbered rules,
on purpose: it is a collection of lookup snippets and short chapters, so do
not add a rules file. UI5 code follows UIGuide's docs/UI-Development-Rules.md
(https://github.com/serhatmercan/UIGuide/blob/master/docs/UI-Development-Rules.md).

## Purpose and scope
- Personal, example-driven JavaScript reference up to senior level: short
  snippets, one topic per file, plus a chapter where the reasons matter. A
  reference, not a runnable project; add no `package.json`, build or linter
  config. The one planned exception to "no test setup" is a script in
  `tools/` that runs the examples and compares their `// =>` comments.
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
  first topic.
- Each folder has a `README.md`: title `# NN — Title` (em dash), one
  sentence, then the table `File | Covers | Runs in | Version | Chapter`.
  "Runs in" is exactly `Node.js`, `Node.js, stops`, `Browser` or
  `Node.js, browser` (checked in both). `—` marks an empty cell.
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
- A new file gets a row in its folder README and a place in the root README
  tables "Topics Covered" and "Running Examples". Example, chapter and rows go
  into one commit.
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

## Versions and sources
- A file that needs a feature newer than Node.js 24 or not yet widely
  available starts with this comment as its first line:
  `// VERSION-DEPENDENT: ES2027, Node.js 26+, Baseline newly available (2026-12-14)`.
  In a chapter: `> ⚠️ **VERSION-DEPENDENT: <feature>.** <text>`.
- Take editions from the TC39 finished proposals, Node.js versions from its
  documentation or a test run, and Baseline from MDN or the web-features data.
  Never from memory; "verify" is better than a guess.
- Write chapters in your own words and with your own examples from the primary
  sources (ECMAScript specification, MDN, Node.js, web.dev, V8, TypeScript),
  and link each page used under `## Sources`. Never copy text or code from
  them; MDN text is licensed CC-BY-SA.
- Mark advice without a primary source as team advice.

## Links
- README tables link files relatively, plain file name as link text:
  `[Map.js](Map.js)` in the folder README,
  `[Map.js](02-Data-and-Collections/Map.js)` in the root README. API names are
  in backticks. In-page anchors use the heading text
  (`[Topics Covered](#topics-covered)`).
- Code comments name other files by file name (`./Module.js`).
- External links: sibling guides in github.com/serhatmercan, the primary
  sources above, and the documentation or CDN of a library the example loads.
