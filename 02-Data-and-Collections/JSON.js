// VERSION-DEPENDENT: JSON.rawJSON and context.source, ES2026, Baseline newly available (2025-03-31)

function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Text and Value: stringify Writes, parse Reads
const sOrder = JSON.stringify({ ID: 1, Tags: ["new"], Open: true });
sOrder;                      // => {"ID":1,"Tags":["new"],"Open":true}
JSON.parse(sOrder).Tags[0];  // => new
JSON.parse("5");             // => 5 (a number, a text, true or null alone is valid JSON too)

// What Disappears or Changes
// NOTE: The full comparison w/ the other ways to copy an object is in ./Cloning.js.
JSON.stringify({ A: undefined, B: () => 1, C: NaN });  // => {"C":null}
JSON.stringify([undefined, () => 1, NaN]);             // => [null,null,null]
JSON.stringify({ Tags: new Set(["a"]) });              // => {"Tags":{}}
JSON.stringify(-0);                                    // => 0

// Trap: undefined at the Top Gives undefined, Not a Text
JSON.stringify(undefined);                             // => undefined
getErrorName(() => JSON.stringify(undefined).length);  // => TypeError
getErrorName(() => JSON.parse(undefined));             // => SyntaxError
JSON.parse(null);                                      // => null (null becomes the text "null", which is valid)

// Indent: Only for People
JSON.stringify({ ID: 1, Tags: ["a"] }, null, 2).split("\n");
// => ["{", "  \"ID\": 1,", "  \"Tags\": [", "    \"a\"", "  ]", "}"]
JSON.stringify([1], null, "--").split("\n");             // => ["[", "--1", "]"]
JSON.stringify([1], null, 20).split("\n")[1].length;     // => 11 (at most 10 spaces, and the 1)

// Key Order: As in Object.keys, So Equal Data May Give Different Text
JSON.stringify({ b: 1, 2: 1, a: 1, 1: 1 });                          // => {"1":1,"2":1,"b":1,"a":1}
JSON.stringify({ A: 1, B: 2 }) === JSON.stringify({ B: 2, A: 1 });  // => false

// Replacer as a List: Only These Keys
// NOTE: The list holds for every level. A nested key that is not in it is gone.
const oUser = { ID: 1, Name: "John", Password: "xxx", Address: { ID: 7, City: "Rome" } };
JSON.stringify(oUser, ["ID", "Address"]);  // => {"ID":1,"Address":{"ID":7}}

// Replacer as a Function: undefined Removes the Key
const hidePassword = (sKey, xValue) => (sKey === "Password" ? undefined : xValue);
JSON.stringify(oUser, hidePassword);  // => {"ID":1,"Name":"John","Address":{"ID":7,"City":"Rome"}}
// NOTE: A list of allowed keys is safer: a new secret field is then hidden until somebody allows it (team advice).

// Replacer: The First Call Has an Empty Key and the Whole Value
const aCalls = [];
JSON.stringify({ A: [5] }, (sKey, xValue) => {
    aCalls.push(sKey);
    return xValue;
});
aCalls;  // => ["", "A", "0"]

// Trap: The Replacer Gets a Date as Text, because toJSON Runs First
// NOTE: this[sKey] is the original value. An arrow function has no own this, so use function.
const isDateValue = (sKey, xValue) => (xValue instanceof Date ? "date" : xValue);
JSON.stringify({ At: new Date(0) }, isDateValue);  // => {"At":"1970-01-01T00:00:00.000Z"}
JSON.stringify({ At: new Date(0) }, function (sKey, xValue) {
    return this[sKey] instanceof Date ? "date" : xValue;
});  // => {"At":"date"}

// toJSON: An Object Decides Itself What Is Written
class Price {
    constructor(iCents) { this.Cents = iCents; }
    toJSON() { return { Value: this.Cents / 100 }; }
}
JSON.stringify({ Price: new Price(1999) });  // => {"Price":{"Value":19.99}}

// Map and Set: Write Them as Lists
const oStock = new Map([["A", 5]]);
JSON.stringify([...oStock]);                    // => [["A",5]]
new Map(JSON.parse('[["A",5]]')).get("A");      // => 5
JSON.stringify(Object.fromEntries(oStock));     // => {"A":5} (only for text keys)

// Map in Nested Data: A Replacer Writes a Mark, a Reviver Reads It
// NOTE: The mark must be a key that your data never has. For a Set use a second mark in the same way.
const writeMap = (sKey, xValue) => (xValue instanceof Map ? { $Map: [...xValue] } : xValue);
const reviveMap = (sKey, xValue) => (Array.isArray(xValue?.$Map) ? new Map(xValue.$Map) : xValue);
const sShop = JSON.stringify({ ID: 1, Stock: oStock }, writeMap);
sShop;                                          // => {"ID":1,"Stock":{"$Map":[["A",5]]}}
JSON.parse(sShop, reviveMap).Stock.get("A");    // => 5

// Dates: They Come Back as Text
const sEvent = JSON.stringify({ Title: "2026-01-02T00:00:00.000Z", At: new Date(0) });
typeof JSON.parse(sEvent).At;  // => string

// Reviver: Turn Known Keys Back into Dates
const reviveDates = (sKey, xValue) => (sKey === "At" ? new Date(xValue) : xValue);
const oEvent = JSON.parse(sEvent, reviveDates);
oEvent.At.getTime();  // => 0
oEvent.Title;         // => 2026-01-02T00:00:00.000Z (stays text)

// Trap: Everything That Looks like a Date Becomes One, Also a Title
const guessDates = (sKey, xValue) => (/^\d{4}-\d\d-\d\dT/.test(xValue) ? new Date(xValue) : xValue);
JSON.parse(sEvent, guessDates).Title instanceof Date;  // => true

// Reviver: From the Inside to the Outside, undefined Removes the Key
const aKeys = [];
JSON.parse('{"A":{"B":1},"C":2}', (sKey, xValue) => {
    aKeys.push(sKey);
    return xValue;
});
aKeys;  // => ["B", "A", "C", ""]
JSON.parse('{"A":1,"B":2}', (sKey, xValue) => (sKey === "A" ? undefined : xValue));  // => { B: 2 }

// BigInt: An Error, So Decide on a Form
// NOTE: Do not add toJSON to BigInt.prototype. It changes the output for every library in the program.
getErrorName(() => JSON.stringify({ ID: 1n }));  // => TypeError
const writeBigInt = (sKey, xValue) => (typeof xValue === "bigint" ? String(xValue) : xValue);
JSON.stringify({ ID: 12345678901234567890n }, writeBigInt);  // => {"ID":"12345678901234567890"}

// Trap: A Large Number Loses Digits w/out an Error
// NOTE: The JSON text is valid. Only the JavaScript number is too small, see ./Numbers.js.
const sLarge = '{"ID":12345678901234567890}';
JSON.stringify(JSON.parse(sLarge));  // => {"ID":12345678901234567000}

// context.source: The Original Text of a Number
// NOTE: Only simple values have it, not objects and arrays.
const reviveID = (sKey, xValue, { source: sSource }) => (sKey === "ID" ? BigInt(sSource) : xValue);
const oLarge = JSON.parse(sLarge, reviveID);
oLarge.ID;  // => 12345678901234567890n
JSON.parse("[1.50]", (sKey, xValue, oContext) => oContext.source ?? xValue);  // => ["1.50"]

// JSON.rawJSON: Write the Digits as They Are
const writeRaw = (sKey, xValue) => (typeof xValue === "bigint" ? JSON.rawJSON(String(xValue)) : xValue);
JSON.stringify(oLarge, writeRaw);              // => {"ID":12345678901234567890}
getErrorName(() => JSON.rawJSON('{"A":1}'));   // => SyntaxError (only simple values)
// NOTE: The receiver must be able to read such a number. A text is the safer form between systems (team advice).

// Invalid Input: Each of These Is Valid JavaScript, but Not JSON
["[1,]", "{'A':1}", "{A:1}", "[1] // one", "NaN", "0x10", ""].map((sText) => getErrorName(() => JSON.parse(sText)));
// => ["SyntaxError", "SyntaxError", "SyntaxError", "SyntaxError", "SyntaxError", "SyntaxError", "SyntaxError"]

// Invalid Input: An Error That Says What Was Read
// NOTE: The message differs between engines and versions. Never compare it, and keep the original as the cause.
function readJSON(sText, sSource) {
    try {
        return JSON.parse(sText);
    } catch (oError) {
        throw new Error(`No valid JSON in ${sSource}`, { cause: oError });
    }
}
try {
    readJSON("{", "config");
} catch (oError) {
    [oError.message, oError.cause.name];  // => ["No valid JSON in config", "SyntaxError"]
}

// The Same Key Twice: The Last One Wins, and Nobody Tells You
JSON.parse('{"ID":1,"ID":2}');  // => { ID: 2 }

// Trap: "__proto__" Is a Normal Own Key after JSON.parse
// NOTE: The danger comes w/ the next step, a copy by assignment: ./PrototypePollution.js in 07, copyDeep in
// ./Recursion.js in 03.
const oInput = JSON.parse('{"__proto__":{"Admin":true}}');
Object.keys(oInput);                    // => ["__proto__"]
oInput.Admin;                           // => undefined
Object.assign({}, oInput).Admin;        // => true (the assignment has set the prototype)
({ ...oInput }).Admin;                  // => undefined
// NOTE: Valid JSON is not yet valid data. Limits for input from outside are in 07, a check of the fields in
// ./RuntimeValidation.js in 11-TypeScript-Interop.

// More: ./ImportAttributes.js in 10-Modules-and-Tooling (import a JSON file)
