// Definition
const oSettings = { Count: 0 };
const iCount = oSettings.Count ?? 10; // => 0
const sValue = oSettings.Title ?? ""; // => ""

// isNaN
const iAge = 10;
const sMessage = isNaN(iAge) ? "Input is not a number" : (iAge < 18 ? "Too Young" : "Old Enough");

// Logical Operators
// OR
const sUserInput = "";
const sDefaultUserInpu = sUserInput || "Serhat"; // => "Serhat"

// AND
const bLoggedIn = true;
const aBooks = bLoggedIn && ["Books"]; // => ["Books"]

const sEnteredValue = "";
const sDefaultEnteredValue = sEnteredValue && "Serhat"; // => ""

// Double NOT
const sUserName = "JDOE";
const bIsUserNamePresent = !!sUserName; // => true
const bIsUserNameAbsent = !sUserName; 	// => false