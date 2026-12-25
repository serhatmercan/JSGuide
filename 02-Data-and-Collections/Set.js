// Set
// NOTE: When a Set fits and when a Map, an object or an array: see ./Map.md.
// Create Set
const oDataSet = new Set(["John", "Doe", 30]);

// Add Item
oDataSet.add("Software Engineer");

// Check Item
oDataSet.has(30); // => true

// Delete Item
oDataSet.delete(30); // => true

// List Items
oDataSet.forEach(oData => console.log(oData));

// Methods
const aData = Array.from(oDataSet);

// Get Unique Items In Array Object
const aArrayObjects = [
    { ID: 1, Name: "John" },
    { ID: 2, Name: "Doe" },
    { ID: 1, Name: "John" }
];
const aUniqueIDs = [...new Set(aArrayObjects.map(oData => oData.ID))];

console.log(aData);      // => ["John", "Doe", "Software Engineer"]
console.log(aUniqueIDs); // => [1, 2]

// Equality: NaN Once, 0 and -0 Together, Objects by Reference
new Set([NaN, NaN]).size;              // => 1
new Set([0, -0]).size;                 // => 1
new Set([1, "1"]).size;                // => 2
new Set([{ ID: 1 }, { ID: 1 }]).size;  // => 2 (two objects)

// Trap: A Text Is Split Into Characters
new Set("tea").size;    // => 3
new Set(["tea"]).size;  // => 1

// Order: As Inserted, Adding Again Changes Nothing
[...new Set(["b", "a", "b"])];  // => ["b", "a"]

// Unique Objects by a Field: A Map Keeps the Last One
const aUnique = [...new Map(aArrayObjects.map(oData => [oData.ID, oData])).values()];
aUnique.map(oData => oData.Name);  // => ["John", "Doe"]

// Set Methods: Two Groups Compared
const oAdmins = new Set(["Ada", "Bob"]);
const oEditors = new Set(["Bob", "Cem"]);
[...oAdmins.union(oEditors)];                // => ["Ada", "Bob", "Cem"]
[...oAdmins.intersection(oEditors)];         // => ["Bob"]
[...oAdmins.difference(oEditors)];           // => ["Ada"] (admins who are not editors)
[...oEditors.difference(oAdmins)];           // => ["Cem"] (the order counts)
[...oAdmins.symmetricDifference(oEditors)];  // => ["Ada", "Cem"]
oAdmins.size;                                // => 2 (every method gives a new Set)

// Set Methods: The Order of intersection() Follows the Smaller Set
[...new Set([1, 2, 3]).intersection(new Set([3, 2]))];  // => [3, 2]

// Set Methods: Questions
new Set(["Bob"]).isSubsetOf(oAdmins);               // => true
oAdmins.isSupersetOf(new Set(["Bob"]));             // => true
new Set(["Bob"]).isDisjointFrom(new Set(["Cem"]));  // => true (nothing in common)
new Set().isSubsetOf(oAdmins);                      // => true (the empty Set is part of every Set)

// Set Methods: Are Two Sets Equal?
const isSameSet = (oFirst, oSecond) => oFirst.size === oSecond.size && oFirst.isSubsetOf(oSecond);
isSameSet(new Set([1, 2]), new Set([2, 1]));  // => true (the order does not matter)
new Set([1, 2]) === new Set([1, 2]);          // => false

// Set Methods: The Argument Needs size, has() and keys()
// NOTE: An array has no size and no has(), so wrap it in a Set. A Map works, w/ its keys.
const oPhones = new Map([["Ada", "101"], ["Cem", "103"]]);
[...oAdmins.intersection(oPhones)];                  // => ["Ada"]
[...oAdmins.intersection(new Set(["Bob", "Eve"]))];  // => ["Bob"]

function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}
getErrorName(() => oAdmins.union(["Eve"]));  // => TypeError

// Allowed Keys: Find the Fields That Nobody Expects
const oAllowed = new Set(["ID", "Name"]);
const findUnknown = (oInput) => [...new Set(Object.keys(oInput)).difference(oAllowed)];
findUnknown({ ID: 1, Name: "Ada", Role: "admin" });  // => ["Role"]

// JSON: A Set Becomes {}, So Write a List
JSON.stringify(oAllowed);       // => {}
JSON.stringify([...oAllowed]);  // => ["ID","Name"]
