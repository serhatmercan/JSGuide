# Prototype Pollution

Examples: [PrototypePollution.js](PrototypePollution.js)

## What it is

Outside data that is used as a property *name* reaches `Object.prototype` and changes it. After that, nearly every object
in the process seems to have the new property. The attack has two parts: a **source** that writes to the prototype,
and a **gadget**, which is normal code that reads a missing property and trusts the result.

## When to use it

Check code for this problem when it:

- merges, clones or extends objects recursively, for example settings from a request
- writes to a path such as `Page.Size` that comes from outside
- uses a plain object as a lookup table with names from outside
- reads optional settings from objects, such as `if (oOptions.IsAdmin)`

## How it works

```js
oTarget[sKey1][sKey2] = xValue;  // sKey1 = "__proto__": writes to Object.prototype
```

`__proto__` is an accessor on `Object.prototype`. Reading it returns the prototype, so the second key is written
there. `constructor` followed by `prototype` leads to the same object without `__proto__`.

| Operation with an own key `__proto__` | Result |
|---|---|
| `JSON.parse()` | a normal own property, no harm yet |
| spread `{ ...oData }` | a normal own property (it *defines* properties) |
| `Object.assign({}, oData)` | the prototype of this one object changes (it *assigns* properties) |
| recursive merge with `oTarget[sKey]` | `Object.prototype` changes, so all objects are affected |

Each defence covers one part of the problem:

| Defence | What it does not stop |
|---|---|
| read only known keys, and only own properties | nothing left to stop, if every level is checked |
| go down only into own properties (`Object.hasOwn()`) | code in other packages that merges without this check |
| `Map` for names from outside | objects that you build from the map later |
| `Object.create(null)`, `{ __proto__: null }` | pollution of other objects; nested objects are normal again |
| `--disable-proto=delete` | the way over `constructor.prototype` |
| `Object.freeze(Object.prototype)` | changes to `Array.prototype` and other prototypes |

## Trade-offs

- **Known keys or forbidden keys:** a list of known keys needs work for each new field, but it also catches typing errors
  and other unwanted data. A list of forbidden keys is only for code that must accept any name.
- **`Map` or an object without a prototype:** a `Map` has no special names, but `JSON.stringify()` writes it as `{}`.
  An object without a prototype works with JSON and has no `toString()`, so a template literal with it throws.
- **Freezing `Object.prototype`:** strong and one line, but it has a side effect. Assigning an own `toString` to a normal
  object then fails, in strict mode with a `TypeError`. Some packages do this. Load polyfills first, and test the
  whole application.
- **`--disable-proto`:** cheap as an additional layer. `delete` removes the accessor, `throw` makes every use fail
  with `ERR_PROTO_ACCESS`, which helps to find old code.
- **Own merge or a library:** a maintained library has met more cases than your function *(team advice)*. Keep it up
  to date: this problem was found in many of them.

## Common mistakes

- **Only `__proto__` is blocked.** `constructor.prototype` stays open.
- **Text of the JSON searched for `__proto__`.** JSON can write the same key with `\u` escapes. Check the keys after
  parsing.
- **`Object.assign()` thought to be safe** because it is not recursive. The one object still gets a foreign prototype, and
  a check such as `oUser.IsAdmin` reads it.
- **`for...in` without a check.** It also visits enumerable properties of the prototype, so polluted ones too. Use
  `Object.keys()`.
- **`oData.hasOwnProperty(sKey)`** on outside data. The data can bring its own `hasOwnProperty`. Use
  `Object.hasOwn()`.
- **`if (oPrices[sName])` as an "exists" check.** `constructor` and `toString` exist in every normal object.
- **Destructuring defaults as a defence.** `{ Admin = false }` uses the default only for `undefined`, so a polluted
  value wins. Test with `Object.hasOwn()` first, as `readSettings` in the example does.
- **Only the server is checked.** The same happens in the page, with values from the URL. The result there is often
  [XSS](XSS.md).

## Version

- `Object.hasOwn()`: ES2022. `__proto__` in an object literal is syntax and is not affected by `--disable-proto`.
- The accessor `Object.prototype.__proto__` is marked as legacy and optional in ECMAScript.
- `--disable-proto`: Node.js 12.17 and 13.12. `--frozen-intrinsics` freezes all built-in prototypes, but it is
  experimental.

## Sources

- ECMAScript: [`Object.prototype.__proto__`](https://tc39.es/ecma262/#sec-object.prototype.__proto__),
  [`JSON.parse()`](https://tc39.es/ecma262/#sec-json.parse), [`Object.assign()`](https://tc39.es/ecma262/#sec-object.assign),
  [CopyDataProperties](https://tc39.es/ecma262/#sec-copydataproperties)
- MDN: [Prototype pollution](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/Prototype_pollution)
- Node.js: [Security best practices](https://nodejs.org/en/learn/getting-started/security-best-practices),
  [`--disable-proto`](https://nodejs.org/api/cli.html#--disable-protomode)
- OWASP (read 2026-12-23): [Prototype Pollution Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html)

## Related files

- [Object.js](../02-Data-and-Collections/Object.js), [Map.js](../02-Data-and-Collections/Map.js): the basics
- [Fundamentals.js](../01-Language-Core/Fundamentals.js): prototypes and copies of objects
- [PropertyDescriptors.js](../02-Data-and-Collections/PropertyDescriptors.js): assign and define
- [RuntimeValidation.md](../11-TypeScript-Interop/RuntimeValidation.md): accepting only known keys
