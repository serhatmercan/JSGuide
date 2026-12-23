// Array & Variable
const oChange = { RemovedKeys: ["City---34"] };
const { RemovedKeys: aRemovedKeys } = oChange || {};                     // => aRemovedKeys = ["City---34"]
const [sFieldName, sFieldKey] = (aRemovedKeys?.[0]?.split("---") || []); // => sFieldName = "City", sFieldKey = "34"

// Const: Global - Just Changeable in Array
const sValue = "Serhat";
const aCars = ["Saab", "Volvo", "BMW"];

aCars[0] = "Opel";  // => aCars = ["Opel", "Volvo", "BMW"]
aCars.push("Ford"); // => aCars = ["Opel", "Volvo", "BMW", "Ford"]

// Let: Local - Changeable
let sName = "Serhat";

for (let i = 0; i < 10; i++) {
	console.log(i);
}

// Var: Global - Changeable 
var sText = "Serhat";

// Variable Type
const sTypeOfVariable = typeof "Serhat"; // => "string"