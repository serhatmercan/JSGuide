// Check Object Property
const oExport = {
  Columns: [
    { Property: "ID", Label: "ID" },
    { Property: "BeginDate", Label: "Begin Date" }
  ]
};
const oBeginDate = oExport?.Columns?.find(oColumn => oColumn.Property === "BeginDate");
// => { Property: "BeginDate", Label: "Begin Date" }

// Copy Object
const oData = {
  ID: "X",
  Value: 10
};
const xData = { ...oData };
const xCopyData = {
  ...oData,
  Number: oData.Value
};

// Definition & Declaration
const oRecord = {
  ID: "X",
  Key: "123",
  Text: "XYZ"
};

const { Key, Text } = oRecord;

Key;  // => "123"
Text; // => "XYZ"

const { Key: sKey, Text: sTextII } = oRecord;

sKey;    // => "123"
sTextII; // => "XYZ"

// Inner Object
const oReferenceDate = new Date(2026, 0, 15);
const oPerson = {
  FirstName: "John",
  LastName: "Doe",
  Age: () => oReferenceDate.getFullYear() - 2001
};
const sPerson = `${oPerson.FirstName} ${oPerson.LastName} Age is ${oPerson.Age()}`; // => John Doe Age is 25

// Loop
let sText = "";

for (const key in oData) {
  if (Object.hasOwn(oData, key)) {
    sText += `${oData[key]} `;
  }
}

// METHODS
const oPersonX = {};

// Method: Accessing The Prototype
// NOTE: This is Object.prototype. It looks empty because its methods are not enumerable.
Object.getPrototypeOf(oPersonX); // => [Object: null prototype] {}

// Method: Check Object Contains Property
// NOTE: hasOwnProperty() is inherited, so an object from Object.create(null) does not have it, and the call fails.
// Object.hasOwn() works for every object.
oData.hasOwnProperty("ID"); // => true
Object.hasOwn(oData, "ID"); // => true

const oWithoutPrototype = Object.create(null);

oWithoutPrototype.hasOwnProperty;       // => undefined
Object.hasOwn(oWithoutPrototype, "ID"); // => false

// Method: Uppercase To All Strings
Object.keys(oData)?.forEach(xItem => {
  if (typeof oData[xItem] == "string") {
    oData[xItem] = oData[xItem].toLocaleUpperCase()
  }
})

// Method: Returns All Properties As An Array
Object.getOwnPropertyNames(oData); // => ['ID', 'Value']

// Method: Get Values To Array
Object.values(oData); // => ['X', 10]
