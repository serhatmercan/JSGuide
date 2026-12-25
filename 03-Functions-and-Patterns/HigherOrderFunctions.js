// Pipe: The Result of One Function Is the Input of the Next One
const pipe = (...aSteps) => (xValue) => aSteps.reduce((xResult, step) => step(xResult), xValue);

const toSlug = pipe(
    (sText) => sText.trim(),
    (sText) => sText.toLowerCase(),
    (sText) => sText.replaceAll(" ", "-")
);
toSlug("  Blue Pen ");  // => blue-pen

// Configured Function: Settings First, Data Later
const createFilter = (iMinPrice) => (oItem) => oItem.Price >= iMinPrice;
const aItems = [{ Name: "Pen", Price: 2 }, { Name: "Bag", Price: 40 }];

aItems.filter(createFilter(10)).map((oItem) => oItem.Name);  // => ["Bag"]

// Currying: One Argument After the Other, until All Are There
function curry(work) {
    return function collect(...aArguments) {
        return aArguments.length >= work.length
            ? work.apply(this, aArguments)
            : (...aMore) => collect.apply(this, [...aArguments, ...aMore]);
    };
}
const getVolume = curry((iWidth, iHeight, iDepth) => iWidth * iHeight * iDepth);

getVolume(2)(3)(4);  // => 24
getVolume(2, 3)(4);  // => 24

// Trap: Default and Rest Parameters Do Not Count in length
((a, b = 1, c) => a).length;     // => 1
curry((a, b = 10) => a + b)(1);  // => 11 (called at once, nobody can give b later)

// Trap: The Caller Passes More Arguments Than You Expect
["1", "2", "3"].map(parseInt);                     // => [1, NaN, NaN] (the index becomes the number base)
["1", "2", "3"].map((sText) => parseInt(sText, 10));  // => [1, 2, 3]

// Once: Later Calls Get the First Result
function once(work) {
    let bDone = false;
    let xResult;
    return function (...aArguments) {
        if (!bDone) {
            xResult = work.apply(this, aArguments);
            bDone = true;  // after the call: an error does not count as done
        }
        return xResult;
    };
}
let iStarts = 0;
const start = once(() => { iStarts += 1; return "started"; });
start();
start();   // => started
iStarts;   // => 1

// Memoize: Keep the Result per Key, w/ a Limit
// NOTE: The oldest entry goes first. For "not used for the longest time" see the LRU cache in ./MemoryLeaks.js in 08.
function memoize(work, { getKey = (xValue) => xValue, Limit: iLimit = 100 } = {}) {
    const oResults = new Map();
    return function (...aArguments) {
        const xKey = getKey(...aArguments);
        if (oResults.has(xKey)) {
            return oResults.get(xKey);
        }
        const xResult = work.apply(this, aArguments);
        oResults.set(xKey, xResult);
        if (oResults.size > iLimit) {
            oResults.delete(oResults.keys().next().value);
        }
        return xResult;
    };
}
let iRuns = 0;
const square = memoize((iValue) => { iRuns += 1; return iValue * iValue; }, { Limit: 2 });
square(3);
square(3);  // => 9
iRuns;      // => 1
square(4);
square(5);  // the third key, so the entry for 3 goes
square(3);
iRuns;      // => 4

// Trap: The Default Key Is Only the First Argument
const addWrong = memoize((iFirst, iSecond) => iFirst + iSecond);
addWrong(1, 2);  // => 3
addWrong(1, 5);  // => 3 (wrong, it should be 6)
const addRight = memoize((iFirst, iSecond) => iFirst + iSecond, { getKey: (...aValues) => aValues.join("|") });
addRight(1, 2);  // => 3
addRight(1, 5);  // => 6

// Trap: JSON.stringify as a Key, Same Content in Another Order, or Different Content w/ the Same Text
JSON.stringify({ City: "Rome", Page: 1 }) === JSON.stringify({ Page: 1, City: "Rome" });  // => false (counts twice)
JSON.stringify([NaN]) === JSON.stringify([null]);                                         // => true
JSON.stringify(new Set([1])) === JSON.stringify(new Set([2]));                            // => true (wrong result)

// Answer: Name the Parts That Matter
const getSearchKey = ({ City: sCity, Page: iPage = 1 }) => JSON.stringify([sCity, iPage]);
getSearchKey({ City: "Rome", Page: 1 }) === getSearchKey({ Page: 1, City: "Rome" });  // => true

// Trap: All Callers Get the Same Object
const getDefaults = memoize(() => ({ Rows: 20 }));
getDefaults().Rows = 5;
getDefaults().Rows;  // => 5 (changed for everyone)

// Trap: A Rejected Promise Stays in the Cache
let iTries = 0;
async function loadPrice(sName) {
    iTries += 1;
    if (iTries === 1) {
        throw new Error("Timeout");
    }
    return `${sName}: 2`;
}
const loadWrong = memoize(loadPrice);
const oWrongRun = loadWrong("Pen")
    .catch(() => loadWrong("Pen"))
    .catch((oError) => `still ${oError.message}`);
oWrongRun;  // => still Timeout

// Answer: Remove the Entry When the Promise Fails
// NOTE: The promise is stored at once, so two callers at the same time share one request.
function memoizeAsync(work, getKey = (xValue) => xValue) {
    const oPromises = new Map();
    return (...aArguments) => {
        const xKey = getKey(...aArguments);
        if (!oPromises.has(xKey)) {
            const oPromise = (async () => work(...aArguments))();  // an error of work also becomes a rejection
            oPromises.set(xKey, oPromise);
            oPromise.catch(() => oPromises.delete(xKey));
        }
        return oPromises.get(xKey);
    };
}
let iRequests = 0;
const loadRight = memoizeAsync(async (sName) => {
    iRequests += 1;
    if (iRequests === 1) {
        throw new Error("Timeout");
    }
    return `${sName}: 2`;
});
const oRightRun = loadRight("Pen")
    .catch(() => Promise.all([loadRight("Pen"), loadRight("Pen")]))
    .then((aPrices) => `${aPrices.join(", ")} after ${iRequests} requests`);
oRightRun;  // => Pen: 2, Pen: 2 after 2 requests

// Helper: A Clock That Moves Only When You Say So
function createClock() {
    let iNow = 0;
    let iLastID = 0;
    const oTimers = new Map();
    return {
        setTimeout(run, iDelay) {
            iLastID += 1;
            oTimers.set(iLastID, { Time: iNow + iDelay, run });
            return iLastID;
        },
        clearTimeout(iID) { oTimers.delete(iID); },
        advance(iTime) {
            const iEnd = iNow + iTime;
            const getNext = () => [...oTimers].filter(([, oTimer]) => oTimer.Time <= iEnd)
                .sort(([, oA], [, oB]) => oA.Time - oB.Time)[0];
            for (let aNext = getNext(); aNext; aNext = getNext()) {
                oTimers.delete(aNext[0]);
                iNow = aNext[1].Time;
                aNext[1].run();
            }
            iNow = iEnd;
        }
    };
}

// Debounce: Wait until Nobody Has Called for a While, Then Run w/ the Last Arguments
// NOTE: The default is globalThis, not { setTimeout }. A browser accepts setTimeout only as a method of the window.
function debounce(work, iDelay, oClock = globalThis) {
    let xTimer;
    function debounced(...aArguments) {
        oClock.clearTimeout(xTimer);
        xTimer = oClock.setTimeout(() => work.apply(this, aArguments), iDelay);
    }
    debounced.cancel = () => oClock.clearTimeout(xTimer);
    return debounced;
}
const oSearchClock = createClock();
const aSearches = [];
const search = debounce((sText) => aSearches.push(sText), 300, oSearchClock);

search("p");
oSearchClock.advance(200);
search("pe");
oSearchClock.advance(200);
search("pen");
aSearches;  // => [] (400 ms, but never 300 ms of silence)
oSearchClock.advance(300);
aSearches;  // => ["pen"]

// Cancel: The Page Is Left before the Time Is Over
search("pencil");
search.cancel();
oSearchClock.advance(1000);
aSearches;  // => ["pen"]

// Trap: A New Debounced Function per Call Waits for Nobody
const aWrong = [];
const searchWrong = (sText) => debounce((sValue) => aWrong.push(sValue), 300, oSearchClock)(sText);
searchWrong("p");
searchWrong("pe");
oSearchClock.advance(300);
aWrong;  // => ["p", "pe"]

// Throttle: At Most One Run per Interval, the First Call at Once, the Last One at the End
function throttle(work, iInterval, oClock = globalThis) {
    let xTimer;
    let aLast;
    function throttled(...aArguments) {
        if (xTimer !== undefined) {
            aLast = [this, aArguments];
            return;
        }
        work.apply(this, aArguments);
        startInterval();
    }
    function startInterval() {
        xTimer = oClock.setTimeout(() => {
            xTimer = undefined;
            if (aLast) {
                const [oThis, aArguments] = aLast;
                aLast = undefined;
                work.apply(oThis, aArguments);
                startInterval();
            }
        }, iInterval);
    }
    throttled.cancel = () => {
        oClock.clearTimeout(xTimer);
        xTimer = undefined;
        aLast = undefined;
    };
    return throttled;
}
const oScrollClock = createClock();
const aPositions = [];
const savePosition = throttle((iPosition) => aPositions.push(iPosition), 100, oScrollClock);

for (let i = 0; i <= 25; i += 1) {
    savePosition(i);  // a call every 10 ms, from 0 to 250
    if (i < 25) {
        oScrollClock.advance(10);
    }
}
aPositions;  // => [0, 9, 19]
oScrollClock.advance(100);
aPositions;  // => [0, 9, 19, 25] (the last position is not lost)

// Trap: w/out the Last Call, the Final State Is Wrong
function throttleWrong(work, iInterval, oClock) {
    let bWait = false;
    return (...aArguments) => {
        if (!bWait) {
            bWait = true;
            work(...aArguments);
            oClock.setTimeout(() => { bWait = false; }, iInterval);
        }
    };
}
const aLost = [];
const saveWrong = throttleWrong((iPosition) => aLost.push(iPosition), 100, oScrollClock);
[1, 2, 3].forEach((iPosition) => saveWrong(iPosition));
oScrollClock.advance(1000);
aLost;  // => [1] (the user stopped at 3)

// Real Timer: Three Calls in a Row, One Run
const save = debounce((sText) => {
    console.log(sText);  // => third
}, 20);
["first", "second", "third"].forEach((sText) => save(sText));
