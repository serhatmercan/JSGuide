# Publishing

## What it is

Publishing puts one version of a package into a registry, where others install it. A version that is out stays as it
is: the same number can never be used again *(npm 12, read)*. *(tested)* marks results of `npm pack --dry-run` with
npm 11.6.2 and of Node.js 24.24 with own packages in a temporary folder (2026-12-29). Nothing was published for this
chapter.

## When to use it

- When others install your code with npm, in the public registry or in that of your company.
- Before every release, also of a small repair.
- **Not** to share code inside one repository: [Workspaces.md](Workspaces.md).

## How it works

**What gets into the package?** `npm pack --dry-run` prints the list and changes nothing. A folder with `lib/index.js`
(named in `main`), `test/a.js`, `notes.md` and `example.env` with a key *(tested)*:

| Setting | `example.env` | `test/a.js` |
|---|---|---|
| nothing | **in the package** | in the package |
| `.gitignore` with `example.env` | out | in the package |
| the same `.gitignore`, and a `.npmignore` with `test/` | **in the package** | out |
| `"files": ["lib"]` | out | out |

The third row is the trap: as soon as there is a `.npmignore`, npm no longer reads the `.gitignore` beside it. So use
`files`. It names what may go out, and a new file stays at home until you add it.

- **Always in:** `package.json`, README, LICENSE, the file in `main`, the files in `bin` *(npm 12, read)*.
- **Always out:** among others `.git`, `node_modules`, `.npmrc` and `package-lock.json`. Naming `.npmrc` in `files`
  did not bring it in *(tested)*. **`.env` is not in this list** *(npm 12, read)*. Only your own settings keep it out.
- **Not always in: the file in `exports`.** With `"exports": "./dist/x.js"` and `"files": ["test"]` it was missing,
  without a message *(tested)*. That package is broken for everybody.
- A `.npmignore` in the main folder does not win over `files`, one in a folder below does *(tested)*.

**What is a breaking change?** Everything that can stop a program that worked before. These are often missed:

| Change | What happens to a user |
|---|---|
| a new field `exports` | `require("demo/lib/add.js")` and `demo/package.json`: `ERR_PACKAGE_PATH_NOT_EXPORTED` *(tested)* |
| a file moved that was reachable | the same import finds nothing |
| ES modules only | `require("demo")` still loads, but gives an object: `add(1, 2)` is a TypeError *(tested)* |
| … with top-level `await` | `require()` stops with `ERR_REQUIRE_ASYNC_MODULE` *(tested)* |
| a higher `engines` | a warning, with `engine-strict` an error, see [PackageJSON.md](PackageJSON.md) |
| another class, `code` or text of an error | a `catch` that compares it no longer fits |
| a stricter check of the arguments, a new default value | the same call gives something else |
| a higher main version of a peer dependency | `ERESOLVE`, see [Dependencies.md](Dependencies.md) |

A repaired mistake can break somebody, too. If many rely on it, treat it as a breaking change *(team advice)*. Below
1.0.0 everything may change, but `^0.2.3` does not go to 0.3.0. So raise the middle number for a break there.

**Tags** are names for versions. `npm install demo` takes the tag `latest`. Give a pre-release its own one, for
example `2.0.0-beta.1` with `--tag beta`: only who writes `demo@beta` gets it. npm 11.6 refuses a pre-release without
`--tag` *(read in its code)*. If `latest` points to a bad version, `npm dist-tag add demo@1.4.2 latest` moves it back
*(npm 12, read)*.

**A bad version is out.** Publish a repaired one, and mark the bad one:

```text
npm deprecate demo@1.4.3 "loses orders, use 1.4.4"
```

Everybody who installs it sees the text, and nobody's build breaks. `npm unpublish` is possible in the first 72 hours,
if no other package needs yours. Later it needs fewer than 300 downloads in the last week, a single owner and no
dependent package *(npm 12, read 2026-12-29)*. A secret that was in a package is known for ever: replace the secret.

## Trade-offs

- **ES modules only or both forms:** one form is simpler. Both can load the package twice, see
  [CommonJS.md](CommonJS.md).
- **Many small main versions or rare big ones:** small ones are easier to follow. Announce a removal with a warning in a
  version before it.
- **Types:** they belong into the package, and they are part of the promise. See
  [Declarations.md](../11-TypeScript-Interop/Declarations.md).

**Before a release** *(team advice)*:

1. Tests on every Node.js version that `engines` names.
2. `npm pack --dry-run`: read the list, and look for keys and for the files in `exports`.
3. Install the packed file into an empty project, then import it with `import` and with `require()`.
4. Compare the public names with the last version, and choose the number.
5. Write into the changelog what a user must do, not what you did.
6. Publish from the pipeline, without a stored token: trusted publishing, see
   [SupplyChain.md](../07-Security/SupplyChain.md).

## Common mistakes

- **Tested in the own folder only.** There all files exist. In the package they may be missing.
- **A break in a small version by mistake.** Publish a version that takes it back, then the new main version.
- **`latest` on a repair of an old main version.** After 2.0.0 publish 1.4.4 with a tag of its own. npm 11.6
  refuses it without `--tag` *(read in its code)*.

## Version

- npm 11.6.2 for the tests, the documentation of npm 12 for the rest. The rules for `unpublish` belong to the public
  registry and can change.

## Sources

- npm 12: [package.json](https://docs.npmjs.com/cli/v12/configuring-npm/package-json#files) (`files`, `private`),
  [npm publish](https://docs.npmjs.com/cli/v12/commands/npm-publish),
  [npm dist-tag](https://docs.npmjs.com/cli/v12/commands/npm-dist-tag),
  [npm deprecate](https://docs.npmjs.com/cli/v12/commands/npm-deprecate)
- npm: [rules for unpublish](https://docs.npmjs.com/policies/unpublish)
- [Semantic Versioning 2.0.0](https://semver.org/) (0.x, a break by mistake)

## Related files

- [PackageJSON.md](PackageJSON.md): `exports`, `engines` and `type`
- [Declarations.md](../11-TypeScript-Interop/Declarations.md): types in the package, and declarations that lie
- [SupplyChain.md](../07-Security/SupplyChain.md): tokens and trusted publishing
