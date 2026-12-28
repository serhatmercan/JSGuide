// VERSION-DEPENDENT: symbols as WeakMap keys, ES2023, Baseline newly available (2025-12-09)

// Library Land
// Create a Symbol
const UID = Symbol("uid");

const oUser = {
    [UID]: "PI",
    Name: "John",
    Age: 30
};

// Change the Symbol Value
oUser[UID] = "PII";
oUser[UID]; // => PII
Object.keys(oUser).join(", "); // => Name, Age (a symbol is not listed)

// Show Symbol
console.log(oUser); // => { Name: "John", Age: 30, Symbol(uid): "PII" }

// Unique: The Same Description Does Not Make the Same Symbol
Symbol("id") === Symbol("id");  // => false
typeof Symbol("id");            // => symbol

// Description: Only for People, Not for Access
UID.description;       // => uid
UID.toString();        // => Symbol(uid)
Symbol().description;  // => undefined

// Trap: No Automatic Conversion to Text
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
getError(() => `ID: ${UID}`).split(":")[0];     // => TypeError
`ID: ${String(UID)}`;                           // => ID: Symbol(uid)
getError(() => new Symbol("id")).split(":")[0];  // => TypeError

// Registry: Symbol.for Gives the Same Symbol Everywhere in the Program
// NOTE: The registry is shared by all files, so put the name of your project in front.
Symbol.for("guide.id") === Symbol.for("guide.id");  // => true
Symbol.keyFor(Symbol.for("guide.id"));              // => guide.id
Symbol.keyFor(UID);                                 // => undefined (not in the registry)
Symbol.for("guide.id") === Symbol("guide.id");      // => false

// Trap: A Symbol Hides a Property, but It Is Not Private
const SECRET = Symbol("secret");
const oAccount = { Name: "John", [SECRET]: "xxx" };

Object.keys(oAccount);                                        // => ["Name"]
Object.getOwnPropertyNames(oAccount);                         // => ["Name"]
Object.getOwnPropertySymbols(oAccount).length;                // => 1
oAccount[Object.getOwnPropertySymbols(oAccount)[0]];          // => xxx (read w/out knowing SECRET)
Reflect.ownKeys(oAccount).length;                             // => 2
// NOTE: For private data use #name, see ./ClassFeatures.js.

// Loops and JSON Skip Symbol Keys
const aKeys = [];
for (const sKey in oAccount) {
    aKeys.push(sKey);
}
aKeys;                     // => ["Name"]
JSON.stringify(oAccount);  // => {"Name":"John"}

// Trap: A Symbol as a Value Also Gets Lost in JSON
JSON.stringify({ Type: Symbol("order") });    // => {}
JSON.stringify({ Types: [Symbol("order")] });  // => {"Types":[null]}

// Trap: Spread and Object.assign Do Copy Symbol Keys, structuredClone Does Not
({ ...oAccount })[SECRET];                // => xxx
Object.assign({}, oAccount)[SECRET];      // => xxx
SECRET in structuredClone(oAccount);      // => false
getError(() => structuredClone(SECRET)).split(":")[0];  // => DataCloneError

// Constants: A Value That Nobody Can Write by Accident
// NOTE: Only inside one program. For values that go into JSON or a database use text.
const STATUS = Object.freeze({ OPEN: Symbol("open"), DONE: Symbol("done") });
const isDone = (xStatus) => xStatus === STATUS.DONE;
isDone(STATUS.DONE);  // => true
isDone("done");       // => false

// Well-Known Symbols: The Language Asks an Object for These Keys

// Symbol.iterator: for...of and Spread, see ./Iterators.js
const oRange = { *[Symbol.iterator]() { yield 1; yield 2; } };
[...oRange];  // => [1, 2]

// Symbol.asyncIterator: for await, see ./AsyncIteration.js in 04
const oPages = { async *[Symbol.asyncIterator]() { yield "page 1"; yield "page 2"; } };
const oResult = Array.fromAsync(oPages);
oResult instanceof Promise;                      // => true
oResult.then((aPages) => console.log(aPages));  // => ["page 1", "page 2"]

// Symbol.toPrimitive: One Method for All Conversions
// NOTE: Which operator sends which hint is in ./Coercion.md in 01-Language-Core.
const oPrice = {
    Amount: 12.5,
    [Symbol.toPrimitive](sHint) {
        return sHint === "string" ? `${this.Amount} EUR` : this.Amount;
    }
};
`${oPrice}`;   // => 12.5 EUR (hint "string")
oPrice * 2;    // => 25 (hint "number")
oPrice + 1;    // => 13.5 (hint "default")
oPrice > 10;   // => true

// Symbol.toStringTag: The Name in Object.prototype.toString
class Basket {
    get [Symbol.toStringTag]() { return "Basket"; }
}
String(new Basket());                       // => [object Basket]
Object.prototype.toString.call(new Map());  // => [object Map]
Object.prototype.toString.call([]);         // => [object Array]

// Trap: Anyone Can Set the Tag, So It Proves Nothing
Object.prototype.toString.call({ [Symbol.toStringTag]: "Array" });  // => [object Array]
Array.isArray({ [Symbol.toStringTag]: "Array" });                   // => false

// Symbol.hasInstance: What instanceof Answers
class Even {
    static [Symbol.hasInstance](xValue) { return Number.isInteger(xValue) && xValue % 2 === 0; }
}
4 instanceof Even;  // => true
3 instanceof Even;  // => false

// NOTE: Symbol.dispose and Symbol.asyncDispose belong to using, see ./ResourceManagement.js in 01-Language-Core.

// WeakMap: A Symbol as a Key, but Not One from the Registry
// NOTE: Symbol.for can create a registered symbol again at any time, so it never becomes garbage.
const oNotes = new WeakMap();
oNotes.set(UID, "note");
oNotes.get(UID);                                                           // => note
oNotes.set(Symbol.iterator, "well-known").has(Symbol.iterator);            // => true
getError(() => oNotes.set(Symbol.for("guide.id"), "note")).split(":")[0];  // => TypeError
