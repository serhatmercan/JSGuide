// Create a Map
const oMapDataI = { ID: 1 };
const oMapDataII = { ID: 2 };
const oMapData = new Map([[oMapDataI, [{ Key: "Amount", Price: 100 }]]]);

// Add Data to Map
oMapData.set(oMapDataII, [{ Key: "Amount2", Price: 250 }]);

// Read Data From Map
oMapData.get(oMapDataI); // => [{ Key: "Amount", Price: 100 }]

// Check Key
oMapData.has(oMapDataII); // => true

// Trap: An Object as a Key Is Found Only w/ the Same Object
oMapData.has({ ID: 1 }); // => false
oMapData.get({ ID: 1 }); // => undefined

// List Map
for (const [oKey, aValue] of oMapData) {
	console.log(oKey, aValue);
}

// List Map's Keys
for (const oKey of oMapData.keys()) {
	console.log(oKey);
}

// List Map's Values
for (const aValue of oMapData.values()) {
	console.log(aValue);
}

// Size of Map
oMapData.size; // => 2

// Delete Data From Map
oMapData.delete(oMapDataII); // => true
oMapData.delete(oMapDataII); // => false (no longer there)
oMapData.size;               // => 1

// Keys: No Conversion to Text
const oMixedKeys = new Map([[1, "number"], ["1", "text"]]);
oMixedKeys.get(1);                                 // => number
oMixedKeys.get("1");                               // => text
Object.keys({ 1: "number", "1": "text" }).length;  // => 1 (an object has only one key "1")

// Keys: NaN Is Found, 0 and -0 Are the Same
// NOTE: The comparison is SameValueZero, the same as in includes(). indexOf() uses === and never finds NaN.
new Map([[NaN, "no number"]]).get(NaN);                      // => no number
new Map([[0, "zero"]]).get(-0);                              // => zero
Object.is(new Map([[-0, "zero"]]).keys().next().value, -0);  // => false (stored as 0)
[NaN].indexOf(NaN);                                          // => -1

// Keys: Several Fields as One Key
// NOTE: Join them w/ JSON.stringify(). "a-b" + "c" and "a" + "b-c" give the same text w/ a "-" between them.
const createKey = (...aFields) => JSON.stringify(aFields);
const oStock = new Map([[createKey("a-b", "c"), 5]]);
oStock.get(createKey("a-b", "c"));  // => 5
oStock.get(createKey("a", "b-c"));  // => undefined

// Trap: Square Brackets Create a Property, Not an Entry
const oWrongMap = new Map();
oWrongMap["ID"] = 1;
oWrongMap.has("ID");  // => false
oWrongMap.size;       // => 0

// Trap: get() Does Not Tell "Missing" From "undefined"
const oSettings = new Map([["Theme", undefined]]);
oSettings.get("Theme") === oSettings.get("Color");  // => true
[oSettings.has("Theme"), oSettings.has("Color")];   // => [true, false]

// Order: As Inserted, a New Value Keeps the Place
const oOrder = new Map([["b", 1], ["a", 2]]);
oOrder.set("b", 3);
[...oOrder.keys()];  // => ["b", "a"]
oOrder.delete("b");
oOrder.set("b", 4);
[...oOrder.keys()];  // => ["a", "b"] (removed and added again: at the end)

// Order: An Object Puts Whole Numbers First
[...new Map([[2, "x"], [1, "y"]]).keys()];  // => [2, 1]
Object.keys({ 2: "x", 1: "y" });            // => ["1", "2"]

// Loop: Deleting Is Safe
const oSessions = new Map([["A", 10], ["B", 0], ["C", 0], ["D", 20]]);
for (const [sID, iMinutes] of oSessions) {
	if (iMinutes === 0) oSessions.delete(sID);
}
[...oSessions.keys()];  // => ["A", "D"]

// Loop: Entries Added in the Loop Are Visited Too
// NOTE: A loop that always adds one never ends. Loop over a copy for the old content only: for (... of [...oMap]).
const oTasks = new Map([["first", 0]]);
const aVisited = [];
for (const [sName, iLevel] of oTasks) {
	aVisited.push(sName);
	if (iLevel < 2) oTasks.set(`${sName}+`, iLevel + 1);
}
aVisited;  // => ["first", "first+", "first++"]

// Count and Group
// NOTE: Map.groupBy() does the second one in one call, see ./ArrayNonMutating.js.
const oCounts = new Map();
for (const sWord of ["tea", "milk", "tea"]) {
	oCounts.set(sWord, (oCounts.get(sWord) ?? 0) + 1);
}
[...oCounts];  // => [["tea", 2], ["milk", 1]]

const oGroups = new Map();
for (const sWord of ["tea", "milk", "toast"]) {
	const sLetter = sWord[0];
	if (!oGroups.has(sLetter)) oGroups.set(sLetter, []);
	oGroups.get(sLetter).push(sWord);
}
oGroups.get("t");  // => ["tea", "toast"]

// Copy and Merge: The Last Value Wins
const oDefaults = new Map([["Size", "M"], ["Color", "blue"]]);
const oChoice = new Map([["Size", "L"]]);
[...new Map([...oDefaults, ...oChoice])];  // => [["Size", "L"], ["Color", "blue"]]
oDefaults.get("Size");                     // => M

// Filter and Change: Over a List of Entries
const oPrices = new Map([["Pen", 2], ["Book", 20]]);
[...new Map([...oPrices].filter(([, iPrice]) => iPrice > 5)).keys()];            // => ["Book"]
new Map([...oPrices].map(([sName, iPrice]) => [sName, iPrice * 2])).get("Pen");  // => 4

// JSON: A Map Becomes {} w/out an Error
// NOTE: A replacer and a reviver for nested data are in ./JSON.js.
JSON.stringify(oPrices);                         // => {}
JSON.stringify([...oPrices]);                    // => [["Pen",2],["Book",20]]
JSON.stringify(Object.fromEntries(oPrices));     // => {"Pen":2,"Book":20} (only for keys that are text)
new Map(Object.entries({ Pen: 2 })).get("Pen");  // => 2
