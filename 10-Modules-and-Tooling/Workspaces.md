# Workspaces

## What it is

Workspaces are several packages in one repository that npm installs together. Each has its own `package.json`, and
they import each other by name. The results marked *(tested)* come from npm 11.6.2 without a network, with small own
packages (2026-12-29); *(npm 12, read)* marks the documentation. pnpm and Yarn have workspaces too, with their own
rules for the points below.

## When to use it

- Two programs, for example server and page, share code that changes together with them.
- One repository publishes several packages.
- **Not** for one program: folders and `imports` with `#` are enough, see [PackageJSON.md](PackageJSON.md) *(team
  advice)*.
- **Not** when the parts belong to different teams with their own release dates *(team advice)*.

## How it works

```json
{ "name": "shop", "private": true, "workspaces": ["packages/*"] }
```

`npm install` in the main folder writes one `package-lock.json` for all. In `node_modules` it puts a link to each
package *(tested)*. A change in `packages/price` is therefore visible in `cart` at once, without an installation.

**One package or all** *(tested)*:

| Command | Runs |
|---|---|
| `npm run build -w price` | the script of one package |
| `npm run build --workspaces` | the script of all; a package without it is an error |
| `npm run build --workspaces --if-present` | only where the script exists |

If one of them fails, the others still run, and the exit code at the end is 1. The order is that of the list
`workspaces`, and with `packages/*` that of the alphabet. **It is not the order of the dependencies:** `a-app` was
built before `z-lib`, which it needs. Name the folders one by one in the right order.

**The version jump.** `cart` asks for `price` `^1.0.0`. Now somebody sets the own `price` to 2.0.0. The link no longer
fits the range, and `npm install` and `npm ci` ask **the public registry** for `price` *(tested: the request went to
`registry.npmjs.org`)*. If somebody has published a package with that name, you may get foreign code. What helps:

| Measure | Prevents | Does not prevent |
|---|---|---|
| a scope of your own, `@shop/price` | that somebody else publishes under this name, if the scope is yours in the registry *(npm 12, read)* | the question to the public registry *(tested)* |
| `@shop:registry=https://npm.example/` in `.npmrc` | the question goes to your own registry *(tested)* | a wrong version there |
| `"private": true` | that **you** publish the package by mistake *(npm 12, read)* | that npm asks for the name *(tested)* |
| the range `"*"` between own packages | the question, because every version of the link fits *(tested)* | nothing for a package that is published: its users get any version |

So raise the version and all ranges that name it in one commit, and use a scope from the first day. More about foreign
packages with internal names: [SupplyChain.md](../07-Security/SupplyChain.md).

## Trade-offs

- **One change, one commit** for library and program. In return everybody sees and tests everything.
- **One lock file:** the same versions for all. A package that needs an older one gets its own copy.

## Common mistakes

- **An import that is not declared.** `report` imported `price` without naming it in its `package.json`, and it
  worked, because Node.js finds the link in the common `node_modules` *(tested)*. It breaks as soon as `report` is
  installed alone. A linter with a plugin can find it, or a test of the packed package.
- **`workspace:*` as the range.** That is the way of pnpm and Yarn. npm stops with `EUNSUPPORTEDPROTOCOL` *(tested)*.
- **`npm install` inside one package folder,** and then the search for its lock file. There is only one, in the main
  folder.

## Version

- Tested with npm 11.6.2. Node.js 24.24 and 26.15 come with npm 11, too.

## Sources

- npm 12: [workspaces](https://docs.npmjs.com/cli/v12/using-npm/workspaces),
  [scope](https://docs.npmjs.com/cli/v12/using-npm/scope),
  [threats and mitigations](https://docs.npmjs.com/threats-and-mitigations)
- [pnpm](https://pnpm.io/workspaces) and [Yarn](https://yarnpkg.com/features/workspaces): the range `workspace:`

## Related files

- [Dependencies.md](Dependencies.md): ranges and the lock file
- [Publishing.md](Publishing.md): what others get
