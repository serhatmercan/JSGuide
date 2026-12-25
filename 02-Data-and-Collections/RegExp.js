// Regular Expression
const sText = "John doe john Doe JOHN DOE 1234567890";

// Any Characters Match => []
sText.match(/[h]/g); // => ["h", "h"]

// Case Insensitive Matching => i
sText.match(/DOE/i); // => ["doe", index: 5, input: "John doe john Doe JOHN DOE 1234567890", groups: undefined]

// All String [g] & Case Insensitive [i] 
sText.match(/john/gi); // => ["John", "john", "JOHN"]

// Any Digit Match => []
sText.match(/[0-5]/g); // => ["1", "2", "3", "4", "5", "0"]

// Alternatives => | 
sText.match(/(john|John)/g); // => ["John", "john"]

// Digit Match => \ 
sText.match(/\d/g); // => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Whitespace Character Match => \s
sText.match(/\s/g); // => [" ", " ", " ", " ", " ", " "] 

// Word Match => \b
sText.match(/\bJO/); // => ["JO", index: 18, input: "John doe john Doe JOHN DOE 1234567890", groups: undefined]

// One or More of the Character Before => +
sText.match(/oh+/g); // => ["oh", "oh"]

// Zero or More of the Character Before => *
sText.match(/oh*/g); // => ["oh", "o", "oh", "o"]

// Zero or One of the Character Before => ?
sText.match(/10?/g); // => ["1"]

// Check String Contains Number
/\d/.test(sText); // => true

// Get Left / Right Context
// NOTE: RegExp.leftContext and RegExp.rightContext are legacy: every match in the program changes them.
// Use slice with the match index.
const oMatch = sText.match(/Doe/);
const sLeftContext = oMatch ? sText.slice(0, oMatch.index) : "";   // => "John doe john "
const sRightContext = oMatch ? sText.slice(oMatch.index + oMatch[0].length) : ""; // => " JOHN DOE 1234567890"

// Replace sText
sText.replace(/John/gi, "Oliver"); // => "Oliver doe Oliver Doe Oliver DOE 1234567890"
sText.replace(/(John|Oliver)/gi, "Anna"); // => "Anna doe Anna Doe Anna DOE 1234567890"

// Divide sText To Array
sText.split(/ /gi); // => ["John", "doe", "john", "Doe", "JOHN", "DOE", "1234567890"] 

// Check Alphabetic & Space Only - EN
/^[a-zA-Z ]+$/.test(sText);      // => false
/^[a-zA-Z ]+$/.test("John Doe"); // => true
/^[a-zA-Z ]+$/.test("(John)");   // => false

// Check Alphabetic & Space Only - Any Language
/^[\p{L}\s]+$/u.test(sText);         // => false
/^[\p{L}\s]+$/u.test("Çağrı Ωmega"); // => true

// Check Beginning Value
/^John/i.test(sText); // => true 
/^Doe/i.test(sText); // => false

// Check Only Digit
/^\d+$/.test(sText); // => false

// Check Ending Value
/Doe$/i.test(sText);        // => false
/1234567890$/i.test(sText); // => true

// Except Characters (each one alone, not the word)
sText.match(/[^John ]/gi); // => ["d", "e", "D", "e", "D", "E", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Except Value Range
sText.match(/[^a-zA-Z ]/g); // => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Function: Convert String Concatenate & Upper Case
// NOTE: forEach() always returns undefined - use map() to build a new array, and define the function before calling it
// NOTE: (?<!^) means "not at the start", so the first letter gets no underscore (lookbehind, ES2018).
const convertString = (sString) => sString.replace(/(?<!^)([A-Z])/g, '_$1').trim().toUpperCase();

const aData = ["AbcIndicator"];
const aConvertedData = aData.map(sData => convertString(sData)); // => ["ABC_INDICATOR"]
