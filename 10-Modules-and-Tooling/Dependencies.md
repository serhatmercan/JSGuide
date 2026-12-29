# Dependencies

## What it is

A dependency is foreign code that your program needs. Three files describe it: `package.json` names **ranges** ("1.2
or newer"), `package-lock.json` names the **exact versions** that were chosen, and `node_modules` holds the files.
Most surprises come from mixing up the first two. This chapter has no example file: its results come from npm 11.6
with a small registry on `127.0.0.1` that offered only own test packages (2026-12-29). *(tested)* marks them,
*(npm 12, read)* marks what comes from the documentation of npm 12. Security of packages is in
[SupplyChain.md](../07-Security/SupplyChain.md).

## When to use it

- Before you add a package, and when you decide in which list it belongs.
- When two computers behave differently with "the same" code.
- When an update breaks something, or a class is suddenly not itself (`instanceof` is `false`).

## How it works

**A version is a promise,** `MAJOR.MINOR.PATCH`: PATCH repairs, MINOR adds, MAJOR breaks. Nobody checks it. Below
1.0.0 the promise does not hold: everything may change. A range says how far you trust it *(tested, semver 7.7 from
npm 11.6)*:

| Range | Allows | Does not allow |
|---|---|---|
| `1.2.3` | 1.2.3 | everything else |
| `~1.2.3` | 1.2.9 | 1.3.0 |
| `^1.2.3` | 1.2.9, 1.9.0 | 2.0.0, 1.3.0-beta.1 |
| `^0.2.3` | 0.2.9 | 0.3.0 |
| `^0.0.3` | 0.0.3 | 0.0.4 |
| `^1.2.3-beta.2` | 1.2.3-beta.10, 1.2.3, 1.3.0 | 1.2.4-beta.1 |
| `>=1.2.3` | 1.9.0, 2.0.0 | 1.3.0-beta.1 |

`^` keeps the first number that is not 0. A pre-release counts only if the range itself names one with the same three
numbers. `npm install money` writes `^`, with `-E` the exact version *(tested)*.

**Four lists,** and what a wrong choice causes:

| List | For | Wrong choice |
|---|---|---|
| `dependencies` | needed while the program runs | a test tool here is installed by every user of a package |
| `devDependencies` | tests, build, linter | a package needed at run time is missing after `npm ci --omit=dev`: `ERR_MODULE_NOT_FOUND` |
| `peerDependencies` | "I am a plugin, you bring the host" | the host in `dependencies` can be there twice, and the plugin talks to the wrong one |
| `optionalDependencies` | nice to have, for example for one system | the program must handle that it is missing |

npm installs a missing peer by itself. If the version does not fit, it stops with `ERESOLVE`. `--legacy-peer-deps`
installs anyway: the conflict is still there, only the message is gone. A package for another operating system is
skipped as optional, but as a normal dependency it stops with `EBADPLATFORM` *(all tested)*.

**The lock file** decides which version of the range you get. With `^1.0.0` in `package.json`, 1.0.0 in the lock file
and 1.1.0 in the registry *(tested)*:

| Command | Installed | Version in the lock file |
|---|---|---|
| `npm install` | 1.0.0 | 1.0.0 |
| `npm ci` | 1.0.0 | 1.0.0 |
| `npm update` | 1.1.0 | 1.1.0 |
| `npm install` without a lock file | 1.1.0 | 1.1.0, new file |
| `npm ci` without a lock file | error `EUSAGE` | — |
| `package.json` now says `^2.0.0`, `npm install` | 2.0.0 | 2.0.0, without a question |
| the same with `npm ci` | error `EUSAGE` | 1.0.0 |

`npm ci` also deletes `node_modules` first and never writes to the two files *(npm 12, read)*. Use `npm install` when
you change something, and `npm ci` everywhere else.

**For whom does it count?** For an application: commit it, then everybody runs the same versions. For a package it
counts only for its own developers. npm never publishes it *(npm 12, read)*, and the users get what the ranges allow.
So test a package also with the newest versions of its ranges *(team advice)*.

**A version that is there twice.** `money` 2 in the project and `cart`, which needs `money` 1 *(tested)*:

```text
$ npm ls money
├─┬ cart@1.0.0
│ └── money@1.1.0
└── money@2.0.0
```

Both are loaded, with two classes and two states, and `cart.getTotal() instanceof Money` is `false`, see
[CommonJS.md](CommonJS.md). `npm explain money` shows who asked for which range. `npm dedupe` moves packages together
if one version fits all ranges *(npm 12, read)*. Here none does, so it changes nothing *(tested)*. The way out is a
version of `cart` that accepts `money` 2.

**`overrides`** forces a version on a dependency of a dependency:

```json
{
    "dependencies": { "money": "^2.0.0", "cart": "1.0.0" },
    "overrides": { "cart": { "money": "$money" } }
}
```

`$money` means "the same as in my own list". After that there is one copy, and `instanceof` is `true` *(tested)*. The
price: `cart` now runs with a version that its authors have excluded, and nobody but you tests that. It works only in
the `package.json` of the project, not in an installed package *(npm 12, read)*.

## Trade-offs

- **`^` or exact versions:** in an application the lock file already fixes everything, so `^` only decides what
  `npm update` may do. In a package exact versions force duplicates on the users. Use `^` there *(team advice)*.
- **Small steps or a big one:** ten small updates show which one broke something. One big update after two years is a
  project of its own *(team advice)*.
- **A package or own code:** a package saves work now and costs updates for ever. For a few lines write them yourself;
  for time zones, parsers or cryptography do not *(team advice)*.

**Before you add a package,** ask in this order *(team advice)*:

1. Do I need it? Look first at the language and Node.js: `structuredClone()`, `Intl`, `fetch`, `util.parseArgs()`.
2. How much comes with it? Count the packages that are new in the lock file, not only its own size.
3. Who looks after it? Look at the last releases, the open problems and the number of people who can publish.
4. How do I get rid of it again? Call it in one file of your own, and the rest of the program does not know it.

**Updating** *(team advice)*: `npm outdated` shows `Wanted` (allowed by the range) and `Latest`. First take everything
that is "wanted", run the tests, commit. Then take each new main version alone: read its list of breaking changes,
install it with `npm install money@2`, test, commit. Read the changes of the lock file, too.

## Common mistakes

- **Lock file deleted to repair a conflict.** All versions jump at once, also those that worked. Update the one package.
- **`npm install` in the pipeline.** It may change the lock file, and you test something that nobody has committed.
- **`npm outdated` as a step of the pipeline.** Its exit code is 1 as soon as one package is old *(tested)*.
- **`npm update` expected to cross a main version.** It stays inside the range of `package.json` *(tested)*.
- **`--legacy-peer-deps` as a habit.** `npm ci` then needs it, too *(npm 12, read)*. Find the package that is too old.
- **An import that is not in the own list.** It works only as long as another package brings it.
- **`overrides` forgotten.** Write down why it is there, and remove it when the update of the package is out.

## Version

> ⚠️ **VERSION-DEPENDENT: npm 12.** Node.js 24.24 and 26.15 come with npm 11. npm 12 no longer reads
> `npm-shrinkwrap.json`, and ignores one inside a package. Rename your own to `package-lock.json` *(npm 12, read)*. What
> changed for install scripts is in [SupplyChain.md](../07-Security/SupplyChain.md).

- npm installs missing peer dependencies since version 7 *(npm 12, read)*.

## Sources

- [Semantic Versioning 2.0.0](https://semver.org/)
- npm 12, `package.json`: [dependencies](https://docs.npmjs.com/cli/v12/configuring-npm/package-json#dependencies) and the
  sections below it, up to `overrides`
- npm 12: [package-lock.json](https://docs.npmjs.com/cli/v12/configuring-npm/package-lock-json),
  [npm ci](https://docs.npmjs.com/cli/v12/commands/npm-ci), [npm update](https://docs.npmjs.com/cli/v12/commands/npm-update),
  [npm outdated](https://docs.npmjs.com/cli/v12/commands/npm-outdated), [npm ls](https://docs.npmjs.com/cli/v12/commands/npm-ls),
  [npm dedupe](https://docs.npmjs.com/cli/v12/commands/npm-dedupe)

## Related files

- [SupplyChain.md](../07-Security/SupplyChain.md): bad packages, install scripts, audit
- [PackageJSON.md](PackageJSON.md): the fields that decide how a package is loaded
- [CommonJS.md](CommonJS.md): why two copies have two classes
- [Workspaces.md](Workspaces.md) and [Publishing.md](Publishing.md): several packages, and what a new version may change
