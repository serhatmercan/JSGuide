# Numbers

Examples: [Numbers.js](Numbers.js)

## What it is

JavaScript has two types for numbers. `number` is a 64 bit binary floating-point value (IEEE 754 binary64): a sign, an
exponent and 53 significant binary digits. `bigint` is an integer without a limit.

A `number` can only hold sums of powers of two. `0.5` and `0.75` fit exactly. `0.1` does not, just as 1/3 does not fit
in decimal digits, so the nearest value is stored. The output hides this, because it shows only as many digits as are
needed to find the same value again.

## When to use it

| Data | Type |
|---|---|
| measurements, percentages, coordinates | `number`, compared with a tolerance |
| counts, indexes, sizes up to 2^53 - 1 | `number` |
| money | `number` with the smallest unit (cents), or `bigint` for very large sums |
| IDs from other systems | text: nobody calculates with an ID |
| 64 bit integers, exact large integers | `bigint` |

The row about IDs is *team advice*. The limits behind it are fact, see Sources.

## How it works

**Safe integers.** From 2^53 on, not every integer has a value of its own: 2^53 and 2^53 + 1 are the same `number`.
`Number.isSafeInteger()` says whether a value is below this limit. A larger ID in a JSON text changes without an error.

**Comparing.** `Number.EPSILON` is the distance from 1 to the next larger number, so it fits only results near 1. The
distance between neighbours grows with the value:

| Comparison with `Number.EPSILON` | Result | Problem |
|---|---|---|
| `0.1 + 0.2` and `0.3` | equal | none |
| `1000.1 + 1000.2` and `2000.3` | different | too strict for large values |
| `1e-20` and `5e-20` | equal | too loose for small values |

A tolerance *relative* to the larger value solves both. Near 0 it becomes worthless, and only a fixed tolerance helps.
The best tolerance comes from the task: for lengths in metres, one millimetre may be enough.

**Rounding.** Four ways, and they do not agree:

| Way | `1.005` to two places | `-2.5` to an integer | Reason |
|---|---|---|---|
| `toFixed()` | `1.00` | `-3` | rounds the stored value, exactly half goes away from 0 |
| `Math.round()` | `1` (with `* 100 / 100`) | `-2` | exactly half goes towards +Infinity |
| `Intl.NumberFormat` | `1.01` | `-3` | rounds the shortest text of the number |
| `Intl.NumberFormat` with `roundingMode: "halfEven"` | `1.00` | `-2` | exactly half goes to the even digit |

`toFixed()` and `format()` return text. `format()` also takes a text such as `"1.005"` and reads it exactly.

**Parsing.** `Number()` wants the whole text to be a number; `parseInt()` and `parseFloat()` read from the left and stop
at the first character that does not fit:

| Text | `Number()` | `parseFloat()` | `parseInt()` |
|---|---|---|---|
| `"12px"` | `NaN` | `12` | `12` |
| `""` | `0` | `NaN` | `NaN` |
| `"1e3"` | `1000` | `1000` | `1` |
| `"0x10"` | `16` | `0` | `16` |

So none of them alone is a check of an input field: exclude the empty text, then use `Number()` and `Number.isFinite()`.

**BigInt.** Calculating with both types in one expression is a `TypeError`, comparing them works: `1n < 2`, `1n == 1`.
Division drops the fraction. `Math` methods and plain `JSON.stringify()` do not accept a `bigint`.

## Trade-offs

- **Cents need a rule for every division.** Ten euros by three is not 333 cents each: someone gets the cent that is
  left. This rule belongs in the code, visible and tested.
- **Not every currency has two places.** `Intl.NumberFormat` knows the number per currency, for example none for the
  yen.
- **BigInt is no better number.** It has no fractions, and it needs a conversion at every border: JSON, `Math`, many
  libraries.
- **A tolerance is not transitive.** `a` near `b` and `b` near `c` does not mean `a` near `c`. Do not use it for
  sorting, grouping or as a key.

## Common mistakes

- **`Math.trunc(19.99 * 100)`.** The product is a little below 1999, so the result is 1998. Read the text and build the
  cents from its digits, or round.
- **`BigInt(9007199254740993)`.** The literal is rounded before `BigInt()` sees it. Write `9007199254740993n` or pass a
  text.
- **`parseInt()` to cut off the fraction.** It makes a text first: `5e-7` becomes 5. Use `Math.trunc()`.
- **`["10", "10"].map(parseInt)`.** The index becomes the base of the number system. Use `.map(Number)`.
- **`x | 0` to cut off the fraction.** It also cuts to 32 bits.
- **`x === NaN`.** Never true. Use `Number.isNaN()`; the global `isNaN()` converts first and calls `"abc"` a `NaN`.
- **`-0` in the output.** `Math.round(-0.4)` is `-0`, and `toLocaleString()` shows the sign. Adding `0` removes it.

## Version

- `BigInt` belongs to ES2020 and is widely available since 2023-03-16 (newly since 2020-09-16).
- `roundingMode` and exact decimal text in `Intl.NumberFormat` are widely available since 2026-02-01 (newly since
  2023-08-01). Both work in Node.js 24 and 26.

> ⚠️ **VERSION-DEPENDENT: `Math.sumPrecise()`.** ES2026, Baseline newly available (2026-04-10). It adds a list without
> the errors between the steps: `[1e20, 0.1, -1e20]` gives `0.1` instead of `0`. The sum of `0.1` and `0.2` stays
> `0.30000000000000004`, because the input is already rounded. Node.js 24.24 and 26.15 do not have it (tested).

## Sources

- ECMAScript: [The Number Type](https://tc39.es/ecma262/#sec-ecmascript-language-types-number-type), [The BigInt Type](https://tc39.es/ecma262/#sec-ecmascript-language-types-bigint-type), [`toFixed()`](https://tc39.es/ecma262/#sec-number.prototype.tofixed), [`Math.round()`](https://tc39.es/ecma262/#sec-math.round)
- ECMA-402: [ToIntlMathematicalValue](https://tc39.es/ecma402/#sec-tointlmathematicalvalue)
- MDN: [`Number`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number), [`Number.EPSILON`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON), [`parseInt()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseInt), [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt), [`Math.sumPrecise()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/sumPrecise)
- V8: [BigInt](https://v8.dev/features/bigint)

## Related files

- [PropertyTesting.js](../09-Testing/PropertyTesting.js): dividing an amount into parts without losing a cent
- [Math.js](Math.js): the methods of `Math`, random numbers
- [JSON.js](JSON.js): large numbers and `BigInt` in JSON
- [Sqlite.js](../06-Node/Sqlite.js): 64 bit integers in a database
- [Coercion.md](../01-Language-Core/Coercion.md): what `+` and `==` convert
