// Nullish Coalescing
// NOTE: ?? replaces only null and undefined, || replaces every falsy value, also 0 and "".
const oSettings = { Count: 0 };
const iCount = oSettings.Count ?? 10;      // => 0
const iOtherCount = oSettings.Count || 10; // => 10
const sValue = oSettings.Title ?? "";      // => ""

// isNaN
const iAge = 10;
const sMessage = isNaN(iAge) ? "Input is not a number" : (iAge < 18 ? "Too Young" : "Old Enough"); // => "Too Young"

// Trap: isNaN as a Check of the Input
// NOTE: isNaN() converts first, so null, "" and [] count as 0. A BigInt such as 5n ends in a TypeError.
const xNoAge = null;
const sNoAgeMessage = isNaN(xNoAge) ? "Not a number" : (xNoAge < 18 ? "Too Young" : "Old Enough"); // => "Too Young"

// Number.isFinite
// NOTE: It converts nothing. For a text from a form see ./Numbers.js in 02-Data-and-Collections.
Number.isFinite(10);   // => true
Number.isFinite(null); // => false
Number.isFinite("");   // => false
Number.isFinite(5n);   // => false

// Number.isNaN
// NOTE: isNaN() converts the value to a number first, Number.isNaN() is true only for the value NaN
isNaN("John");        // => true
Number.isNaN("John"); // => false
Number.isNaN(NaN);    // => true

// Logical Operators
// OR
// NOTE: || also replaces 0 and "". Use ?? if they are valid values.
const sUserInput = "";
const sDefaultUserInput = sUserInput || "John"; // => "John"

// AND
const bLoggedIn = true;
const aBooks = bLoggedIn && ["Books"]; // => ["Books"]

const sEnteredValue = "";
const sDefaultEnteredValue = sEnteredValue && "John"; // => ""

// Double NOT
const sUserName = "JDOE";
const bIsUserNamePresent = !!sUserName; // => true
const bIsUserNameAbsent = !sUserName;   // => false
