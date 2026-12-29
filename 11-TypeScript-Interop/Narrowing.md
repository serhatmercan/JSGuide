# Narrowing

## What it is

A variable of the type `string | null` can be two things. After `if (sName !== null)` TypeScript knows that it is a
text. This is **narrowing**: your normal checks in the code make the type smaller. It needs no special syntax, and the
checks work at run time too, because they are JavaScript.

## When to use it

- For every value that can be more than one thing: optional fields, results of `find()`, data from outside.
- `unknown` for everything that you did not make yourself. `any` only for a while, with a reason.
- A union with one field that names the kind, instead of an object with ten optional fields.

## How it works

| Check | Narrows to |
|---|---|
| `typeof xValue === "string"` | the simple types; `"object"` still includes `null` |
| `xValue !== null`, `xValue === undefined` | without this value |
| `"ID" in xValue` | an object with this field, whose own type is still `unknown` |
| `oError instanceof Error` | this class |
| `oPayment.Kind === "cash"` | one form of a union |
| `isOrder(xValue)` with the result `xValue is Order` | what the function promises |

**`any` or `unknown`?** Both accept every value. With `any`, everything is allowed afterwards, and it spreads to all
results. With `unknown`, nothing is allowed until you have checked. `JSON.parse()` returns `any`, so write `const
xValue: unknown = JSON.parse(sText)`.

**A forgotten case.** In the last branch of a union nothing may be left. Give the value to a function that accepts
only `never`. If somebody adds a fourth kind of payment, `tsc` names every place that does not know it. The same
function throws at run time, when a newer server sends a kind that the program does not know.

**What strict finds in old code.** We checked 16 lines of old code with `strict: false` and then with single options.
All ten errors were real, or a question that somebody has to answer (own test, 2026-12-29):

| Option of `strict` | Errors | Example |
|---|---:|---|
| `strictNullChecks` | 3 | `aOrders.find(…).Note` without a result |
| `noImplicitAny` | 2 | parameters without a type |
| `strictPropertyInitialization` | 1 | a field that nobody sets |
| `noImplicitThis` | 1 | `this` in a plain function |
| `useUnknownInCatchVariables` | 1 | `oError.message` of anything that was thrown |
| `strictBindCallApply` | 1 | `f.call(undefined, 1)` for a function that wants a text |
| `strictFunctionTypes` | 1 | a function that accepts less than it has to |

Not part of `strict`: `noUncheckedIndexedAccess`. Only with it does `aOrders[5].ID` become an error.

## Trade-offs

- **A guard of your own** is short to use, but TypeScript believes it. `xValue is Order` with a wrong body is a lie
  that no tool finds. Test guards, or build them from the validator.
- **A union makes the code longer** at first. In return, no combination is possible that makes no sense, such as cash
  with a card number.
- **`as` and `!`** are right when you know more than the compiler, for example directly after a check that it does not
  understand. Write the reason next to them *(team advice)*.

## Common mistakes

- **`if (iCount)`** for "is it there?". 0 and `""` are lost. Compare with `undefined`.
- **`typeof xValue === "object"`** without a check for `null`.
- **`as Order` for data from outside.** It checks nothing: see [RuntimeValidation.md](RuntimeValidation.md).
- **`as unknown as number`** to silence an error. The compiler was right most of the time.
- **A check outside of a callback.** If the variable changes later, the knowledge is gone inside. Use a `const`.
- **`default: return ""`** in a `switch`. It hides each new kind. Use `never`.

## Version

- Measured with TypeScript 7.1.2. `strict` is the default since 6.0.

## Sources

- TypeScript: [Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html),
  [`unknown` and other types of functions](https://www.typescriptlang.org/docs/handbook/2/functions.html),
  [`strict`](https://www.typescriptlang.org/tsconfig/strict.html),
  [`noUncheckedIndexedAccess`](https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html),
  [`useUnknownInCatchVariables`](https://www.typescriptlang.org/tsconfig/useUnknownInCatchVariables.html)

## Related files

- [Narrowing.ts](Narrowing.ts): every check and every trap
- [JsDocTypes.md](JsDocTypes.md): the same checks in a JavaScript file
- [TypeStripping.md](TypeStripping.md): why a wrong type does not stop the program
- [Coercion.md](../01-Language-Core/Coercion.md): `typeof`, `== null` and values that count as false
