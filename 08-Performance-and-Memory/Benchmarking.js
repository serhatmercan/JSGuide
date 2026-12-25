import { execFile } from "node:child_process";
import { createHistogram } from "node:perf_hooks";
import { promisify } from "node:util";

// Helper: Time and Median
function measure(work) {
    const fStart = performance.now();
    work();
    return performance.now() - fStart;
}
function getMedian(aValues) {
    return aValues.toSorted((fFirst, fSecond) => fFirst - fSecond)[Math.floor(aValues.length / 2)];
}
let xSink;  // each result goes here, so that the engine cannot remove the work

// Warm-Up: The First Call Runs Code That Is Not Yet Optimized
const aOrders = Array.from({ length: 200 }, (_, i) => ({ Price: i, Name: `Order ${i}` }));
function getTotal(aList) {
    let iTotal = 0;
    for (const oOrder of aList) {
        if (oOrder.Name.length > 1) {
            iTotal += oOrder.Price * 2;
        }
    }
    return iTotal;
}
const aCalls = Array.from({ length: 3000 }, () => measure(() => { xSink = getTotal(aOrders); }));

aCalls[0] > 5 * getMedian(aCalls.slice(-500));  // => true
aCalls[0] / getMedian(aCalls.slice(-500));      // => e.g. 130 (times slower)

// Trap: The Result Is Not Used, So the Engine Removes the Work
const iSteps = 1_000_000;
function calculateForNobody() {
    for (let i = 0; i < iSteps; i += 1) {
        Math.sin(i);
    }
}
function calculateSum() {
    let fSum = 0;
    for (let i = 0; i < iSteps; i += 1) {
        fSum += Math.sin(i);
    }
    return fSum;
}
const repeat = (iTimes, work) => Array.from({ length: iTimes }, () => measure(work));
const fRemoved = getMedian(repeat(9, calculateForNobody));
const fUsed = getMedian(repeat(9, () => { xSink = calculateSum(); }));

fUsed > 5 * fRemoved;           // => true (the first loop measures nothing)
fRemoved / iSteps * 1_000_000;  // => e.g. 0.6 (nanoseconds per step: too good to be true)

// Trap: The Order of the Candidates
// NOTE: V8 inserts the code of a function into the loop while the loop has only ever called that one function.
// One other candidate is enough to end this, also for the first one.
function runLoop(calculate) {
    let iSum = 0;
    for (let i = 0; i < 3_000_000; i += 1) {
        iSum += calculate(i);
    }
    return iSum;
}
const addOne = (iValue) => iValue + 1;
const addTwo = (iValue) => iValue + 2;
const measureCandidate = (calculate) => getMedian(repeat(5, () => { xSink = runLoop(calculate); }));
const fAlone = measureCandidate(addOne);
measureCandidate(addTwo);
const fAfterOther = measureCandidate(addOne);  // the same function as before

fAfterOther > 1.5 * fAlone;  // => true
fAfterOther / fAlone;        // => e.g. 3.9

// One Process per Candidate: No Candidate Changes the Engine for the Next One
const execFileAsync = promisify(execFile);
const sProgram = `
    const oWays = { loop: (a) => { let i = 0; for (const x of a) { i += x; } return i; },
                    reduce: (a) => a.reduce((i, x) => i + x, 0) };
    const work = oWays[process.argv[1]];
    const aData = Array.from({ length: 1000 }, (_, i) => i);
    let xSink;
    const run = () => {
        const f = performance.now();
        for (let i = 0; i < 2000; i++) { xSink = work(aData); }
        return performance.now() - f;
    };
    const aTimes = Array.from({ length: 15 }, run).slice(5).sort((a, b) => a - b);
    console.log(JSON.stringify({ Way: process.argv[1], Result: xSink, Time: aTimes[5] }));`;

async function measureInProcess(sWay) {
    const { stdout: sOutput } = await execFileAsync(process.execPath, ["-e", sProgram, sWay]);
    return JSON.parse(sOutput);
}
measureInProcess("loop").then((oRun) => `${oRun.Way}: ${oRun.Result}`);      // => loop: 499500
measureInProcess("reduce").then((oRun) => `${oRun.Way}: ${oRun.Result}`);    // => reduce: 499500
measureInProcess("loop").then((oRun) => oRun.Time);                          // => e.g. 1.1

// Variance: One Disturbed Run Moves the Mean, Not the Median
const getMean = (aValues) => aValues.reduce((fSum, fValue) => fSum + fValue, 0) / aValues.length;
const aDisturbed = [10, 11, 10, 12, 10, 11, 90];  // the last run met a garbage collection

getMean(aDisturbed);    // => 22
getMedian(aDisturbed);  // => 11

// Winner: Only If the Middle Halves of the Results Do Not Overlap
function getRange(aTimes) {
    const aSorted = aTimes.toSorted((fFirst, fSecond) => fFirst - fSecond);
    const getPart = (fShare) => aSorted[Math.floor(fShare * (aSorted.length - 1))];
    return { Low: getPart(0.25), Median: getPart(0.5), High: getPart(0.75) };
}
function getWinner(oTimes) {
    const [[sFirst, oFirst], [, oSecond]] = Object.entries(oTimes)
        .map(([sName, aTimes]) => [sName, getRange(aTimes)])
        .sort(([, oA], [, oB]) => oA.Median - oB.Median);
    return oFirst.High < oSecond.Low ? sFirst : "no clear winner";
}
getRange([10, 11, 10, 12, 90]);                                      // => { Low: 10, Median: 11, High: 12 }
getWinner({ Array: [40, 41, 42, 44, 90], Set: [10, 11, 10, 12, 90] });  // => Set
getWinner({ Loop: [10, 12, 11, 14, 13], Map: [11, 13, 12, 14, 10] });   // => no clear winner

// Coarse Clock: Repeat Short Work until the Time Is Long Enough
// NOTE: The clock is simulated. It moves in steps of 100 microseconds, as in a page, and one call takes 30.
function createCoarseClock() {
    let iTime = 0;
    return { getTime: () => Math.floor(iTime / 100) * 100, work: () => { iTime += 30; } };
}
function getTimePerCall(work, getTime, iCalls) {
    const fStart = getTime();
    for (let i = 0; i < iCalls; i += 1) {
        work();
    }
    return (getTime() - fStart) / iCalls;
}
function findCalls(work, getTime, fMinTime) {
    let iCalls = 1;
    while (getTimePerCall(work, getTime, iCalls) * iCalls < fMinTime) {
        iCalls *= 2;
    }
    return iCalls;
}
const { getTime, work } = createCoarseClock();
getTimePerCall(work, getTime, 1);     // => 0 (looks free)
getTimePerCall(work, getTime, 1000);  // => 30
findCalls(work, getTime, 5000);       // => 256

// Good Helper: Same Result, Enough Calls, Warm-Up, Changing Order, All Results Used
function compareWays(oWays, { Rounds: iRounds = 15, MinTime: fMinTime = 2 } = {}) {
    const aWays = Object.entries(oWays);
    const [sExpected, ...aOthers] = aWays.map(([, run]) => JSON.stringify(run()));
    if (aOthers.some((sResult) => sResult !== sExpected)) {
        throw new Error("The ways do not give the same result");
    }
    const now = () => performance.now();
    const keep = (run) => () => { xSink = run(); };
    const aPlans = aWays.map(([sName, run]) => {
        repeat(200, keep(run));  // warm-up
        return { Name: sName, Run: keep(run), Calls: findCalls(keep(run), now, fMinTime), Times: [] };
    });
    for (let i = 0; i < iRounds; i += 1) {
        const aOrder = i % 2 ? aPlans : aPlans.toReversed();  // A B, B A, A B, ...
        aOrder.forEach((oPlan) => oPlan.Times.push(getTimePerCall(oPlan.Run, now, oPlan.Calls)));
    }
    return Object.fromEntries(aPlans.map((oPlan) => [oPlan.Name, oPlan.Times]));
}
const aIDs = Array.from({ length: 500 }, (_, i) => `ID${i}`);
const oIDs = new Set(aIDs);
const oTimes = compareWays({
    Array: () => aIDs.filter((sID) => aIDs.includes(sID)).length,
    Set: () => aIDs.filter((sID) => oIDs.has(sID)).length
});
getWinner(oTimes);                                    // => Set
getMedian(oTimes.Array) > 3 * getMedian(oTimes.Set);  // => true

// Trap: The Faster Way Is Faster Because It Does Something Else
function compareWrongWays() {
    try {
        compareWays({ Sorted: () => [10, 9, 1].sort((iA, iB) => iA - iB), Fast: () => [10, 9, 1].sort() });
        return "compared";
    } catch (oError) {
        return oError.message;
    }
}
compareWrongWays();  // => The ways do not give the same result

// Trap: Data That Never Occurs
// NOTE: The searched text is always the first element. With real data it is often missing.
const measureSearch = (sText) => getMedian(repeat(9, () => {
    for (let i = 0; i < 2000; i += 1) {
        xSink = aIDs.indexOf(sText);
    }
}));
measureSearch("ID none") > 3 * measureSearch("ID0");  // => true

// Histogram: timerify Records Each Call of a Function, in Nanoseconds
const oHistogram = createHistogram();
const getTotalTimed = performance.timerify(getTotal, { histogram: oHistogram });
for (let i = 0; i < 100; i += 1) {
    xSink = getTotalTimed(aOrders);
}
oHistogram.count;           // => 100
oHistogram.percentile(50);  // => e.g. 500
oHistogram.max;             // => e.g. 28000

// Environment: Without These Lines a Number Means Little
[process.version, process.versions.v8, process.platform, process.arch].join(" ");  // => e.g. v24.24.0 13.6.233.17 win32 x64
