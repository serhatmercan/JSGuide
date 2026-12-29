# Supply Chain

## What it is

Most of the code in a project comes from other people: packages, their packages, build tools and scripts from a CDN. All of
it runs with your rights: on the developer's computer, in the build and in the page of the user. A supply chain attack
does not look for a hole in your code. It changes something that you load anyway. This chapter has no example file,
because the defences are settings and habits.

## When to use it

- Before you add a dependency, and before you accept an update.
- When you write the build pipeline.
- When a page loads a script or a stylesheet from another origin.

## How it works

`package.json` names ranges (`^1.2.0`), `package-lock.json` names the exact version, source and hash of every package.
`npm ci` installs exactly this list. It stops if the two files do not fit together, and it never changes them.

| Defence | What it does | What it does not stop |
|---|---|---|
| lockfile in the repository and `npm ci` | everybody installs the same files | a bad version that is already in the lockfile |
| install scripts blocked | a package cannot run code during the installation | the same code when your program imports the package |
| waiting time (`min-release-age`) | very new versions are not installed | an attack that nobody notices for longer |
| `npm audit` | reports known holes | unknown ones, and packages that are bad on purpose until somebody reports them |
| `npm audit signatures` | the file is the one that the registry has signed | an attacker who publishes with a stolen account |
| provenance | shows from which source and build a package comes | bad code in that source |
| SRI (`integrity` in HTML) | the browser runs a file only with the right hash | code that was bad when you took the hash, and files that this script loads later |
| fewer dependencies | less foreign code | an attack on the packages that remain |

A sensible start in `.npmrc`, which belongs in the repository:

```ini
ignore-scripts=true
min-release-age=7
```

`ignore-scripts` also skips the `pre` and `post` scripts of your own project. If one package really needs its script, allow
only this one with `allowScripts` in `package.json`, and do not use `ignore-scripts` then: it wins over the list.

A committed `.npmrc` never contains an auth token (`_authToken`). The token belongs in the `.npmrc` of your user account.
In the pipeline, write only the name of an environment variable, `${NPM_TOKEN}`, and keep the value in its secret store.

For a file from a CDN the page needs three things: the hash, `crossorigin`, and a CDN that sends a [CORS](CORS.md) header:

```html
<script src="https://cdn.example/lib-1.2.0.js" integrity="sha384-…" crossorigin="anonymous"></script>
```

This is what Chrome 159 did with a file on another port of `127.0.0.1` (own test, 2026-12-24):

| `integrity` | `crossorigin` | CORS header | Script |
|---|---|---|---|
| right hash | yes | yes | runs |
| wrong hash | yes | yes | blocked |
| right hash | **no** | yes | blocked |
| right hash | yes | **no** | blocked |
| unknown algorithm, `md5-…` | yes | yes | **runs without a check** |

## Trade-offs

- **Update at once or wait:** waiting some days avoids most stolen releases, because they are often found quickly. For a
  security fix that concerns you, do not wait: use `min-release-age-exclude` for this package.
- **Own code or a package:** ten lines of your own are often better than a package with five dependencies. For
  cryptography, dates or parsers it is the other way round.
- **CDN or own server:** a copy on your own server needs no SRI and no second connection, but you must update it. SRI
  fits only a fixed version: a file that changes behind the same URL stops working.
- **Block all scripts or keep a list:** blocking all is simple. A list is better if you need native packages.
- **Private registry:** it gives you one place for rules and copies, and one more server to protect.

## Common mistakes

- **Lockfile not committed,** or in `.gitignore`. Each installation may then bring other versions.
- **`npm install` in the pipeline.** If the files do not fit, it repairs the lockfile silently and installs something that
  nobody has seen. Use `npm ci`.
- **Lockfile changes not reviewed.** Look at new package names, at `resolved` with an unknown host and at new install
  scripts.
- **`npm audit fix --force`.** It installs new main versions that can break your program, and it says nothing about whether
  the hole concerns you. Update the one package on purpose, and test it.
- **Audit noise.** A pipeline that stops for every report is soon switched off. Stop only from a level that you act on
  (`--audit-level=high`), look at the packages of the finished product first (`--omit=dev`), and write down why you
  accept a report *(team advice)*. But build tools run on your computers: "only dev" is no reason to ignore bad code.
- **Typosquatting.** One wrong letter installs a foreign package. Copy the name from the project's own page. Check names
  from an AI assistant too: it can invent a name, and somebody can register it.
- **Internal package names without a scope.** Someone can publish the same name in the public registry. Use a scope
  (`@shop/price`), and bind it to your registry in `.npmrc`.
- **SRI without `crossorigin`.** The browser blocks the file. Do not "repair" this by removing `integrity`.
- **Provenance read as "safe".** It says where the package comes from, not what it does.
- **Tokens in the build that every package can read.** Give the installation step no secrets. For publishing use trusted
  publishing with short-lived tokens instead of a stored one.

## Version

> ⚠️ **VERSION-DEPENDENT: install scripts in npm.** npm 12 does not run the install scripts of dependencies unless
> `allowScripts` names them. Node.js 24.24 and 26.15 contain npm 11.21, which still runs them and only prints a list.

- npm 11: `strict-allow-scripts=true` makes scripts that nobody has checked an error (since 11.16). `min-release-age`
  exists since 11.10, `min-release-age-exclude` since 11.17. An older version ignores them. npm 11.6 only prints the
  warning "Unknown project config" (own test), so the setting protects nobody there. Use the same npm version everywhere.
- npm 12 also refuses dependencies from Git and from other URLs, unless you allow them.
- SRI is widely available. The `Integrity-Policy` header, which blocks scripts without a hash, is not (read 2026-12-24):
  Chrome 138 and Firefox 149 have it. Safari 26 has it only in part: it blocks module scripts even if the import map
  contains their hash. Start with `Integrity-Policy-Report-Only`, which all three support for scripts. No browser blocks
  stylesheets by default.

## Sources

- npm: [npm ci](https://docs.npmjs.com/cli/commands/npm-ci), [package-lock.json](https://docs.npmjs.com/cli/configuring-npm/package-lock-json),
  [npm audit](https://docs.npmjs.com/cli/commands/npm-audit), [scripts](https://docs.npmjs.com/cli/using-npm/scripts),
  [npm approve-scripts](https://docs.npmjs.com/cli/commands/npm-approve-scripts),
  [config](https://docs.npmjs.com/cli/using-npm/config),
  [provenance](https://docs.npmjs.com/generating-provenance-statements),
  [trusted publishers](https://docs.npmjs.com/trusted-publishers),
  [change log](https://github.com/npm/cli/blob/latest/CHANGELOG.md)
- W3C, Subresource Integrity: [goals](https://w3c.github.io/webappsec-subresource-integrity/#goals),
  [cross-origin data leakage](https://w3c.github.io/webappsec-subresource-integrity/#cross-origin-data-leakage)
- MDN: [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity),
  [Supply chain attacks](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/Supply_chain_attacks),
  [Operational security](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Operational_security)
- OWASP (read 2026-12-24): [NPM Security](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html),
  [Third Party JavaScript Management](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Javascript_Management_Cheat_Sheet.html)

## Related files

- [ContentSecurityPolicy.md](ContentSecurityPolicy.md): which scripts a page may load at all
- [CORS.md](CORS.md): the header that SRI needs
- [Publishing.md](../10-Modules-and-Tooling/Publishing.md): what gets into your own package
- [Workspaces.md](../10-Modules-and-Tooling/Workspaces.md): when npm asks the public registry for an own name
- [Dependencies.md](../10-Modules-and-Tooling/Dependencies.md): ranges, the lock file in daily work, and updates
