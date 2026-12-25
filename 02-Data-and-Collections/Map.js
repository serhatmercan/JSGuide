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
for (const [key, value] of oMapData) {
	console.log(key, value);
}

// List Map's Keys
for (const sKey of oMapData.keys()) {
	console.log(sKey);
}

// List Map's Values
for (const sValue of oMapData.values()) {
	console.log(sValue);
}

// Size of Map
oMapData.size; // => 2

// Delete Data From Map
oMapData.delete(oMapDataII); // => true
oMapData.delete(oMapDataII); // => false (no longer there)
oMapData.size;               // => 1
