function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Storage: 0.1 Is Only the Nearest Value That Fits
0.1 + 0.2;            // => 0.30000000000000004
0.1 + 0.2 === 0.3;    // => false
(0.1).toFixed(20);    // => 0.10000000000000000555 (what is really stored)
0.5 + 0.25 === 0.75;  // => true (halves, quarters and eighths fit exactly)

// Trap: Number.EPSILON as a Fixed Tolerance
// NOTE: It is the distance from 1 to the next number. At 2000 the distance is larger, at 1e-20 far smaller.
const isNearEpsilon = (fA, fB) => Math.abs(fA - fB) < Number.EPSILON;
isNearEpsilon(0.1 + 0.2, 0.3);           // => true
isNearEpsilon(1000.1 + 1000.2, 2000.3);  // => false (too strict)
isNearEpsilon(1e-20, 5e-20);             // => true (too loose, one is five times the other)

// Tolerance: One Part That Grows w/ the Values, One Fixed Part for Values near 0
function isNear(fA, fB, fRelative = 1e-9, fAbsolute = 0) {
    return Math.abs(fA - fB) <= Math.max(fRelative * Math.max(Math.abs(fA), Math.abs(fB)), fAbsolute);
}
isNear(1000.1 + 1000.2, 2000.3);     // => true
isNear(1e-20, 5e-20);                // => false
isNear(0.1 + 0.2 - 0.3, 0);          // => false (near 0 the relative part is worth nothing)
isNear(0.1 + 0.2 - 0.3, 0, 0, 1e-9);  // => true

// Better: Take the Tolerance from the Task
const isSameLength = (fA, fB) => Math.abs(fA - fB) < 0.001;  // metres, so one millimetre
isSameLength(1.1 + 2.2, 3.3);  // => true

// Safe Integers: Exact up to 2 ** 53 - 1
2 ** 53 === 2 ** 53 + 1;                 // => true
Number.MAX_SAFE_INTEGER;                 // => 9007199254740991
Number.isSafeInteger(2 ** 53);           // => false
Number("9007199254740993");              // => 9007199254740992 (another ID, and no error)

// Trap: Bit Operators Cut to 32 Bits
2 ** 31 | 0;            // => -2147483648
Math.trunc(2 ** 31);    // => 2147483648

// BigInt: Integers w/out a Limit
2n ** 64n;                               // => 18446744073709551616n
BigInt("9007199254740993") + 1n;         // => 9007199254740994n
7n / 2n;                                 // => 3n (the rest is dropped)
typeof 1n;                               // => bigint

// Trap: BigInt of a Number That Has Already Lost Its Digits
BigInt(9007199254740993);    // => 9007199254740992n (the literal was rounded first)
BigInt("9007199254740993");  // => 9007199254740993n

// Mixing: Calculate Never, Compare Yes
getErrorName(() => 1n + 1);        // => TypeError
getErrorName(() => Math.max(1n));  // => TypeError
getErrorName(() => BigInt(1.5));   // => RangeError
1n + BigInt(1);                    // => 2n
[1n < 2, 1n == 1, 1n === 1];       // => [true, true, false]
// NOTE: 64 bit values from a database are in ./Sqlite.js in 06, BigInt in JSON is in ./JSON.js.

// Money: Count the Smallest Unit
19.99 * 3;                      // => 59.97
19.99 * 100;                    // => 1998.9999999999998
1.1 * 3;                        // => 3.3000000000000003
const iPriceCents = 1999;
const iTotalCents = iPriceCents * 3;
iTotalCents;                    // => 5997

// Money: From Text to Cents w/out a Calculation w/ Fractions
function parseCents(sAmount) {
    const oMatch = /^(\d+)(?:\.(\d{1,2}))?$/.exec(sAmount);
    if (oMatch === null) {
        throw new RangeError(`No amount: ${sAmount}`);
    }
    return Number(oMatch[1]) * 100 + Number((oMatch[2] ?? "").padEnd(2, "0"));
}
["19.99", "19.9", "19"].map(parseCents);  // => [1999, 1990, 1900]
getErrorName(() => parseCents("1.005"));  // => RangeError
Math.trunc(19.99 * 100);                  // => 1998 (one cent is gone)

// Money: Divide and Lose No Cent
function split(iCents, iParts) {
    const iBase = Math.floor(iCents / iParts);
    const iRest = iCents % iParts;
    return Array.from({ length: iParts }, (_, i) => iBase + Number(i < iRest));
}
split(1000, 3);  // => [334, 333, 333]

// Money: Show It, the Currency Knows Its Decimal Places
const formatCents = (iCents, sCurrency) => {
    const oFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: sCurrency });
    return oFormat.format(`${iCents}E-${oFormat.resolvedOptions().maximumFractionDigits}`);
};
formatCents(1999, "EUR");  // => €19.99
formatCents(1999, "JPY");  // => ¥1,999 (no decimal places)

// Rounding: toFixed Rounds the Stored Value
// NOTE: 1.005 is stored a little below 1.005, and 8.345 a little above 8.345.
(1.005).toFixed(20);           // => 1.00499999999999989342
(1.005).toFixed(2);            // => 1.00
(8.345).toFixed(2);            // => 8.35
typeof (1.005).toFixed(2);     // => string
Math.round(1.005 * 100) / 100;  // => 1

// Rounding: Exactly Half
Math.round(2.5);         // => 3
Math.round(-2.5);        // => -2 (always up, towards +Infinity)
(-2.5).toFixed(0);       // => -3 (away from 0)

// Rounding: Intl.NumberFormat w/ a Named Rule
// NOTE: It rounds the shortest text of the number, here 1.005, and not the stored value.
const roundText = (xValue, iDigits, sMode) => new Intl.NumberFormat("en-US", {
    minimumFractionDigits: iDigits, maximumFractionDigits: iDigits, roundingMode: sMode, useGrouping: false
}).format(xValue);
roundText(1.005, 2, "halfExpand");                    // => 1.01 (half goes away from 0)
roundText("1.005", 2, "halfExpand");                  // => 1.01 (a text is read exactly, also w/ 30 digits)
["2.5", "3.5"].map((s) => roundText(s, 0, "halfEven"));  // => ["2", "4"]
roundText("-2.5", 0, "halfExpand");                   // => -3
roundText("1.009", 2, "trunc");                       // => 1.00

// Parsing: Number Wants the Whole Text, parseInt and parseFloat Take What Fits
[Number("12px"), parseInt("12px", 10), parseFloat("1.5px")];  // => [NaN, 12, 1.5]
[Number("1,5"), parseFloat("1,5")];                           // => [NaN, 1] (a comma is no decimal point)
[Number("0x10"), parseFloat("0x10"), parseInt("0x10")];       // => [16, 0, 16]

// Trap: Empty Text Is 0
[Number(""), Number("  "), Number(null)];  // => [0, 0, 0]
parseFloat("");                            // => NaN

// Trap: parseInt Makes a Text First
String(0.0000005);              // => 5e-7
parseInt(0.0000005);            // => 5
Math.trunc(0.0000005);          // => 0
["10", "10", "10"].map(parseInt);  // => [10, NaN, 2] (the index becomes the base)

// Input Field: Accept Only a Real Number
function readNumber(sText) {
    const fValue = sText.trim() === "" ? NaN : Number(sText);
    if (!Number.isFinite(fValue)) {
        throw new RangeError(`No number: "${sText}"`);
    }
    return fValue;
}
readNumber(" 1.5 ");                                                    // => 1.5
["", "12px", "Infinity"].map((s) => getErrorName(() => readNumber(s)));
// => ["RangeError", "RangeError", "RangeError"]

// NaN: Not Equal to Itself
NaN === NaN;                                 // => false
[isNaN("abc"), Number.isNaN("abc")];         // => [true, false] (isNaN converts first)
[[NaN].includes(NaN), [NaN].indexOf(NaN)];   // => [true, -1]
Math.max(1, NaN, 3);                         // => NaN (one NaN spoils the result)

// -0: Equal to 0 and Still Different
Math.round(-0.4);            // => -0
0 === -0;                    // => true
Object.is(0, -0);            // => false
[1 / 0, 1 / -0];             // => [Infinity, -Infinity]
String(-0);                  // => 0
(-0).toLocaleString("en-US");  // => -0
(-0 + 0).toLocaleString("en-US");  // => 0 (adding 0 removes the sign)

// Sum: The Error Grows w/ Every Step
// NOTE: Math.sumPrecise is an answer for engines that have it, see Numbers.md. Integers have no such error.
Array(10).fill(0.1).reduce((fSum, fValue) => fSum + fValue, 0);  // => 0.9999999999999999
[1e20, 0.1, -1e20].reduce((fSum, fValue) => fSum + fValue, 0);   // => 0
