# Runtime Validation

## What it is

Types describe what you expect. At run time they are gone, and a request, a file or a form can hold anything.
**Validation** looks at the real value, at the place where it comes into the program, and lets only data with the right
form pass.

## When to use it

- For everything from outside: the body of a request, the answer of another service, a file, a form, `localStorage`, a
  message from another window, environment variables.
- Not between your own functions. There types and tests are enough.
- In the page it helps the user. Only the check on the server protects.

## How it works

**Once, at the border.** One function reads the text, checks it and returns the data or an error. All functions behind
it get checked data and do not ask again.

```js
const oOrder = readOrder(sBody);  // text in, checked order out, or a ValidationError
```

**Allow, do not forbid.** Describe what is right: this field, this kind, this range. A list of forbidden values is never
complete.

| Question for each field | Example of what gets through without it |
|---|---|
| right kind? | `"7"` instead of `7`, so `+` joins two texts |
| a number that can be used? | `NaN` and `Infinity` have the type `number` |
| in the range? | -5 pieces, a page size of 1,000,000 |
| empty? | `""` and `"   "` are texts |
| too long, too many? | a name with 5 MB |
| unknown fields? | `Admin: true`, or a typing error in an optional field |

**`__proto__`** in JSON becomes a normal own key after `JSON.parse()`. It gets dangerous when it is copied. The check
for unknown fields refuses it, if it asks with `Object.hasOwn()`. With `in`, names like `constructor` would count as
known. See [PrototypePollution.md](../07-Security/PrototypePollution.md).

**Forms and environment variables hold only text.** First turn the text into a number with a strict pattern, then
check the number. `Number("")` is 0, so an empty field would be a valid amount. `"false"` is true in a condition. Read
environment variables by name, once, at the start: then a wrong one stops the start and not the first order at night.

**A useful message** names the path and the expected kind: `order.Items[0].Count: must be from 1 to 100`. It reports all
errors at once, and it does not repeat the value: that may be a password, or a megabyte of text.

**Form and rule are two things.** "Count is an integer from 1 to 100" is form. "A paid order cannot be changed" is a
rule of the program and needs more than the data itself.

## Trade-offs

| | Own small validator | Library with schemas |
|---|---|---|
| size | about 45 lines in the example | a dependency with updates |
| fits | a few forms of data | many forms, dates, unions, translated messages |
| type and check | written twice | the type can come from the schema |

- Libraries, only as names *(third-party, not tested here)*: [Ajv](https://ajv.js.org/) for JSON Schema,
  [Zod](https://zod.dev/).
- **Refuse or ignore unknown fields?** Refuse them in requests to you. In the answer of another service ignore them,
  or its next new field stops your program *(team advice)*.

## Common mistakes

- **`JSON.parse(sText) as Order`.** This is a promise to the compiler, not a check.
- **`typeof xValue === "object"`** without `null` and arrays.
- **`Number(sText)` as a check.** `""` gives 0, `"0x10"` gives 16.
- **Checked, but the raw value used.** Work with what the function returns.
- **Validation instead of escaping.** `O'Brien` is a valid name and still breaks a query that is put together from
  texts. See [Injection.md](../07-Security/Injection.md).
- **No limit before parsing.** The whole text is in memory before the first check. Stop reading at a size: see
  [HttpServer.md](../06-Node/HttpServer.md).

## Version

- Nothing special: the example runs with Node.js 24.0 and later.

## Sources

- OWASP: [Input Validation Cheat
  Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
- MDN: [`JSON.parse()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse),
  [`FormData.get()`](https://developer.mozilla.org/en-US/docs/Web/API/FormData/get),
  [`Number.isSafeInteger()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isSafeInteger)
- Node.js: [`process.env`](https://nodejs.org/docs/latest-v24.x/api/process.html#processenv)

## Related files

- [RuntimeValidation.js](RuntimeValidation.js): the validator, and JSON, form and environment
- [Narrowing.md](Narrowing.md): `unknown` and guards for the type side
- [TypeStripping.md](TypeStripping.md): why types are gone
- [JSON.js](../02-Data-and-Collections/JSON.js): what JSON loses
- [Forms.js](../05-Browser-Platform/Forms.js): checks in the page
