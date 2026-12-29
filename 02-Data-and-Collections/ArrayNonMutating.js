// Two Families: Some Methods Change the Array, Others Give a New One
// Changes: sort, reverse, splice, push, pop, shift, unshift, fill, copyWithin
// New:     toSorted, toReversed, toSpliced, with, map, filter, slice, concat, flat, flatMap
const aNumbers = Object.freeze([30, 5, 100]);

function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}
getErrorName(() => aNumbers.sort());     // => TypeError (the array is frozen)
aNumbers.toSorted((fA, fB) => fA - fB);  // => [5, 30, 100]
aNumbers.toReversed();                   // => [100, 5, 30]
aNumbers;                                // => [30, 5, 100]

// Trap: sort Gives Back the Same Array, So There Is No Second One
const aList = ["b", "a"];
const aSorted = aList.sort();
aSorted === aList;  // => true
aList;              // => ["a", "b"]

// toSpliced: Remove, Insert and Replace in a New Array
// NOTE: splice returns the removed items, toSpliced returns the new array.
const aSteps = ["cut", "sew", "iron"];
aSteps.toSpliced(1, 1);                   // => ["cut", "iron"]
aSteps.toSpliced(1, 0, "pin");            // => ["cut", "pin", "sew", "iron"]
aSteps.toSpliced(-1, 1, "fold", "pack");  // => ["cut", "sew", "fold", "pack"]
[...aSteps].splice(1, 1);                 // => ["sew"]

// with: Replace One Item
aSteps.with(0, "measure");  // => ["measure", "sew", "iron"]
aSteps.with(-1, "press");   // => ["cut", "sew", "press"]
aSteps;                     // => ["cut", "sew", "iron"]

// Trap: with Does Not Extend the Array
getErrorName(() => aSteps.with(3, "pack"));  // => RangeError
[...aSteps, "pack"];                        // => ["cut", "sew", "iron", "pack"]

// Trap: The New Array Holds the Same Objects
const aUsers = [{ ID: 1, Name: "John" }, { ID: 2, Name: "Anna" }];
aUsers.toReversed()[0] === aUsers[1];  // => true

// Change One Object in a List: New Array, New Object, the Rest Is Shared
const iIndex = aUsers.findIndex((oUser) => oUser.ID === 2);
const aChanged = aUsers.with(iIndex, { ...aUsers[iIndex], Name: "Eve" });
aChanged[1].Name;            // => Eve
aUsers[1].Name;              // => Anna
aChanged[0] === aUsers[0];   // => true

// Trap: findIndex Gives -1 for "Not Found", and with(-1) Replaces the Last Item
const iMissing = aUsers.findIndex((oUser) => oUser.ID === 9);
aUsers.with(iMissing, { ID: 9 }).map((oUser) => oUser.ID);  // => [1, 9]

// Answer: map Leaves the List as It Is If Nothing Fits
aUsers.map((oUser) => (oUser.ID === 9 ? { ...oUser, Name: "Eve" } : oUser)).map((oUser) => oUser.ID);  // => [1, 2]

// at: Count from the End
aSteps.at(-1);  // => iron
aSteps.at(9);   // => undefined
aSteps[-1];     // => undefined (a property w/ the name "-1")

// findLast, findLastIndex: Search from the End
const aLog = [{ Level: "error", ID: 1 }, { Level: "info", ID: 2 }, { Level: "error", ID: 3 }, { Level: "info", ID: 4 }];
aLog.findLast((oEntry) => oEntry.Level === "error").ID;    // => 3
aLog.findLastIndex((oEntry) => oEntry.Level === "error");  // => 2
aLog.findLast((oEntry) => oEntry.Level === "debug");       // => undefined

// flat: Open Nested Arrays, One Level If You Say Nothing
const aNested = [1, [2, [3, [4]]]];
aNested.flat();          // => [1, 2, [3, [4]]]
aNested.flat(Infinity);  // => [1, 2, 3, 4]

// flatMap: No, One or Several Results for Each Item
const aLines = ["red, green", "", "blue"];
aLines.flatMap((sLine) => (sLine === "" ? [] : sLine.split(", ")));  // => ["red", "green", "blue"]

// Object.groupBy: Groups w/ Text as Keys
const aOrders = [
    { ID: 1, City: "Rome", Paid: true },
    { ID: 2, City: "Oslo", Paid: false },
    { ID: 3, City: "Rome", Paid: false }
];
const oByCity = Object.groupBy(aOrders, (oOrder) => oOrder.City);
oByCity.Rome.map((oOrder) => oOrder.ID);  // => [1, 3]
oByCity.Rome[0] === aOrders[0];           // => true (the same objects)

// Trap: A Group w/out Items Does Not Exist
oByCity.Bern;               // => undefined
(oByCity.Bern ?? []).length;  // => 0

// Null Prototype: No Clash w/ "constructor", but No Methods Either
Object.getPrototypeOf(oByCity);                      // => null
oByCity.hasOwnProperty;                              // => undefined
Object.hasOwn(oByCity, "Rome");                      // => true
Object.keys(Object.groupBy(["constructor"], (sWord) => sWord));  // => ["constructor"]

// Map.groupBy: Any Value as a Key
// NOTE: Object.groupBy turns true into "true". An object as a key would become "[object Object]".
const oByPaid = Map.groupBy(aOrders, (oOrder) => oOrder.Paid);
oByPaid.get(true).length;   // => 1
oByPaid.get(false).length;  // => 2
oByPaid.get("true");        // => undefined

const oRome = { Name: "Rome" };
const aTrips = [{ City: oRome, Days: 3 }, { City: oRome, Days: 5 }];
Map.groupBy(aTrips, (oTrip) => oTrip.City).get(oRome).length;     // => 2
Object.keys(Object.groupBy(aTrips, (oTrip) => oTrip.City));      // => ["[object Object]"]

// Holes: An Index Without a Value
// NOTE: The newer methods read a hole as undefined and write a real undefined. map, filter, forEach and sort keep or
// skip it. find, findIndex and includes read undefined, indexOf skips it.
const aHoles = [3, , 1];
1 in aHoles;                                       // => false
aHoles.toSorted();                                 // => [1, 3, undefined]
2 in aHoles.toSorted();                            // => true
2 in [...aHoles].sort();                           // => true (spread has filled the hole)
2 in aHoles.slice().sort();                        // => false (the hole moved to the end)
1 in aHoles.with(0, 9);                            // => true
aHoles.flat();                                     // => [3, 1]
aHoles.map(() => "x").filter(() => true).length;  // => 2 (map does not visit the hole)
[aHoles.includes(undefined), aHoles.indexOf(undefined)];  // => [true, -1]
Array.from(aHoles, () => "x").length;              // => 3

// Chains: Each Step Builds a Whole Array
// NOTE: For large data or an early stop use a lazy pipeline, see ./Iterators.js in 03.
let iVisited = 0;
aNumbers.map((fValue) => { iVisited += 1; return fValue * 2; }).slice(0, 1);  // => [60]
iVisited;                                                                    // => 3
