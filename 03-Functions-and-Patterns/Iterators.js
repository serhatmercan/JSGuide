// VERSION-DEPENDENT: iterator helpers and Iterator.from, ES2025, Baseline newly available (2025-03-31)

// Protocol: An Iterable Gives an Iterator, the Iterator Gives One Value per next()
const aNames = ["John", "Anna"];
const oNames = aNames[Symbol.iterator]();

oNames.next();  // => { value: "John", done: false }
oNames.next();  // => { value: "Anna", done: false }
oNames.next();  // => { value: undefined, done: true }

// Own Iterable: A New Iterator per Loop
// NOTE: The position belongs to the iterator. When it was kept in the object, a second for...of found nothing.
const oPeople = {
    Persons: ["John", "Anna", "Oliver"],
    [Symbol.iterator]() {
        let iCurrentPerson = 0;

        return {
            next: () => {
                if (iCurrentPerson >= this.Persons.length) {
                    return { value: undefined, done: true };
                }

                const oValue = {
                    value: this.Persons[iCurrentPerson],
                    done: false
                };

                iCurrentPerson++;

                return oValue;
            }
        };
    }
};

for (const sPerson of oPeople) {
    console.log(sPerson);  // => John, Anna, Oliver
}

// Second Loop: A New Iterator Starts at the First Person
[...oPeople].length;  // => 3

// Everything That Takes an Iterable Works, Too
const [sFirst, ...aOthers] = oPeople;  // => sFirst = "John", aOthers = ["Anna", "Oliver"]
Math.max(...new Set([3, 7]));          // => 7
new Map(Object.entries({ A: 1 })).get("A");  // => 1

// Trap: A Normal Object Is Not Iterable
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
getError(() => [...{ A: 1 }]).split(":")[0];  // => TypeError
[...Object.entries({ A: 1 })];                // => [["A", 1]]

// Trap: An Iterator Works Once
const oOnce = new Set(["A", "B"]).values();
[...oOnce];  // => ["A", "B"]
[...oOnce];  // => []

// return(): Called When the Loop Stops Early, Not When It Reaches the End
const aClosed = [];
function createRows(sName) {
    return {
        [Symbol.iterator]() {
            let iRow = 0;
            return {
                next() {
                    iRow += 1;
                    return { value: iRow, done: iRow > 3 };
                },
                return() {
                    aClosed.push(sName);
                    return { value: undefined, done: true };
                }
            };
        }
    };
}
for (const iRow of createRows("break")) {
    if (iRow === 2) {
        break;
    }
}
const [iFirstRow] = createRows("destructuring");  // => iFirstRow = 1
const iAllRows = [...createRows("all")].length;   // => iAllRows = 3
getError(() => {
    for (const iRow of createRows("error")) {
        throw new Error(`Row ${iRow}`);
    }
});       // => Error: Row 1
aClosed;  // => ["break", "destructuring", "error"]

// Trap: The Iterator of an Array Has No return(), So It Goes On after break
const oQueue = ["A", "B", "C"].values();
for (const sItem of oQueue) {
    break;
}
oQueue.next().value;  // => B

// Helpers: map, filter, take and Others Directly on an Iterator
const oPrices = new Map([["Pen", 2], ["Bag", 40], ["Book", 15]]);

oPrices.values().reduce((iSum, iPrice) => iSum + iPrice);              // => 57
oPrices.entries().filter(([, iPrice]) => iPrice > 10).map(([sName]) => sName).toArray();  // => ["Bag", "Book"]
oPrices.keys().drop(1).take(1).toArray();                             // => ["Bag"]
oPrices.values().some((iPrice) => iPrice > 30);                        // => true

// Trap: The Helpers Belong to Iterators, Not to Iterables
getError(() => new Set([1]).map((i) => i)).split(":")[0];  // => TypeError
new Set([1]).values().map((i) => i * 2).toArray();         // => [2]

// Lazy: Nothing Runs before the First Value Is Taken
let iCalls = 0;
const oLazy = [1, 2, 3].values().map((i) => { iCalls += 1; return i * 2; });
iCalls;              // => 0
oLazy.next().value;  // => 2
iCalls;              // => 1

// Stop Early: An Array Method Works through Everything, a Helper Only as Far as Needed
const aNumbers = Array.from({ length: 1000 }, (_, i) => i);
let iArrayCalls = 0;
let iHelperCalls = 0;

aNumbers.map((i) => { iArrayCalls += 1; return i * 2; }).slice(0, 3);                  // => [0, 2, 4]
aNumbers.values().map((i) => { iHelperCalls += 1; return i * 2; }).take(3).toArray();  // => [0, 2, 4]
iArrayCalls;   // => 1000
iHelperCalls;  // => 3

// Order: The Array Goes Step by Step, the Helper Value by Value
const aOrder = [];
const addOrder = (sStep) => (sValue) => { aOrder.push(sStep + sValue); return true; };
["1", "2"].filter(addOrder("a")).filter(addOrder("b"));
aOrder.splice(0);  // => ["a1", "a2", "b1", "b2"]
["1", "2"].values().filter(addOrder("a")).filter(addOrder("b")).toArray();
aOrder;            // => ["a1", "b1", "a2", "b2"]

// Trap: A Helper Shares Its Source, and take Closes It
const oSource = createRows("source")[Symbol.iterator]();
Iterator.from(oSource).take(2).toArray();  // => [1, 2]
aClosed.at(-1);                            // => source

const oShared = [1, 2, 3].values();
const oDoubled = oShared.map((i) => i * 2);
oShared.next().value;   // => 1
oDoubled.next().value;  // => 4 (the 1 is gone)

// Iterator.from: Helpers for an Iterator of Your Own
const oPlain = { next: () => ({ value: 1, done: false }) };  // endless, and not iterable
typeof oPlain.map;                        // => undefined
Iterator.from(oPlain).take(2).toArray();  // => [1, 1]
Iterator.from(oPeople).map((sPerson) => sPerson.length).toArray();  // => [4, 4, 6]

// extends Iterator: Iterable and w/ Helpers from the Start
class Countdown extends Iterator {
    #iValue;
    constructor(iStart) {
        super();
        this.#iValue = iStart;
    }
    next() {
        return this.#iValue > 0 ? { value: this.#iValue--, done: false } : { value: undefined, done: true };
    }
}
[...new Countdown(3)];                               // => [3, 2, 1]
new Countdown(5).filter((i) => i % 2 === 1).toArray();  // => [5, 3, 1]

// Trap: Changing a Collection during the Loop
const aTasks = ["A", "B", "C"];
const aSeen = [];
for (const sTask of aTasks) {
    aSeen.push(sTask);
    if (sTask === "A") {
        aTasks.splice(0, 1);  // everything moves one place to the left
    }
}
aSeen;  // => ["A", "C"]

// Cost: Helpers Are Not Faster by Themselves, a Ratio Instead of a Time
// NOTE: Both ways run first without measuring, their order changes, and the result is used.
// See ./Benchmarking.js in 08.
const aMany = Array.from({ length: 20_000 }, (_, i) => i);
let iTotal = 0;
const oWays = {
    Loop: () => {
        for (const i of aMany) {
            const iDouble = i * 2;
            if (iDouble % 3 === 0) {
                iTotal += iDouble;
            }
        }
    },
    Helpers: () => {
        iTotal += aMany.values().map((i) => i * 2).filter((i) => i % 3 === 0).reduce((iSum, i) => iSum + i, 0);
    }
};
function measure(run) {
    const fStart = performance.now();
    run();
    return performance.now() - fStart;
}
function getMedian(aValues) {
    return aValues.toSorted((fA, fB) => fA - fB)[Math.floor(aValues.length / 2)];
}
const oTimes = { Loop: [], Helpers: [] };
for (let i = 0; i < 60; i += 1) {
    for (const sWay of i % 2 ? ["Loop", "Helpers"] : ["Helpers", "Loop"]) {
        const fTime = measure(oWays[sWay]);
        if (i >= 20) {
            oTimes[sWay].push(fTime);
        }
    }
}
getMedian(oTimes.Helpers) > 2 * getMedian(oTimes.Loop);  // => true (all values are needed here)
getMedian(oTimes.Helpers) / getMedian(oTimes.Loop);      // => e.g. 9
