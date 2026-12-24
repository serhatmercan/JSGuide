// Helper: Count the Comparisons Instead of Measuring Time
function countSteps(work) {
    let iSteps = 0;
    work(() => { iSteps += 1; });
    return iSteps;
}
const createNumbers = (iLength) => Array.from({ length: iLength }, (_, i) => i);

// Growth: What Happens w/ 4 Times the Data?
function getGrowth(countFor) {
    return countFor(4000) / countFor(1000);
}
const countOneLoop = (iLength) => countSteps((step) => createNumbers(iLength).forEach(step));
const countLoopInLoop = (iLength) => countSteps((step) => {
    const aNumbers = createNumbers(iLength);
    aNumbers.forEach(() => aNumbers.forEach(step));
});
function countHalving(iLength) {
    let iSteps = 0;
    for (let iRest = iLength; iRest > 1; iRest = Math.floor(iRest / 2)) {
        iSteps += 1;
    }
    return iSteps;
}
getGrowth(countOneLoop);                   // => 4 (linear)
getGrowth(countLoopInLoop);                // => 16 (quadratic)
countHalving(4000) - countHalving(1000);   // => 2 (logarithmic: two more steps, not 4 times as many)

// Hidden Loop: includes Inside filter
// NOTE: The counting version does the same as aBlocked.includes(iID).
function countIncludes(iLength) {
    const aBlocked = createNumbers(iLength);
    const aIDs = aBlocked.map((iID) => iID + iLength);  // not found: every search goes to the end
    return countSteps((step) => aIDs.filter((iID) => aBlocked.some((iBlocked) => {
        step();
        return iBlocked === iID;
    })));
}
countIncludes(1000);  // => 1000000
countIncludes(4000);  // => 16000000

// Helper: Compare the Time of Two Ways, Median of 3
function measure(work) {
    const aTimes = Array.from({ length: 3 }, () => {
        const fStart = performance.now();
        work();
        return performance.now() - fStart;
    });
    return aTimes.sort((fFirst, fSecond) => fFirst - fSecond)[1];
}

// Index: Build a Set Once, Then Ask It
const removeWithArray = (aIDs, aBlocked) => aIDs.filter((sID) => !aBlocked.includes(sID));
function removeWithSet(aIDs, aBlocked) {
    const oBlocked = new Set(aBlocked);
    return aIDs.filter((sID) => !oBlocked.has(sID));
}
removeWithArray(["A1", "B2", "C3"], ["B2"]);  // => ["A1", "C3"]
removeWithSet(["A1", "B2", "C3"], ["B2"]);    // => ["A1", "C3"]

const createIDs = (iLength, sPrefix) => createNumbers(iLength).map((i) => `${sPrefix}${i}`);
const aManyIDs = createIDs(8000, "A");
const aManyBlocked = createIDs(8000, "B");

const fArrayTime = measure(() => removeWithArray(aManyIDs, aManyBlocked));
const fSetTime = measure(() => removeWithSet(aManyIDs, aManyBlocked));

fArrayTime > 5 * fSetTime;  // => true

// Trap: A Set Built Inside the Loop Is a Loop Again
function removeWithSetInside(aIDs, aBlocked) {
    return aIDs.filter((sID) => !new Set(aBlocked).has(sID));
}
const aSomeIDs = aManyIDs.slice(0, 1000);
const aSomeBlocked = aManyBlocked.slice(0, 1000);

const fInsideTime = measure(() => removeWithSetInside(aSomeIDs, aSomeBlocked));
const fOutsideTime = measure(() => removeWithSet(aSomeIDs, aSomeBlocked));

fInsideTime > 5 * fOutsideTime;  // => true

// Index: Join Two Lists w/ a Map
const aOrders = [{ ID: 1, CustomerID: "C2" }, { ID: 2, CustomerID: "C1" }];
const aCustomers = [{ ID: "C1", Name: "Anna" }, { ID: "C2", Name: "John" }];

function addNames(aOrders, aCustomers) {
    const oByID = new Map(aCustomers.map((oCustomer) => [oCustomer.ID, oCustomer]));
    return aOrders.map((oOrder) => ({ ID: oOrder.ID, Name: oByID.get(oOrder.CustomerID)?.Name }));
}
addNames(aOrders, aCustomers);  // => [{ ID: 1, Name: "John" }, { ID: 2, Name: "Anna" }]

// Trap: Spread in reduce Copies Everything Again in Each Step
function countCopies(iLength) {
    return countSteps((step) => createNumbers(iLength).reduce((aResult, iNumber) => {
        aResult.forEach(step);  // the work of [...aResult, iNumber]
        aResult.push(iNumber);
        return aResult;
    }, []));
}
countCopies(1000);  // => 499500
countCopies(4000);  // => 7998000

const indexWithSpread = (aIDs) => aIDs.reduce((oIndex, sID, i) => ({ ...oIndex, [sID]: i }), {});
const indexWithEntries = (aIDs) => Object.fromEntries(aIDs.map((sID, i) => [sID, i]));

indexWithSpread(["A1", "B2"]);   // => { A1: 0, B2: 1 }
indexWithEntries(["A1", "B2"]);  // => { A1: 0, B2: 1 }
measure(() => indexWithSpread(aSomeIDs)) > 5 * measure(() => indexWithEntries(aSomeIDs));  // => true

// Trap: shift on a Long Array Moves All Other Elements
// NOTE: The jump in time comes from a limit inside the engine, in Node.js 24 between 16,000 and 17,000
// elements. A new version may move it; the result below then needs a longer array.
function emptyWithShift(aQueue) {
    let iSum = 0;
    while (aQueue.length > 0) {
        iSum += aQueue.shift();
    }
    return iSum;
}
function emptyWithIndex(aQueue) {
    let iSum = 0;
    for (let iNext = 0; iNext < aQueue.length; iNext += 1) {
        iSum += aQueue[iNext];
    }
    return iSum;
}
emptyWithShift([1, 2, 3]);  // => 6
emptyWithIndex([1, 2, 3]);  // => 6
measure(() => emptyWithShift(createNumbers(20_000))) > 5 * measure(() => emptyWithIndex(createNumbers(20_000)));  // => true

// Sorted Data: Halve the Range Instead of Searching from the Start
function findIndexSorted(aSorted, iWanted, step = () => {}) {
    let iLow = 0;
    let iHigh = aSorted.length - 1;
    while (iLow <= iHigh) {
        step();
        const iMiddle = (iLow + iHigh) >> 1;
        if (aSorted[iMiddle] === iWanted) {
            return iMiddle;
        }
        if (aSorted[iMiddle] < iWanted) {
            iLow = iMiddle + 1;
        } else {
            iHigh = iMiddle - 1;
        }
    }
    return -1;
}
const aSorted = createNumbers(1_000_000);

findIndexSorted(aSorted, 999_999);                              // => 999999
countSteps((step) => findIndexSorted(aSorted, 999_999, step));  // => 20
countSteps((step) => aSorted.findIndex((iNumber) => {
    step();
    return iNumber === 999_999;
}));
// => 1000000

// Largest Value: Sorting Does More Than Needed
const aPrices = [30, 10, 20];

aPrices.toSorted((iFirst, iSecond) => iSecond - iFirst)[0];  // => 30 (n log n, and a copy)
aPrices.reduce((iMax, iPrice) => Math.max(iMax, iPrice));    // => 30 (one pass)

// Stop Early: some and find End at the First Match, filter Does Not
const countCalls = (sMethod) => countSteps((step) => createNumbers(1000)[sMethod]((iNumber) => {
    step();
    return iNumber === 3;
}));
countCalls("filter");  // => 1000
countCalls("some");    // => 4

// Small Data: The Simple Way Is Good Enough
const aStates = ["new", "paid", "sent"];

measure(() => aStates.includes("sent")) < 1;  // => true (milliseconds; a Set would not be noticed)
