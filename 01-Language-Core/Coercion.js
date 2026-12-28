// Helper: The Name of the Error
const getErrorName = (run) => {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
};

// To Boolean: Eight Values Are Falsy
[false, 0, -0, 0n, "", null, undefined, NaN].some(Boolean);  // => false

// To Boolean: Everything Else Is Truthy
["0", "false", " ", [], {}, new Boolean(false)].every(Boolean);  // => true

// Trap: Boolean Does Not Read a Text
const sFlag = "false";
Boolean(sFlag);    // => true
sFlag === "true";  // => false

// To Number
["", " 12 ", "12px", "0x1f", "1e3"].map(Number);           // => [0, 12, NaN, 31, 1000]
[null, undefined, true, [], [5], [1, 2], {}].map(Number);  // => [0, NaN, 1, 0, 5, NaN, NaN]

// To Text
[null, undefined, true, -0].map(String);  // => ["null", "undefined", "true", "0"]
[[1, [2, null]], {}].map(String);         // => ["1,2,", "[object Object]"]

// Plus: One Text Is Enough, and Both Become Text
1 + "2";      // => "12"
1 + 2 + "3";  // => "33" (from left to right)
"1" + 2 + 3;  // => "123"
[1] + [2];    // => "12"

// Plus: w/out a Text Both Become Numbers, but a BigInt Stays a BigInt
true + true;    // => 2
1 + null;       // => 1
1 + undefined;  // => NaN
1n + 1n;        // => 2n

// Minus, Times, Divided by: Never a Text
"5" - 2;    // => 3
"5" * "2";  // => 10
"5" - "x";  // => NaN

// Trap: The Value of a Form Field Is a Text
const sQuantity = "2";
sQuantity + 1;          // => "21"
Number(sQuantity) + 1;  // => 3

// Template Literal and + Ask an Object in a Different Order
const oWeight = { valueOf: () => 42, toString: () => "42 kg" };
`${oWeight}`;  // => 42 kg (toString first)
oWeight + "";  // => "42" (valueOf first)
oWeight * 2;   // => 84

// Trap: + and - w/ a Date
const oStart = new Date(0);
typeof (oStart + 1000);  // => string (a Date prefers text here)
oStart - 1000;           // => -1000

// Hints: What the Operator Asks for
const aHints = [];
const oRecorder = {
    [Symbol.toPrimitive](sHint) {
        aHints.push(sHint);
        return 1;
    }
};
const getHint = (run) => {
    run();
    return aHints.splice(0).join();
};
getHint(() => oRecorder + 1);       // => default
getHint(() => `${oRecorder}`);      // => string
getHint(() => oRecorder * 2);       // => number
getHint(() => oRecorder == 1);      // => default
getHint(() => oRecorder < 2);       // => number
getHint(() => oRecorder === 1);     // => "" (nothing is converted)
getHint(() => Boolean(oRecorder));  // => "" (an object is always true)

// Loose Equality: Different Types Become Numbers
"" == 0;         // => true
"0" == 0;        // => true
"" == "0";       // => false (two texts, nothing is converted)
true == "1";     // => true
true == "true";  // => false (1 and NaN)
"1" == 1n;       // => true

// Loose Equality: An Object Becomes a Primitive First
[5] == 5;                            // => true ("5", then 5)
[] == ![];                           // => true ("" and false, both become 0)
({ ID: 1 }) == ({ ID: 1 });          // => false (two objects are never converted)
new String("a") == new String("a");  // => false

// Loose Equality: null and undefined Equal Only Each Other
null == undefined;  // => true
null == 0;          // => false
null == false;      // => false
NaN == NaN;         // => false

// The Useful Case: Missing, but Not 0, "" or false
const isMissing = (xValue) => xValue == null;
[null, undefined, 0, "", false].map(isMissing);  // => [true, true, false, false, false]

// Trap: >= Converts null, == Does Not
null >= 0;  // => true
null > 0;   // => false
null == 0;  // => false

// Less Than: Two Texts Are Compared Character by Character
"10" < "9";  // => true
"10" < 9;    // => false
"B" < "a";   // => true (capital letters come first)

// Trap: Not Less Does Not Mean Greater or Equal
"x" < 5;         // => false
"x" >= 5;        // => false (NaN)
undefined >= 0;  // => false

// TypeError: Where JavaScript Refuses to Guess
getErrorName(() => 1 + 1n);                    // => TypeError
getErrorName(() => +1n);                       // => TypeError
getErrorName(() => "a" + Symbol());            // => TypeError
getErrorName(() => Object.create(null) + "");  // => TypeError (no valueOf, no toString)

// Answer: Convert by Name
1n + BigInt(1);        // => 2n
Number(1n) + 1;        // => 2
String(Symbol("ID"));  // => Symbol(ID)

// A Text and a Comparison Accept a BigInt
1n + "a";  // => "1a"
1n < 2;    // => true

// A Comparison Does Not Turn the BigInt into a Number
const iLimit = 2 ** 53;
const iAboveLimit = 2n ** 53n + 1n;

iAboveLimit > iLimit;          // => true
Number(iAboveLimit) > iLimit;  // => false (the last digit is lost)

// Object.is: No Conversion, and Two Differences from ===
Object.is(NaN, NaN);  // => true
NaN === NaN;          // => false
Object.is(0, -0);     // => false
0 === -0;             // => true
Object.is("1", 1);    // => false
