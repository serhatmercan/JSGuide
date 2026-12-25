// Destructuring w/ a Default
// NOTE: If oChange is null, or has no RemovedKeys, aRemovedKeys and both names are undefined, w/out an error.
const oChange = { RemovedKeys: ["City---34"] };
const { RemovedKeys: aRemovedKeys } = oChange || {};                     // => aRemovedKeys = ["City---34"]
const [sFieldName, sFieldKey] = (aRemovedKeys?.[0]?.split("---") || []); // => sFieldName = "City", sFieldKey = "34"

// Const: The Name Is Fixed, the Content Is Not
// NOTE: Like let, const is valid in the block. An array or object in it can still be changed.
const sValue = "John";
const aCars = ["Saab", "Volvo", "BMW"];

aCars[0] = "Opel";  // => aCars = ["Opel", "Volvo", "BMW"]
aCars.push("Ford"); // => aCars = ["Opel", "Volvo", "BMW", "Ford"]

// Let: Valid in the Block
let sName = "John";

for (let i = 0; i < 10; i++) {
	console.log(i);
}

// Var: Valid in the Whole Function (Legacy)
// NOTE: Outside a function, var creates a property of globalThis only in a classic script of a page,
// not in a module or a CommonJS file.
var sText = "John";

// Variable Type
const sTypeOfVariable = typeof "John"; // => "string"
