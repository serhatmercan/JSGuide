// Definition
const aData = [10, 0, 20];
const aItems = [{ ID: 1, Key: "A" }, { ID: 2, Key: "B" }];

// forEach - Array
aData.forEach(iData => console.log(iData));      // => 10, 0, 20
aItems.forEach(oItem => console.log(oItem.ID));  // => 1, 2

// forEach - Index
aData.forEach((iData, iIndex) => {
  console.log(`Index ${iIndex}: ${iData}`); // => Index 0: 10, Index 1: 0, Index 2: 20
});

// Classic - Loop
for (let i = 0; i < aData.length; i++) {
  console.log(aData[i]); // => 10, 0, 20
}

// for...in - Object
// NOTE: hasOwnProperty() skips inherited properties. It is the older way, see Object.hasOwn below.
const oCar = { Brand: "Opel", Year: 2020 };

for (const sKey in oCar) {
  if (oCar.hasOwnProperty(sKey)) {
    console.log(oCar[sKey]); // => Opel, 2020
  }
}

// Trap: for...in over an Array
// NOTE: The index is a text, and every other property of the array appears too. Use for...of.
const aPrices = [5, 7];
aPrices.Currency = "EUR";

for (const sIndex in aPrices) {
  console.log(typeof sIndex, sIndex); // => string 0, string 1, string Currency
}

// for...in - Object w/ Object.hasOwn
// NOTE: Object.hasOwn() also works for an object w/out a prototype, where hasOwnProperty() does not exist
const oPerson = Object.create(null);
oPerson.FirstName = "John";
oPerson.LastName = "Doe";

for (const sKey in oPerson) {
  if (Object.hasOwn(oPerson, sKey)) {
    console.log(`${sKey}: ${oPerson[sKey]}`); // => FirstName: John, LastName: Doe
  }
}

// for...of - Array
for (const iData of aData) {
  console.log(iData); // => 10, 0, 20
}

// for...of - String
const sText = "John";
for (const sChar of sText) {
  console.log(sChar); // => J o h n
}

// for...of - Array Object
for (const oItem of aItems) {
  console.log(oItem.Key); // => A, B
}

// Labelled Loop: continue and break for the Outer Loop
// NOTE: w/out a label they work only on the inner loop.
rows: for (const iRow of [1, 2, 3]) {
  for (const iColumn of [1, 2, 3]) {
    if (iColumn === 3) continue rows;
    if (iRow === 3) break rows;
    console.log(`${iRow}-${iColumn}`); // => 1-1, 1-2, 2-1, 2-2
  }
}

// while
let i = 0;
while (i < aData.length) {
  console.log(aData[i]); // => 10, 0, 20
  i++;
}

// Trap: while w/ the Value as the Condition
// NOTE: The loop ends at the first falsy value (0, "", null), not at the end of the array.
let k = 0;
while (aData[k]) {
  console.log(aData[k]); // => 10
  k++;
}

// do...while
let j = 0;
do {
  console.log(j); // => 0, 1, 2, 3, 4, 5, 6, 7, 8, 9
  j++;
} while (j < 10);
