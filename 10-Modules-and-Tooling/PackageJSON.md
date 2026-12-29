# package.json

Examples: [PackageJSON.js](PackageJSON.js)

## What it is

`package.json` describes a folder as a package. Two programs read it. **Node.js** takes from it how to read the files
and what `import` finds: `type`, `exports`, `imports`, `main`, `name`. **npm** takes the rest: dependencies, scripts,
and what gets published. A field for one of them does nothing in the other. This chapter is about the fields that
decide how your code is loaded.

## When to use it

- Every project has one, also a small one: `type` alone is worth it.
- `imports` as soon as paths such as `../../../db.js` appear.
- `exports` for every package that somebody else uses, also inside your own company.

## How it works

**Which format has a file?** The first line that fits decides:

| File | Format |
|---|---|
| `.mjs` | ES module |
| `.cjs` | CommonJS |
| `.js`, nearest `package.json` has `"type": "module"` | ES module |
| `.js`, nearest `package.json` has `"type": "commonjs"` | CommonJS |
| `.js`, no `type` | the text decides: `import`, `export`, `import.meta` or top-level `await` make it an ES module |

"Nearest" means: in the same folder, or the next one above. The search stops at the first `package.json`, also if it
has no `type`. The last row is a help for single files, not a plan: it costs time, prints a warning, and a file
without `import` or `export` changes its format as soon as somebody adds one.

**`exports` is the front door.** Users reach only the addresses that stand there. Without it every file is public, and
somebody will use it.

```json
{
    "name": "shop",
    "type": "module",
    "exports": {
        ".": "./src/index.js",
        "./formats/*.js": "./src/formats/*.js",
        "./formats/internal/*": null
    }
}
```

- `.` is the package itself, `import … from "shop"`.
- `*` stands for any text, also with `/` in it. `null` closes a part again.
- `exports` wins over `main`. `main` is needed only for very old tools.

**Conditions** choose a file by situation. They are read from top to bottom, and the first one that fits wins, so
`default` belongs in the last place.

| Condition | Fits |
|---|---|
| `import` / `require` | the package is loaded in this way; never both |
| `node` | in Node.js |
| `module-sync` | an ES module without top-level `await`, for both ways |
| `browser`, `types`, `development` | not in Node.js by itself: build tools and TypeScript use them |
| your own name | only with `node --conditions=name` |
| `default` | always |

**`imports`** is the same table for inside: private names that start with `#`. The path stays right when a file moves,
and a condition can put in a replacement for tests.

**Self-reference.** A package with `exports` can import itself by its name. An example or a test then uses the same
addresses as the users and finds a missing one.

**`scripts`.** `npm run build` and `node --run build` both start a command and find the programs in
`node_modules/.bin`. `node --run` needs no npm, but leaves out `prebuild` and `postbuild` and the variables that npm
sets.

**What only npm reads:**

| Field | Effect | Own test (npm 11.6, 2026-12-29) |
|---|---|---|
| `files` | what gets into the package | without it, `test/` and a file with local settings were in it |
| `engines` | a hint for the user | wrong Node.js version: only a warning, exit code 0. With `engine-strict` an error |
| `private` | npm refuses to publish it | not tested, from the documentation |

## Trade-offs

- **`exports` in an old package.** It closes every address that is not in the list, also `shop/package.json`. For the
  users this is a breaking change. List the old addresses first, and remove them with the next main version.
- **One entry or many.** One entry is easy to explain. Several small ones load less code and need no barrel file.
- **Patterns or a list.** A pattern makes each new file public without anybody deciding it. A list is longer and safer
  *(team advice)*.
- **`imports` or paths.** `#db` hides where the file is, which is its purpose. For neighbours in one folder `./db.js`
  stays clearer *(team advice)*.
- **Different code for `import` and `require`.** Then a program can load the package twice, see
  [CommonJS.md](CommonJS.md).

## Common mistakes

- **No `type`.** Write it down, also `"commonjs"`. A mistake such as `"modul"` counts as missing, and nothing warns you.
- **`default` not in the last place.** Everything below it is dead.
- **No `default` at all.** Where no condition fits, the package cannot be loaded: `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- **A target without `./`.** `"exports": "index.js"` is not valid. It must start with `./` and stay inside the package.
- **`exports` taken for protection.** Whoever writes the full path to the file still gets it.
- **`.env` or keys in the package.** Without `files`, npm takes nearly everything that `.gitignore` does not name.
  Look at the list of `npm pack --dry-run` before you publish.
- **`engines` taken for a lock.** Node.js does not read it.

## Version

> ⚠️ **VERSION-DEPENDENT: `imports` with `#/`.** Names such as `#/db.js` work since Node.js 24.14 and 25.4. In 24.0
> this is `ERR_INVALID_MODULE_SPECIFIER` (own test). `#src/db.js` works in all of them.

- Recognising a module by its text is on by default since 22.7 and still a release candidate. 24.0 does not recognise an
  `await` inside the brackets of a call (own test).
- `node --run` is in Node.js 24 and 26. Without a name it lists the scripts only since 26.9.

## Sources

- Node.js: [packages](https://nodejs.org/api/packages.html), all sections except package maps
- Node.js: [`--run`](https://nodejs.org/api/cli.html#--run)
- npm: [package.json](https://docs.npmjs.com/cli/configuring-npm/package-json) (`files`, `engines`, `private`),
  [scripts](https://docs.npmjs.com/cli/using-npm/scripts)

## Related files

- [ESModules.md](ESModules.md): what happens after the file is found
- [CommonJS.md](CommonJS.md): a package in both forms
- [SupplyChain.md](../07-Security/SupplyChain.md): lockfile, install scripts, and other people's packages
- [CommandLine.js](../06-Node/CommandLine.js): a program that a script starts
- [Dependencies.md](Dependencies.md): ranges, lock file and duplicates
- [Workspaces.md](Workspaces.md): several packages in one repository
- [Publishing.md](Publishing.md): what gets into the package
- [Declarations.md](../11-TypeScript-Interop/Declarations.md): the condition `types`
