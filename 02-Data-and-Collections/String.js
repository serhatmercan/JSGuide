// String
const sText = "John Doe locates in John Doe";
const iValue = 5;

// Char At: Character at an Index
"John".charAt(3); // => n

// Concatenate
"John" + " " + "Doe"; // => John Doe

// Concatenate - ES6
`${10} ${"+"} ${5}`; // => 10 + 5

// Escape Character
"We are the so-called \"Vikings\" from the north."; // => We are the so-called "Vikings" from the north.
"It\\'s alright.";                                  // => It\'s alright.
"The character \\ is called backslash.";            // => The character \ is called backslash.

// Index Of: First Index Of Text
sText.indexOf("Doe"); // => 5  

// Last Index Of: Last Index Of Text
sText.lastIndexOf("Doe"); // => 25

// Locale Compare: Order of a Language => Negative, 0 or Positive
// NOTE: Only the sign is guaranteed, not -1 or 1. Operators such as < compare character codes. See Sorting (planned).
"abc".localeCompare("abd") < 0;	// => true
"a".localeCompare("B") < 0;		// => true
"a" < "B";						// => false

// Match: Split String By Character Length
"123456789012345678901234567890".match(/.{1,10}/g); // => ["1234567890", "1234567890", "1234567890"]

// One & Double Quotes
"I am called 'John'";   // => I am called 'John'
"I am called \"John\""; // => I am called "John"

// Pad Start: Add Characters To Complete Text
"10".padStart(10, 0); // => "0000000010"

// Replace: Replace First Matched 
sText.replace("John", "Oliver"); // => Oliver Doe locates in John Doe

// Replace: Replace First Matched Ignore Case Sensitive
sText.replace(/JOHN/i, "Oliver"); // => Oliver Doe locates in John Doe

// Replace: Replace All Matched 
sText.replace(/John/g, "Oliver"); // => Oliver Doe locates in Oliver Doe

// Search
sText.search("John"); // => 0

// Slice: Remove Last Character
"John,".slice(0, -1); // => John

// Split
"John,Doe,30".split(","); // => ["John", "Doe", "30"]

// Slice: From ... To ...
sText.slice(5, 8); // => Doe

// Slice: From ... To End
sText.slice(20); // => John Doe

// Slice: From Last Back To End
sText.slice(-8); // => John Doe

// NOTE: substr() is deprecated and kept for comparison - use slice(), its second value is an end index, not a length
// Substr: From ... Forward To ...
sText.substr(5, 3); // => Doe

// Substr: From ... Forward To End
sText.substr(20); // => John Doe

// Substr: From Last Back To ...
sText.substr(-8); // => John Doe

// Substring: From ... To ...
sText.substring(5, 8); // => Doe

// To Case: Lower & Upper 
"John".toLowerCase(); // => john
"John".toUpperCase(); // => JOHN

// To Case: Locale Lower & Locale Upper 
"ğüiçşö".toLocaleLowerCase(); // => "ğüiçşö"
"ğüiçşö".toLocaleUpperCase(); // => "ĞÜIÇŞÖ" (in a Turkish locale "ĞÜİÇŞÖ")

// To String: Conversion
iValue.toString(); // => "5"

// Trim: Remove Space
"   John Doe   ".trim(); // => John Doe
