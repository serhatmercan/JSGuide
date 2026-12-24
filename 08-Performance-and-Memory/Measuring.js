// Duration: Two Readings of the Same Clock
function measure(work) {
    const fStart = performance.now();
    work();
    return performance.now() - fStart;
}
const sumTo = (iLimit) => {
    let iSum = 0;
    for (let i = 1; i <= iLimit; i += 1) {
        iSum += i;
    }
    return iSum;
};
measure(() => sumTo(1_000_000));  // => e.g. 1.4

// Trap: The Clock of Date.now May Be Set Back During the Work
// NOTE: The readings are simulated here. The clock of performance.now never goes back.
function measureWith(getTime, work) {
    const iStart = getTime();
    work();
    return getTime() - iStart;
}
const createClock = (aReadings) => () => aReadings.shift();

measureWith(createClock([10_000, 10_250]), () => {});  // => 250
measureWith(createClock([10_000, 9_400]), () => {});   // => -600

// Point in Time: timeOrigin Connects Both Clocks
// NOTE: Use it to compare times from a page and its workers, which have different origins.
Math.abs(performance.timeOrigin + performance.now() - Date.now()) < 1000;  // => true

// Async Work: Measure until the Promise Is Settled
const loadOrder = () => new Promise((resolve) => {
    setTimeout(resolve, 60, "order");
});

async function measureAsync(work) {
    const fStart = performance.now();
    await work();
    return performance.now() - fStart;
}
measure(loadOrder) < 30;                                   // => true (only the start of the work)
measureAsync(loadOrder).then((fTime) => fTime >= 55);      // => true

// Percentile: The Smallest Value That Covers the Given Share
function getPercentile(aValues, iPercent) {
    const aSorted = aValues.toSorted((fFirst, fSecond) => fFirst - fSecond);
    return aSorted[Math.ceil(iPercent / 100 * aSorted.length) - 1];
}
const getMean = (aValues) => aValues.reduce((fSum, fValue) => fSum + fValue, 0) / aValues.length;

// Mean: A Number That No Request Had
const aRequests = [...Array(18).fill(20), 900, 1000];  // 18 fast requests and 2 slow ones

getMean(aRequests);            // => 113
getPercentile(aRequests, 50);  // => 20
getPercentile(aRequests, 95);  // => 900

// Trap: The Mean of Two Percentiles Is Not a Percentile
const aFirstServer = Array(90).fill(20);
const aSecondServer = Array(10).fill(900);

getMean([getPercentile(aFirstServer, 95), getPercentile(aSecondServer, 95)]);  // => 460
getPercentile([...aFirstServer, ...aSecondServer], 95);                        // => 900

// Cold Run: The First Call Does Extra Work
let aSquares = null;

function getSquare(iNumber) {
    aSquares ??= Array.from({ length: 200_000 }, (_, i) => i * i);  // built once
    return aSquares[iNumber];
}
const [fColdRun, ...aWarmRuns] = Array.from({ length: 50 }, () => measure(() => getSquare(7)));

fColdRun > 5 * getPercentile(aWarmRuns, 50);  // => true (report both, never mix them)

// Short Work: Repeat It, the Clock Is Too Coarse for One Call
// NOTE: In a page the clock moves in steps of 0.1 ms, or 0.005 ms with cross-origin isolation.
const oPrices = new Map([["A1", 10]]);
const iCalls = 100_000;
let iTotal = 0;  // the result is used, so that the engine cannot skip the work

const fAllCalls = measure(() => {
    for (let i = 0; i < iCalls; i += 1) {
        iTotal += oPrices.get("A1");
    }
});
iTotal;                         // => 1000000
fAllCalls / iCalls * 1000;      // => e.g. 0.011 (microseconds per call)

// Mark and Measure: Named Times That the Developer Tools Show, Too
performance.mark("load-start", { startTime: 100 });  // without startTime: now
performance.mark("load-end", { startTime: 350 });
performance.measure("load", "load-start", "load-end").duration;  // => 250

// Measure: Without Marks, with Details
const oMeasure = performance.measure("render", { start: 400, duration: 30, detail: { Rows: 50 } });

oMeasure.duration;     // => 30
oMeasure.detail.Rows;  // => 50

// Trap: A Mark That Does Not Exist
function getMeasureError() {
    try {
        performance.measure("save", "save-start");
        return "none";
    } catch (oError) {
        return oError.name;
    }
}
getMeasureError();  // => SyntaxError

// Helper: Measure a Function, Also When It Fails
async function withMeasure(sName, work) {
    const fStart = performance.now();
    try {
        return await work();
    } finally {
        performance.measure(sName, { start: fStart });
    }
}
const failOrder = async () => {
    throw new Error("no connection");
};
const countEntries = (sName) => performance.getEntriesByName(sName).length;

withMeasure("order-load", loadOrder).then(() => countEntries("order-load"));   // => 1
withMeasure("order-fail", failOrder).catch(() => countEntries("order-fail"));  // => 1

// Observer: Receives New Entries Later, Not During the Work
function observeSave() {
    const aSteps = [];
    return new Promise((resolve) => {
        const oObserver = new PerformanceObserver((oList) => {
            aSteps.push(`${oList.getEntriesByName("save").length} entries`);
            oObserver.disconnect();
            resolve(aSteps.join(", "));
        });
        oObserver.observe({ type: "measure" });
        performance.measure("save", { start: 0, duration: 5 });
        performance.measure("save", { start: 5, duration: 9 });
        aSteps.push("saved");
    });
}
observeSave();  // => saved, 2 entries

// Observer: buffered Adds the Entries Recorded Before
function observeEarlier() {
    return new Promise((resolve) => {
        const oObserver = new PerformanceObserver((oList) => {
            oObserver.disconnect();
            resolve(oList.getEntriesByName("render")[0].duration);
        });
        oObserver.observe({ type: "measure", buffered: true });
    });
}
observeEarlier();  // => 30

// Trap: An Unknown Type Gives No Error, So Check It First
const isObservable = (sType) => PerformanceObserver.supportedEntryTypes.includes(sType);

isObservable("measure");          // => true
isObservable("no-such-type");     // => false
new PerformanceObserver(() => {}).observe({ type: "no-such-type" });  // no error, and no entries

// Clean Up: Marks and Measures Stay until They Are Cleared
for (let i = 0; i < 500; i += 1) {
    performance.mark("request");
}
performance.getEntriesByName("request").length;  // => 500

performance.clearMarks("request");
performance.getEntriesByName("request").length;  // => 0
