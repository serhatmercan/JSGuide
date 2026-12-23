// Definition
const aData = [];

// forEach - Array
aData.forEach(oData => console.log(oData));     // Array
aData.forEach(oData => console.log(oData.ID));  // Array Object

// forEach - Index
aData.forEach((oData, iIndex) => {
  console.log(`Index is ${iIndex}, Data is ${oData}`);
});

// Classic - Loop
for (let i = 0; i < aData.length; i++) {
  console.log(aData[i]);
}

// for...in - Object
for (const i in aData) {
  if (aData.hasOwnProperty(i)) {
    console.log(aData[i]);
  }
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
for (const oData of aData) {
  console.log(oData);
}

// for...of - String
const sText = "John";
for (const sChar of sText) {
  console.log(sChar); // => J o h n
}

// for...of - Array Object
for (const oData of aData) {
  console.log(oData.Key);
}

// while 
let i = 0;
while (aData[i]) {
  console.log(aData[i]);
  i++;
}

// do...while
let j = 0;
do {
  console.log(j);
  j++;
} while (j < 10);