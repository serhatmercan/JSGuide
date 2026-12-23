// Definition
let aData = [
  { Key: "1", Value: 10 },
  { Key: "2", Value: 100 }
];

// Array Object: Change All Objects Data
aData.map(oData => ({
  ...oData,
  Item: `Item ${oData.Key}`
})); // => [{ Key: "1", Value: 10, Item: "Item 1" }, { Key: "2", Value: 100, Item: "Item 2" }]

// Array Object: Check Duplicate Objects In Array w/ Two Fields
const checkDuplicate = (aData) => {
  const xData = new Set();
  return aData.some(({ FieldI, FieldII }) => {
    const sKey = `${FieldI}-${FieldII}`;
    return xData.has(sKey) ? true : (xData.add(sKey), false);
  });
};

// Array Object: Check Duplicate Objects In Array
const checkDuplicateObjectsInArray = (aData) => {
  const aUniqueData = aData.filter((v, i, a) => a.findIndex(t => t.Key === v.Key && t.Value === v.Value) === i);
  return aData.length !== aUniqueData.length;
};

// Array Object: Check Duplicate Value In Array (true when at least one Key repeats)
const bHasDuplicateKeys = new Set(aData.map(oData => oData.Key)).size !== aData.length;

// Array Object: Delete Attribute
// NOTE: map() passes the original objects - copy them first, otherwise `delete` also removes the attribute from aData
aData.map(oItem => {
  const oCopy = { ...oItem };
  delete oCopy.Value;
  return oCopy;
}); // => [{ Key: "1" }, { Key: "2" }]

// Array Object: Delete Duplicate Object Field
const aFullData = [...aData, { Key: "2", Value: 200 }];
const aUniqueData = aFullData.reduce((aResult, oCurrent) => {
  if (!aResult.some(oData => oData.Key === oCurrent.Key)) {
    aResult.push(oCurrent);
  }
  return aResult;
}, []); // => [{ Key: "1", Value: 10 }, { Key: "2", Value: 100 }]

// Array Object: Delete Reference
const aCopiedData = JSON.parse(JSON.stringify(aData));

// Array Object: Every
aData.every(oData => oData.Value > 1);  // => true 
aData.every(oData => oData.Value > 10); // => false 

// Array Object: Flat Map
// Example: Split Comma Separated Values Into Array
const oFilterData = {
  Status: { Items: [{ Key: "A, B" }, { Key: "C" }] },
  Years: "2023, 2024, X"
};

if (oFilterData?.Status?.Items?.length > 0 && oFilterData.Status.Items.some((oItem) => oItem.Key.includes(","))) {
  oFilterData.Status.Items =
    oFilterData.Status.Items.flatMap((oItem) =>
      oItem.Key.includes(",")
        ? oItem.Key.split(",").map((sKey) => ({ Key: sKey.trim() }))
        : [oItem]
    );
}

oFilterData.Status.Items; // => [{ Key: "A" }, { Key: "B" }, { Key: "C" }]

// Array Object: Filter & Includes
aData.filter(oData => oData.Key.includes("1")); // => [{ Key: "1", Value: 10 }]

// Array Object: Find Index
aData.findIndex(oData => oData.Key === "2"); // => 1
aData.findIndex(oData => oData.Key === "2" || oData.Value === 100); // => 1

// Array Object: Group I
const aGroupedData = aData.reduce((aGroups, oData) => {
  const { Key } = oData;

  aGroups[Key] = aGroups[Key] ?? [];
  aGroups[Key].push(oData);

  return aGroups;
}, {});

// Array Object: Group II
aData.reduce((aGroups, oData) => {
  (aGroups[oData.Key] = aGroups[oData.Key] || []).push(oData);
  return aGroups;
}, {});

// Array Object: Map - Change Keys
const aMappedData = aData.map(oItem => ({
  ID: oItem.Key,
  Value: oItem.Value,
}));

// Array Object: Reduce - Calculate Total Value - 0: Initial Value
const iTotalValue = aData.reduce((iSum, oCurrent) => iSum + oCurrent.Value, 0); // => 110

// Array Object: Remove Duplicate Objects
const aUniqueObjects = aFullData.map(oData => ({ ID: oData.Key, Value: oData.Value })).filter((v, i, a) => a.findIndex(t => t.ID === v.ID) === i); // => [{ ID: "1", Value: 10 }, { ID: "2", Value: 100 }]

// Array Object: Some
aData.some((oData) => oData.Value > 1);   // => true 
aData.some((oData) => oData.Value > 100); // => false

// Array Object II: Some
const oOrder = {
  Items: [
    { Deliveries: [{ Blocked: false }] },
    { Deliveries: [{ Blocked: false }, { Blocked: true }] }
  ]
};
const bBlockedDeliveryExist = oOrder?.Items?.some(({ Deliveries }) =>
  Deliveries?.some(({ Blocked }) => Blocked)
); // => true

// Array Object: Sort
aData.sort((a, b) => b.Value - a.Value);          // => [{ Key: "2", Value: 100 }, { Key: "1", Value: 10 }]
aData.sort((a, b) => a.Key.localeCompare(b.Key)); // => [{ Key: "1", Value: 10 }, { Key: "2", Value: 100 }]

// Array Object: Unique Array
const xGroupedData = aData.reduce((oData, oItem) => {
  oData[oItem.Key] = [...oData[oItem.Key] || [], oItem];
  return oData;
}, {});

Object.getOwnPropertyNames(xGroupedData);

// Example: Filter & Map & Reduce
const aMercans = [
  { ID: 1, Name: "Serhat", Surname: "Mercan", Score: 75 },
  { ID: 2, Name: "Anna", Surname: "Mercan", Score: 100 },
  { ID: 3, Name: "Oliver", Surname: "Mercan", Score: 100 }
];
const iCount = aMercans.reduce((iTotal, { Surname, ID }) => {
  if (Surname === "Mercan") {
    return iTotal + ID + 1;
  }
  return iTotal;
}, 0); // => 9

// Array Object: Split & Map & Filter & Map
// Example: Split Comma Separated Years Into Array
const aYears =
  String(oFilterData.Years)
    .split(",")
    .map((sYear) => sYear.trim())
    .filter((sYear) => /^\d{4}$/.test(sYear))
    .map(Number); // => [2023, 2024]