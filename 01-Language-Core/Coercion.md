# Type Coercion

Examples: [Coercion.js](Coercion.js)

## What it is

*Coercion* is a conversion that you did not write. An operator needs a number, a text or a boolean, gets something else,
and converts it. The rules are fixed and the same in every engine. They surprise because each operator asks for
something different.

## When to use it

| Need | Write |
|---|---|
| "missing" means `null` or `undefined` | `xValue == null`, or `??` for a default |
| any other comparison | `===` |
| a number from a text | `Number(sText)`, then check for `NaN`, see [Numbers.md](../02-Data-and-Collections/Numbers.md) |
| a text from any value | a template literal or `String(xValue)` |
| a condition | `if (sName)` only if every falsy value means "no", also `0` and `""` |

The table is *team advice*; the behaviour behind it is in the next section.

## How it works

**To boolean.** `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined` and `NaN` become `false`. Everything else becomes
`true`, also `"0"`, `"false"`, `[]` and `new Boolean(false)`. The only object that counts as `false` is `document.all`
in a page, kept for very old code.

**To number and to text:**

| Value | `Number()` | `String()` |
|---|---|---|
| `""`, `" "` | `0` | unchanged |
| `"12px"` | `NaN` | unchanged |
| `null` | `0` | `"null"` |
| `undefined` | `NaN` | `"undefined"` |
| `true` | `1` | `"true"` |
| `[]`, `[5]`, `[1, 2]` | `0`, `5`, `NaN` | `""`, `"5"`, `"1,2"` |
| `{}` | `NaN` | `"[object Object]"` |

**An object becomes a primitive first.** The operator gives a *hint* of what it would like:

| Code | Hint | Asked first |
|---|---|---|
| `` `${oValue}` `` | `"string"` | `toString()` |
| `oValue * 2`, `oValue < 2` | `"number"` | `valueOf()` |
| `oValue + 1`, `oValue == 1` | `"default"` | `valueOf()`, but `toString()` for a `Date` |

If the first method gives an object, the other one is asked. An object can take over all three with
`Symbol.toPrimitive`, see [Symbols.js](../03-Functions-and-Patterns/Symbols.js). `===` and a condition convert no
object.

**Plus is two operators.** If one side is a text after this step, both become text. Otherwise both become numeric: a
`BigInt` stays a `BigInt`, every other value becomes a number. `-`, `*` and `/` always calculate. So
`"5" + 2` is `"52"`, and `"5" - 2` is `3`.

**`==` step by step:**

1. The same type on both sides: like `===`.
2. `null` and `undefined` equal each other and nothing else.
3. A boolean becomes a number.
4. An object against a primitive becomes a primitive, with the hint `"default"`.
5. A text against a number becomes a number, against a `BigInt` a `BigInt`.

That explains the famous case `[] == ![]`: `![]` is `false`, which becomes `0`. `[]` becomes `""`, then `0`. It also
explains why `==` has no logic across three values: `"" == 0` and `"0" == 0` are true, but `"" == "0"` compares two
texts.

**`<` has other rules than `==`.** Two texts are compared character by character, so `"10" < "9"` is true. In every
other case both sides become numeric, and `null` becomes `0`. So `null >= 0` is true while `null == 0` is false. A
`BigInt` is compared exactly, also with a number: `2n ** 53n + 1n > 2 ** 53` is true. With `NaN` all four
comparisons (`<`, `>`, `<=`, `>=`) are false.

**Where JavaScript refuses.** `1 + 1n` and `"a" + Symbol()` throw a `TypeError`, because each guess could lose
something. A comparison such as `1n < 2` works.

**`Object.is()`** converts nothing. It differs from `===` in two cases: `NaN` is the same as `NaN`, and `0` is not the
same as `-0`. `Map`, `Set` and `includes()` take the middle way, see [Map.md](../02-Data-and-Collections/Map.md).

## Trade-offs

- **`== null` or a rule without exceptions:** `== null` is short, exact and covers both kinds of "missing". A linter
  rule that allows only this form keeps `==` out of the rest *(team advice)*.
- **`+sText` or `Number(sText)`:** the result is the same, but the name says what happens. With a `BigInt`, `+` throws,
  and `Number()` converts.
- **`!!xValue` or a real question:** `aItems.length > 0` tells the reader more than `!!aItems.length`, and it does not
  change its meaning when the type changes.
- **An own `valueOf()`:** makes `<` and `-` work for your objects. It also makes a wrong `+` or `==` silent. `Temporal`
  chose the opposite: with `+`, `-` and `<` its objects throw a `TypeError`, see
  [Temporal.md](../02-Data-and-Collections/Temporal.md).

## Common mistakes

- **Adding form fields.** `oInput.value + 1` is a text. `*` would have worked, so the bug shows up only with `+`.
  Convert where the value enters your code.
- **`if (iCount)` for "is there a value?"** `0` is a value. Use `!= null` or `Number.isFinite()`.
- **`Boolean("false")`** for a setting. It is `true`. Compare with `"true"`.
- **`Number("")` is `0`.** An empty field becomes a valid number. Check for the empty text first.
- **Sorting or comparing numbers as text.** `"10" < "9"`. See [Sorting.js](../02-Data-and-Collections/Sorting.js).
- **`!(iAge < 18)` for "adult".** With `undefined` this is true, because every comparison with `NaN` is false.
- **`if (sStatus == true)`.** The text `"yes"` becomes `NaN` and never matches. Leave `== true` out.
- **`"" + oValue` as a conversion to text.** It asks `valueOf()` first and fails with a symbol. Use a template literal
  for objects, and `String()` if a symbol is possible.

## Version

- The rules date from the first editions. `Symbol.toPrimitive` and `Object.is()` came with ES2015, `BigInt` with ES2020.
  All are widely available.

## Sources

- ECMAScript: [ToPrimitive](https://tc39.es/ecma262/#sec-toprimitive), [OrdinaryToPrimitive](https://tc39.es/ecma262/#sec-ordinarytoprimitive), [ToBoolean](https://tc39.es/ecma262/#sec-toboolean), [ToNumber](https://tc39.es/ecma262/#sec-tonumber), [IsLooselyEqual](https://tc39.es/ecma262/#sec-islooselyequal), [IsLessThan](https://tc39.es/ecma262/#sec-islessthan), [ApplyStringOrNumericBinaryOperator](https://tc39.es/ecma262/#sec-applystringornumericbinaryoperator)
- MDN: [Data structures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Data_structures) (type coercion), [Equality comparisons and sameness](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Equality_comparisons_and_sameness), [Addition](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Addition), [Less than](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Less_than), [`Symbol.toPrimitive`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/toPrimitive), [Falsy](https://developer.mozilla.org/en-US/docs/Glossary/Falsy)
- Baseline: web-features data 3.51.0 (read 2026-12-28)

## Related files

- [Narrowing.md](../11-TypeScript-Interop/Narrowing.md): what TypeScript learns from `typeof` and `=== null`
- [Condition.js](Condition.js): `??`, `||`, `isNaN` and `Number.isNaN`
- [SwitchCase.js](SwitchCase.js): `switch` compares like `===`
- [Symbols.js](../03-Functions-and-Patterns/Symbols.js): writing `Symbol.toPrimitive`
- [Numbers.md](../02-Data-and-Collections/Numbers.md): parsing, rounding, `BigInt`
- [Map.md](../02-Data-and-Collections/Map.md): the equality of keys
- [Sorting.js](../02-Data-and-Collections/Sorting.js): the order of texts and numbers
