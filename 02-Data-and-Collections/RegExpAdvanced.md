# Advanced Regular Expressions

Examples: [RegExpAdvanced.js](RegExpAdvanced.js)

## What it is

The basic patterns are in [RegExp.js](RegExp.js). This topic is about the parts that keep a longer pattern readable and
correct: names for groups, checks of the neighbours, the flags with a memory, sets of characters, and text from outside
in a pattern or in a replacement.

## When to use it

| Task | Tool |
|---|---|
| take several values out of a text | named groups, `matchAll()` for all places |
| check what stands beside, without taking it | lookahead `(?=…)`, lookbehind `(?<=…)`, negated with `!` |
| read a text piece by piece and notice every unknown piece | `y` flag |
| position of a group, for example to mark it in an editor | `d` flag |
| letters of all languages, whole emoji, "all but these" | `v` flag |
| a text from outside as a part of a pattern | `RegExp.escape()` |
| new text that must be calculated or comes from outside | replacement function |

Use no pattern when a string method is enough (`includes()`, `startsWith()`, `split(",")`), and none for nested formats
such as HTML or JSON. *Team advice.*

## How it works

**The memory of `g` and `y`.** A pattern with one of these flags keeps `lastIndex`, the place where the next search
begins. `test()` and `exec()` read it and move it; after a failure it is 0 again. So the same object can answer `true`
and then `false` for the same text.

| Flag | Search begins | Match may stand |
|---|---|---|
| none | at 0 | anywhere |
| `g` | at `lastIndex` | anywhere after it |
| `y` | at `lastIndex` | exactly there |

With `y` a reader notices an unknown character, because the match fails there. With `g` it would jump over it.

**`match()` or `matchAll()`.** `match()` with `g` gives only the texts. `matchAll()` gives every match with groups and
position. It needs `g`, and it works on a copy, so `lastIndex` of your object does not change.

**`u` and `v`.** Without either, a pattern works with code units, and `\p{L}` is no property but plain text. Both flags
switch to code points and report unknown escapes as errors. `v` is the newer one and excludes `u`:

| Only with `v` | Example |
|---|---|
| subtract | `[\p{L}--[a-z]]` letters, but not a to z |
| intersect | `[\p{L}&&\p{ASCII}]` letters, but only ASCII |
| longer texts in a set | `[\q{ch\|sch}a]` |
| properties with several code points | `\p{RGI_Emoji}` matches a family emoji |

In a set, `v` demands a backslash before characters such as `(`, `|` and `{`.

**Names twice.** The same group name may appear in several alternatives if only one of them can match. So a date in two
formats needs only one place that reads the result.

**Modifiers.** `(?i:id)` switches a flag on for one part, `(?-i:id)` off. Possible are `i`, `m` and `s`.

**Replacement text.** In a string, `$&`, `$$`, and `$` with a backtick or a quote have a meaning, also in `replaceAll()`
and also when the search is a plain text. `$1` and `$<name>` need a pattern with such a group; with a plain text as the
search they stay as they are. The result of a function is inserted as it is.

## Trade-offs

- **Lookbehind is short, but hard to read.** A named group and `match.groups` often say the same with less thought.
- **One large pattern or several small ones.** Several checks with good names give better error messages than one
  pattern that only says "no". *Team advice.*
- **A replacement function** is longer than `"$2-$1"`. For fixed text of your own the string is fine, for text from
  users it is not.
- **`RegExp.escape()` makes text literal, nothing else.** A slow pattern around it stays slow, and the result is no
  protection for HTML, SQL or a shell.

## Common mistakes

- **`test()` with `g`, in a loop or in a shared constant.** Every second answer can be wrong. For a check use no `g`.
- **`new RegExp(input)`.** A dot matches everything, a single `(` is a `SyntaxError`, and the user can write a slow
  pattern. Use `RegExp.escape()`.
- **`template.replace("NAME", input)`.** A name such as `$&` is read as a command, and `$$5` loses a `$`. If
  the search is a pattern with a group, `$1` is a command, too. Use `() => input`.
- **`exec(text).groups` without a check.** No match gives `null`. Use `?.` or check first.
- **`(?<!\$)\d+` for "no price".** In `$10` it finds the `0`. Add `\b`.
- **`\w` for names.** It knows only ASCII. Use `\p{L}` with `u` or `v`.
- **`\p{Emoji}` to find emoji.** The digits have this property too. Use `\p{RGI_Emoji}` with `v`.

## Version

- Named groups, lookbehind and `\p{…}` belong to ES2018, `matchAll()` to ES2020, the `d` flag to ES2022, the `v` flag to
  ES2024. The `v` flag is widely available since 2026-03-18.

> ⚠️ **VERSION-DEPENDENT: `RegExp.escape()`, modifiers, duplicate group names.** ES2025, Baseline newly available
> (2025-05-01, 2025-09-15 and 2024-08-06). All three work in Node.js 24 and 26. In an older engine a modifier or a
> second name is a `SyntaxError` for the whole file, not only for the line.

## Sources

- ECMAScript: [RegExpBuiltinExec](https://tc39.es/ecma262/#sec-regexpbuiltinexec), [`RegExp.escape()`](https://tc39.es/ecma262/#sec-regexp.escape), [GetSubstitution](https://tc39.es/ecma262/#sec-getsubstitution)
- MDN: [Named capturing group](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Named_capturing_group), [Lookbehind assertion](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Lookbehind_assertion), [Modifier](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Modifier), [Character class](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Character_class), [`lastIndex`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/lastIndex), [`sticky`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky), [`replace()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace)
- V8: [RegExp `v` flag](https://v8.dev/features/regexp-v-flag)

## Related files

- [RegExp.js](RegExp.js): basic patterns
- [RegExpDoS.md](../07-Security/RegExpDoS.md): patterns that need extremely long for some texts
- [Unicode.md](Unicode.md): code points, graphemes, normalization
- [Injection.md](../07-Security/Injection.md): why escaping for one place does not help in another
