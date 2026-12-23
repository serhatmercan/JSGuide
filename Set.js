// Set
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