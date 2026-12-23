// Definition
let aData = [];
const aNumbers = [1, 5, 99, 3, 4, 7];

// Array: Add Item
aData.push("John");  // => aData = ["John"]

// Array: Add Item At The Beginning of Array
aData.unshift("FB"); // => aData = ["FB", "John"]

// Array: Add Items w/ Index
aData.splice(1, 0, "Anna", "Oliver"); // => aData = ["FB", "Anna", "Oliver", "John"]

// Array: Declaration
aData[4] = "Doe"; // => aData = ["FB", "Anna", "Oliver", "John", "Doe"]

// Array: Divide
aData.slice(0, 2); // => ["FB", "Anna"]

// Array: Convert To String
aData.toString(); // => FB,Anna,Oliver,John,Doe

// Array: Copy Array w/out Reference
const aCopyData = [...aData]; // => ["FB", "Anna", "Oliver", "John", "Doe"]

// Array: Every
aNumbers.every(iNumber => iNumber > 0);  // => true
aNumbers.every(iNumber => iNumber > 10); // => false

// Array: Filter
aNumbers.filter(iNumber => iNumber > 10); // => [99]

// Array: Find
aNumbers.find(iNumber => iNumber > 10); // => 99

// Array: Find Index
aNumbers.findIndex(iNumber => iNumber === 99); // => 2
aNumbers.findIndex(iNumber => iNumber === 0);  // => -1 (does not include)

// Array: Find Item Index
aNumbers.indexOf(7); // => 5
aNumbers.indexOf(2); // => -1 (does not include)

// Array: Find Last Item Index
aNumbers.lastIndexOf(7); // => 5
aNumbers.lastIndexOf(2); // => -1 (does not include)

// Array: Iteration - For
for (let i = 0; i < aData.length; i++) {
  console.log(aData[i]);
}

// Array: Iteration - For Each
aData.forEach((oItem) => console.log(oItem));

aData.forEach((oItem, iIndex) => {
  console.log("Index is " + iIndex + ", Item is " + oItem);
});

// Array: Join
aData.join(" * "); // => FB * Anna * Oliver * John * Doe

// Array: Map
aNumbers.map((iNumber) => iNumber * 2); // => [2, 10, 198, 6, 8, 14]

// Array: Map w/ Index
aData.map((oItem, iIndex) => iIndex + 1 + ". " + oItem); // => ["1. FB", "2. Anna", "3. Oliver", "4. John", "5. Doe"]

// Array: Max Value
Math.max(...aNumbers); // => 99

// Array: Min Value
Math.min(...aNumbers); // => 1

// Array: Merge Two Arrays
const aMergedData = aData.concat(["X", "Y"]); // => ["FB", "Anna", "Oliver", "John", "Doe", "X", "Y"]
const aCombinedData = [...aData, ...aNumbers]; // => ["FB", "Anna", "Oliver", "John", "Doe", 1, 5, 99, 3, 4, 7]

// Array: Reduce - Calculate Total Value
const iTotalValue = aNumbers.reduce((iSum, oCurrent) => iSum + oCurrent, 0); // => 119

// Array: Remove First Item
aData.shift(); // => FB

// Array: Remove Item w/ Index
// NOTE: `delete` only removes the value and leaves an empty/undefined hole, it does NOT re-index the array.
// Use splice() instead when you actually want to remove an item.
delete aData[0]; // => aData = [<empty>, "Oliver", "John", "Doe"]
aData.splice(0, 1); // => aData = ["Oliver", "John", "Doe"] (correct way to remove an item by index)

// Array: Remove Items w/ Indexes (Begin Index, Items Count)
aData.splice(2, 1); // => aData = ["Oliver", "John"] (returns ["Doe"])

// Array: Remove Last Item
aData.pop(); // => John

// Array: Show Array w/ Table Format
console.table(aData);

// Array: Some
aNumbers.some(iNumber => iNumber > 0);   // => true
aNumbers.some(iNumber => iNumber > 100); // => false

// Array: Sort - Alphabetically - Ascending
aData.sort();

// Array: Sort - Alphabetically - Descending
aData.reverse();

// Array: Sort - Numerically - Ascending
aNumbers.sort((a, b) => a - b); // => [1, 3, 4, 5, 7, 99]

// Array: Sort - Numerically - Descending
aNumbers.sort((a, b) => b - a); // => [99, 7, 5, 4, 3, 1]

// Array: Split & Map & Upper Case & Slice & Join
const convertCamelize = (aData) => {
  return aData
    .split("-")
    .map((sWord, iIndex) => iIndex == 0 ? sWord : sWord[0].toUpperCase() + sWord.slice(1))
    .join("");
};

convertCamelize("list-style-image"); // => "listStyleImage"

// Array: Assignment - Sort w/ For Loop
const aSortData = [3, 8, 1, 4, 9, 0];

for (let i = 0; i < aSortData.length; i++) {
  for (let j = i + 1; j < aSortData.length; j++) {
    if (aSortData[i] > aSortData[j]) {
      [aSortData[i], aSortData[j]] = [aSortData[j], aSortData[i]];
    }
  }
}