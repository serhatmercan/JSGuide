// Regular Expression
const sText = "Serhat mercan serhat Mercan SERHAT MERCAN 1234567890";

// Any Characters Match => []
sText.match(/[h]/g); // => ["h", "h"]

// Case Insensitive Matching => i
sText.match(/MERCAN/i); // => ["mercan", index: 7, input: "Serhat mercan serhat Mercan SERHAT MERCAN 1234567890", groups: undefined]

// All String [g] & Case Insensitive [i] 
sText.match(/serhat/gi); // => ["Serhat", "serhat", "SERHAT"]

// Any Digit Match => []
sText.match(/[0-5]/g); // => ["1", "2", "3", "4", "5", "0"]

// Alternatives => | 
sText.match(/(serhat|Serhat)/g); // => ["Serhat", "serhat"]

// Digit Match => \ 
sText.match(/\d/g); // => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Whitespace Character Match => \s
sText.match(/\s/g); // => [" ", " ", " ", " ", " ", " "] 

// Word Match => \b
sText.match(/\bSE/); // => ["SE", index: 28, input: "Serhat mercan serhat Mercan SERHAT MERCAN 1234567890", groups: undefined]

// Contains Word => .+
sText.match(/an+/g); // => ["an", "an"]

// Contains Word Zero or More => .*	
sText.match(/an*/g); // => ["a", "an", "a", "an"]

// Contains Word Zero or One => .?
sText.match(/10?/g); // => ["1"]

// Check String Contains Number
/\d/.test(sText); // => true

// Get Left / Right Context (there is no built-in leftContext/rightContext on strings - use slice with the match index)
const oMatch = sText.match(/Mercan/);
const sLeftContext = oMatch ? sText.slice(0, oMatch.index) : "";   // => "Serhat mercan serhat "
const sRightContext = oMatch ? sText.slice(oMatch.index + oMatch[0].length) : ""; // => " SERHAT MERCAN 1234567890"

// Replace sText
sText.replace(/Serhat/gi, "Oliver"); // => "Oliver mercan Oliver Mercan Oliver MERCAN 1234567890"
sText.replace(/(Serhat|Oliver)/gi, "Anna"); // => "Anna mercan Anna Mercan Anna MERCAN 1234567890"

// Divide sText To Array
sText.split(/ /gi); // => ["Serhat", "mercan", "serhat", "Mercan", "SERHAT", "MERCAN", "1234567890"] 

// Check Alphabetic & Space Only - EN
/^[a-zA-Z() ]+$/.test(sText); // => false

// Check Alphabetic & Space Only - TR
/^[\p{L}\s]+$/u.test(sText); // => false

// Check Beginning Value
/^Serhat/i.test(sText); // => true 
/^Mercan/i.test(sText); // => false

// Check Only Digit
/^\d+$/.test(sText); // => false

// Check Ending Value
/Mercan$/i.test(sText);     // => false
/1234567890$/i.test(sText); // => true

// Except Value
sText.match(/[^Serhat ]/gi); // => ["m", "c", "n", "M", "c", "n", "M", "C", "N", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Except Value Range
sText.match(/[^a-zA-Z ]/g); // => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Function: Convert String Concatenate & Upper Case
// NOTE: forEach() always returns undefined - use map() to build a new array, and define the function before calling it
const convertString = (sString) => sString.replace(/([A-Z])/g, '_$1').trim().toUpperCase();

const aData = ["AbcIndicator"];
const aConvertedData = aData.map(sData => convertString(sData)); // => ["_ABC_INDICATOR"]