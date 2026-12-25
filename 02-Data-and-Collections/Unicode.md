# Unicode

Examples: [Unicode.js](Unicode.js)

## What it is

A string is a list of 16 bit numbers, the *code units* of UTF-16. A *code point* is a number that Unicode gives to a
character, up to U+10FFFF; above U+FFFF it needs two code units, a *surrogate pair*. A *grapheme* is what a person sees
as one character. It can consist of many code points.

| Text | Code units (`length`) | Code points | Graphemes |
|---|---|---|---|
| `abc` | 3 | 3 | 3 |
| one smiley | 2 | 1 | 1 |
| e and a separate accent | 2 | 2 | 1 |
| one flag | 4 | 2 | 1 |
| family emoji (three people) | 8 | 5 | 1 |

## When to use it

| Task | Count or method |
|---|---|
| position from `indexOf()`, `slice()` with this position | code units |
| "at most 20 characters" for people, cut a preview | graphemes, `Intl.Segmenter` |
| limit of a database or a protocol | what the other side counts, often bytes, see [Buffers.js](../06-Node/Buffers.js) |
| compare or search text from different sources | `normalize("NFC")` on both sides |
| text for a URL, a file or another system | `isWellFormed()` or `toWellFormed()` first |

## How it works

**What counts what.** `length`, indexes, `slice()`, `indexOf()` and `split("")` use code units. `for...of`, spread,
`Array.from()` and `codePointAt()` use code points. Only `Intl.Segmenter` knows graphemes.

**Cutting.** Starting a `slice()` at an index from `indexOf()` is safe, because the found text begins there. A fixed
number is not: it can cut a surrogate pair in two or separate an accent from its letter. `containing(iIndex)` of the
segments finds the grapheme at a position, and with it the last safe place before it.

**Lone surrogates.** Half a surrogate pair stands for no character, but JavaScript allows it in a string. The problem
shows later and in different ways:

| Step with half a pair | Result |
|---|---|
| `encodeURIComponent()` | `URIError` |
| `TextEncoder` | the replacement character U+FFFD, without an error |
| `JSON.stringify()` | an escape such as `\ud83d` |
| `toWellFormed()` | U+FFFD, on purpose |

**Normalization.** `é` can be one code point or `e` plus an accent. Both look the same, but they are not equal, not one
entry in a `Set` and not found by `includes()`.

| Form | Effect |
|---|---|
| NFC | combines, usually the shorter form |
| NFD | splits letters and marks |
| NFKC, NFKD | also replace look-alikes: the ligature `ﬁ` becomes `fi`, `x²` becomes `x2` |

NFC and NFD keep the meaning. NFKC and NFKD lose information and are for searching, never for storing. Joining two
normalized texts can give one that is not normalized, so normalize after joining.

**Case.** `ß` becomes `SS`, so the text grows and the way back gives `ss`. `İ` in lower case has two code points.
Turkish has two different letters i, with and without a dot: `"I".toLocaleLowerCase("tr")` gives `ı`, `toLowerCase()`
always gives `i`.

## Trade-offs

- **Normalizing changes the text.** For names and documents, store what the user has typed and keep a normalized form
  beside it for searching. *Team advice.*
- **Graphemes are an approximation.** The rules come from Unicode and are part of the engine (ICU). Another version may
  count a new emoji differently, so do not store the number.
- **A grapheme has no maximum length.** One letter can carry any number of marks. A limit in graphemes does not limit
  the storage; set a second limit in bytes, as UAX 29 recommends too.
- **Removing accents is only for searching.** It works for letters that NFD can split. `Ł` and `ø` stay as they are.

## Common mistakes

- **`text.length > 20` as a limit for people.** A family emoji counts 8. Count graphemes.
- **`split("").reverse()`.** It turns surrogate pairs around and destroys them. `[...text]` saves the pairs, but not
  letters with a separate accent.
- **An index from `toLowerCase()` used in the original.** After `İ` all positions are shifted. Search in the same text
  that you cut.
- **`toLowerCase()` on both sides to compare without case.** `STRASSE` and `straße` stay different. Use a collator, see
  [Sorting.js](Sorting.js).
- **`toLocaleLowerCase()` without a language for keys.** The result depends on the computer: `ID` becomes `ıd` on a
  Turkish system. Use `toLowerCase()` for keys, commands and file types.
- **`.` in a pattern without the `u` or `v` flag.** It matches half an emoji.

## Version

- `normalize()` belongs to ES2015, `isWellFormed()` and `toWellFormed()` to ES2024. The two are widely available since
  2026-04-24.
- `Intl.Segmenter` is part of ECMA-402 and widely available since 2026-10-16. All of them work in Node.js 24 and 26.

## Sources

- ECMAScript: [The String Type](https://tc39.es/ecma262/#sec-ecmascript-language-types-string-type), [`normalize()`](https://tc39.es/ecma262/#sec-string.prototype.normalize), [`toLowerCase()`](https://tc39.es/ecma262/#sec-string.prototype.tolowercase), [`isWellFormed()`](https://tc39.es/ecma262/#sec-string.prototype.iswellformed)
- Unicode: [UAX 15, Normalization Forms](https://www.unicode.org/reports/tr15/), [UAX 29, Text Segmentation](https://www.unicode.org/reports/tr29/)
- MDN: [`String`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String), [`normalize()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize), [`Intl.Segmenter`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter)

## Related files

- [String.js](String.js): the methods of strings
- [RegExpAdvanced.js](RegExpAdvanced.js): `\p{…}`, whole emoji, the `v` flag
- [Sorting.js](Sorting.js): the order of a language with `Intl.Collator`
- [Buffers.js](../06-Node/Buffers.js): bytes, encodings, a character cut in half
