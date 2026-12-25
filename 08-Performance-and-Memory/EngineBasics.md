# Engine Basics

## What it is

V8, the engine in Node.js and Chrome, guesses. It watches which objects and values reach a piece of code and compiles
fast code for exactly these. This chapter shows what it watches: the hidden class of an object, the kind of an array,
and the number of different shapes at one place in the code.

> ⚠️ **VERSION-DEPENDENT: V8 details, no promise.** Nothing here is part of JavaScript. Other engines work in another
> way, and V8 can change each point with any version. Clean code matters more. Use this chapter to understand a
> measurement, not as a style guide.

## When to use it

- A profile shows a hot function, and the reason is not the algorithm. Check that first, see
  [Complexity.md](Complexity.md).
- A benchmark gives different numbers for the same code, see [Benchmarking.md](Benchmarking.md).
- You write code that runs millions of times: a parser, a table with calculations, a library.

For all other code, one habit is enough: create objects of one kind in one place, with all fields, in the same order.
This also reads better.

## How it works

**Hidden classes.** Each object points to a hidden class, also called shape or map. It stores the names of the
properties and the position of each value. Objects that get the same properties in the same order share it. With it,
`oOrder.Price` becomes "check the class, read position 1" instead of a search by name.

```js
const oFirst = { ID: 1, Price: 10 };
const oSecond = { ID: 2, Price: 20 };  // same hidden class
const oThird = { Price: 30, ID: 3 };   // other order: another hidden class
const oFourth = { ID: 4 };
oFourth.Price = 40;                    // added later: another one again
```

A field that is sometimes missing also gives a second class, a field with the value `undefined` does not.
`Object.freeze()` and `Object.setPrototypeOf()` lead to another class as well. The hidden class refers to the prototype,
so code compiled for the old class no longer fits.

**Numbers in fields.** The class also remembers the kind of value. A field that held only small whole numbers and then
gets `0.5` leads to a new class. V8 moves the old objects over later, when they are used.

**Fast and slow properties.** `delete` moved an object to dictionary mode in every test, also for the property added
last. A dictionary finds each value by its name and does not share its layout with other objects. The same happens to an
object that is used like a table: with computed names, from 20 names on in a simple loop. Use a `Map` for this.

```js
const { Password, ...oPublic } = oUser;  // a new object with fast properties, instead of delete
```

**Kinds of arrays.** V8 stores the elements by what they have in common, and the way goes only from special to general:

| Array | Kind |
|---|---|
| `[1, 2, 3]` | packed, small whole numbers (SMI) |
| after `push(4.5)`, `push(-0)` or `push(NaN)` | packed, double |
| after `push("x")` | packed, any value |
| `new Array(3)`, after `delete aList[1]` or `aList[5] = 1` | the same kinds, but holey |
| `aList[9999] = 1` on an empty array | dictionary |

Removing the `4.5` does not bring the old kind back, and filling the holes one by one does not make the array packed.
Once all values are there, `toSorted()`, `fill()` over the whole array, or a new array filled with `push()` gives a
packed one. A copy with `[...aList]` or `slice()` stayed holey.

**One place, many shapes.** V8 remembers the shapes that each place in the code has seen. One shape is monomorphic, a
few are polymorphic: V8 checks one after the other. With too many the place is megamorphic, and V8 uses a general
search. In the test below, the jump came with the fifth shape.

**Optimizing and falling back.** Code starts in the interpreter Ignition. Sparkplug translates it quickly to machine
code, Maglev and then TurboFan compile hot functions with the help of what V8 has seen. This fast code contains checks.
When a check fails, for example because an object has a new shape, V8 throws the fast code away and continues with the
slow one. This is called deoptimization. The function can be optimized again, now for both shapes.

## Trade-offs

| Choice | Gain | Price |
|---|---|---|
| all fields in the constructor | one shape, visible structure | fields with `undefined` or a neutral value |
| copy without a field instead of `delete` | fast properties | a new object each time |
| `Map` instead of an object as a table | made for adding and removing | `JSON.stringify()` does not write its entries |
| own function per shape | one shape per place | code twice; only for a measured hot spot |

A single deoptimization is normal. It is a problem only if it repeats in hot code *(team advice)*.

## Common mistakes

- **Tuning without a profile.** Most code never becomes hot. There, none of this can be measured.
- **Optional fields added in branches.** Two optional fields can already give four shapes or more. Set them all in one
  place.
- **`delete` to clean up** objects in a hot path. Set the field to `undefined` or copy the rest. In code that runs
  rarely, `delete` is fine.
- **`null` or `undefined` as a start value for a number.** In the test, V8 then stored the field as "any value". The
  same field started with a number was stored as a small whole number, and as a double after `0.5`. The program gives
  the same results in both cases.
- **Loops that read behind the end** (`i <= aList.length`). V8 must then search the prototype chain, and the extra
  `undefined` usually makes the result wrong too.
- **Fear of holes.** The V8 team itself calls the difference too small to notice in most real code. The table below
  agrees.
- **`--allow-natives-syntax` in production.** Functions like `%HaveSameMap()` are for tests in a separate process. They
  are internal and can change or disappear.

## Performance

Measured on one computer, each case in its own process, one after the other, median of 21 rounds, four starts. The table
shows the range:

| One read in a warm loop, Windows 11 | Node.js 24.24 | Node.js 26.15 |
|---|---:|---:|
| property, 1 shape | 0.9 to 1.2 ns | 0.8 ns |
| property, 4 shapes | 1.4 to 1.5 ns | 1.3 to 1.4 ns |
| property, 5 shapes | 5.3 to 6.3 ns | 5.3 to 6.5 ns |
| property, 32 shapes | 5.2 to 7.1 ns | 5.1 to 6.0 ns |
| array, packed SMI | 0.9 ns | 0.6 ns |
| array, holey SMI | 0.9 ns | 0.8 to 1.0 ns |
| array in dictionary mode | 45 to 64 ns | 47 to 60 ns |
| two properties, untouched object | 1.7 ns | 1.1 to 1.2 ns |
| two properties, after `delete` of another one | 13 to 14 ns | 12 to 15 ns |

One million reads of a property with five shapes instead of one cost about 5 ms more. That counts in a loop over
millions of values, not in a click handler.

## Version

- Tested in Node.js 24.0, 24.24 and 26.15 (V8 13.6 and 14.6) in a second process with `--allow-natives-syntax`; the
  start values of fields with `--trace-generalization` in 24.24 and 26.15.
- A difference between them: `undefined` in an array of numbers makes it "any value" in Node.js 24, but keeps it double
  and holey in 26.
- The V8 articles give small whole numbers 31 bits. In Node.js on 64-bit Windows, `2 ** 30` was still stored as one, `2
  ** 31` was not.
- The articles are from 2016 to 2023, some with later notes. Where they and the test differ, this chapter follows the
  test.

## Sources

- V8: [Fast properties](https://v8.dev/blog/fast-properties), [Elements kinds](https://v8.dev/blog/elements-kinds), [Hidden classes](https://v8.dev/docs/hidden-classes), [The story of a V8 performance cliff in React](https://v8.dev/blog/react-cliff)
- V8, the compilers: [Ignition](https://v8.dev/blog/ignition-interpreter), [Ignition and TurboFan](https://v8.dev/blog/launching-ignition-and-turbofan), [Sparkplug](https://v8.dev/blog/sparkplug) (first sections), [Maglev](https://v8.dev/blog/maglev) (up to register allocation)

## Related files

- [Benchmarking.md](Benchmarking.md): why the order of the candidates changes the result
- [Profiling.md](Profiling.md): find the hot function first
- [Complexity.md](Complexity.md): the larger gain in most cases
- [Map.js](../02-Data-and-Collections/Map.js): the table with changing keys
- [Prototypes.md](../03-Functions-and-Patterns/Prototypes.md): what `Object.setPrototypeOf()` costs
