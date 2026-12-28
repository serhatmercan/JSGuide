// ?? against ||: null and undefined, or Every Falsy Value
[0, "", false, null, undefined].map((xValue) => xValue || "default");
// => ["default", "default", "default", "default", "default"]
[0, "", false, null, undefined].map((xValue) => xValue ?? "default");
// => [0, "", false, "default", "default"]

// ?? and ||: The Right Side Runs Only When Needed
const aCalls = [];
const getDefault = () => { aCalls.push("called"); return 10; };

5 ?? getDefault();     // => 5
null ?? getDefault();  // => 10
aCalls;                // => ["called"]

// Trap: ?? Binds Weaker than + and >
const iPrice = 5;

iPrice ?? 0 + 1;    // => 5
(iPrice ?? 0) + 1;  // => 6
iPrice ?? 0 > 3;    // => 5 (not true)

// Mix ?? w/ || or &&: Only w/ Parentheses
// NOTE: new Function() only checks the syntax here, so that this file still runs.
const getSyntax = (sCode) => {
    try {
        new Function(sCode);
        return "valid";
    } catch (oError) {
        return oError.name;
    }
};
const getErrorName = (run) => {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
};
getSyntax("return null || undefined ?? 1");    // => SyntaxError
getSyntax("return (null || undefined) ?? 1");  // => valid

// Logical Assignment: Assigns Only When Needed
const oSettings = { Limit: 0, Title: "", Active: true };

oSettings.Limit ??= 10;        // => 0 (0 is a value)
oSettings.Title ||= "None";    // => None
oSettings.Active &&= "yes";    // => yes
oSettings.Language ??= "en";   // => en

// Logical Assignment: The Setter Is Not Called
// NOTE: oField.Text = oField.Text || "new" always calls it.
let iSetterCalls = 0;
const oField = {
    get Text() { return "old"; },
    set Text(sText) { iSetterCalls++; }
};
oField.Text ||= "new";
iSetterCalls;  // => 0
oField.Text = oField.Text || "new";
iSetterCalls;  // => 1

// Logical Assignment: No Error for const or a Frozen Object, as Long as Nothing Is Assigned
const iFixed = 1;
const oFrozen = Object.freeze({ Limit: 1 });
const setLimit = () => { "use strict"; oFrozen.Limit ??= 2; };
const setTitle = () => { "use strict"; oFrozen.Title ??= "None"; };

iFixed ??= 2;            // => 1
getErrorName(setLimit);  // => no error
getErrorName(setTitle);  // => TypeError (Title is missing, so it is assigned)

// Optional Chaining: Stops the Whole Chain
let iIndex = 0;
const oNone = null;

oNone?.Items[iIndex++].Name.length;  // => undefined
iIndex;                              // => 0 (nothing to the right has run)

// Optional Chaining: Each ?. Checks Only What Is Left of It
const oOrder = { ID: "4711", getID() { return this.ID; } };

oOrder?.Customer;                             // => undefined
getErrorName(() => oOrder?.Customer.Name);    // => TypeError (oOrder exists, Customer does not)
oOrder.Customer?.Name;                        // => undefined
getErrorName(() => (oNone?.Customer).Name);   // => TypeError (the parentheses end the chain)

// Optional Chaining: Call and Index
oOrder.getID?.();                      // => 4711 (this stays oOrder)
oOrder.print?.();                      // => undefined
getErrorName(() => oOrder.ID?.());     // => TypeError (a text is no function)
oOrder["Items"]?.[0];                  // => undefined

// Optional Chaining: What It Does Not Do
getErrorName(() => unknownName?.ID);      // => ReferenceError (the name must exist)
getSyntax("oOrder?.ID = 1");              // => SyntaxError
getSyntax("new oOrder?.Item()");          // => SyntaxError
getSyntax("return oOrder?.print`text`");  // => SyntaxError

// Trap: undefined in a Comparison Is Silent
// NOTE: With > 0 a missing list looks the same as an empty one, with === 0 it does not. See also ./Coercion.js.
const oEmpty = { Items: [] };

oNone?.Items.length > 0;     // => false
oEmpty?.Items.length > 0;    // => false
oNone?.Items.length === 0;   // => false (undefined === 0)
oEmpty?.Items.length === 0;  // => true
!(oNone?.Items.length > 0);  // => true

// Precedence: && before ||
true || false && false;    // => true
(true || false) && false;  // => false

// Trap: ! before in and instanceof
!"Name" in oOrder;           // => false (looks for the key "false")
!("Name" in oOrder);         // => true
!oOrder instanceof Array;    // => false (asks whether false is an array)
!(oOrder instanceof Array);  // => true

// Trap: typeof before +
typeof 1 + 2;    // => number2
typeof (1 + 2);  // => number

// Exponent: From Right to Left
2 ** 3 ** 2;    // => 512
(2 ** 3) ** 2;  // => 64

// Exponent: A Minus on the Left Needs Parentheses
getSyntax("return -2 ** 2");  // => SyntaxError
(-2) ** 2;                    // => 4
-(2 ** 2);                    // => -4
2 ** -1;                      // => 0.5

// Bitwise: One Number Holds Several Flags
const READ = 1 << 0;
const WRITE = 1 << 1;
const DELETE = 1 << 2;
let iRights = READ | WRITE;

iRights;                    // => 3
(iRights & WRITE) !== 0;    // => true
(iRights & DELETE) !== 0;   // => false
iRights |= DELETE;          // => 7 (set)
iRights &= ~WRITE;          // => 5 (remove)
iRights ^= READ;            // => 4 (switch)
iRights.toString(2);        // => "100"

// Trap: === before &
// NOTE: This is DELETE & (DELETE === DELETE), so 4 & true, so 4 & 1.
iRights & DELETE === DELETE;    // => 0
(iRights & DELETE) === DELETE;  // => true

// Trap: Bitwise Operators Keep Only 32 Bits
// NOTE: Math.trunc() cuts the decimals w/out this limit. More about rounding: ./Numbers.js in 02-Data-and-Collections.
5.7 | 0;                    // => 5
-5.7 | 0;                   // => -5
5_000_000_000 | 0;          // => 705032704
Math.trunc(5_000_000_000);  // => 5000000000
2 ** 31 | 0;                // => -2147483648
1 << 31;                    // => -2147483648
1 << 32;                    // => 1 (the count starts again at 32)
NaN | 0;                    // => 0

// Shift Right: w/ and w/out the Sign
-8 >> 1;   // => -4
-8 >>> 1;  // => 2147483644
-1 >>> 0;  // => 4294967295

// BigInt: No 32 Bit Limit
1n << 40n;                      // => 1099511627776n
getErrorName(() => 1n >>> 0n);  // => TypeError (there is no >>> for BigInt)

// Trap: A Line Break after return
// NOTE: JavaScript ends the statement there. The same happens after throw (SyntaxError), break and continue.
function getTotal() {
    return
    5 + 2;
}
getTotal();                      // => undefined
getSyntax("throw\nnew Error()"); // => SyntaxError

// Answer: Open the Bracket on the Same Line
function getSum() {
    return (
        5 + 2
    );
}
getSum();  // => 7

// NOTE: == and + are in ./Coercion.js, BigInt and rounding in ./Numbers.js in 02-Data-and-Collections.
