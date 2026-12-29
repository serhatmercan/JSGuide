import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { mock } from "node:test";

// Every example shows an unstable test in a form that always gives the same result: with a forced order, a mocked
// clock or a fixed seed. So the cause is visible at each run.

// Helper: Run Tests in a Given Order and Say Which Ones Fail
function runInOrder(oTests, aNames) {
    return aNames.map((sName) => {
        try {
            oTests[sName]();
            return `${sName}: ok`;
        } catch {
            return `${sName}: fails`;
        }
    }).join(", ");
}

// Order: The Second Test Needs What the First One Left Behind
const createCartTests = () => {
    const aCart = [];  // one cart for all tests
    return {
        adds: () => assert.equal(aCart.push("pen"), 1),
        removes: () => assert.equal(aCart.pop(), "pen")
    };
};
runInOrder(createCartTests(), ["adds", "removes"]);  // => adds: ok, removes: ok
runInOrder(createCartTests(), ["removes", "adds"]);  // => removes: fails, adds: ok
runInOrder(createCartTests(), ["removes"]);          // => removes: fails (alone)

// Repair: Every Test Prepares What It Needs
const oOwnCartTests = {
    adds: () => {
        const aCart = [];
        assert.equal(aCart.push("pen"), 1);
    },
    removes: () => {
        const aCart = ["pen"];
        assert.equal(aCart.pop(), "pen");
    }
};
runInOrder(oOwnCartTests, ["removes", "adds"]);  // => removes: ok, adds: ok

// Random Order w/ a Seed: The Same Seed Gives the Same Order, So a Red Run Can Be Repeated
function createRandom(iSeed) {
    let iState = iSeed >>> 0;
    return () => {
        iState = (Math.imul(iState, 1664525) + 1013904223) >>> 0;
        return iState / 2 ** 32;
    };
}
function shuffle(aItems, getRandom) {
    const aCopy = [...aItems];
    for (let i = aCopy.length - 1; i > 0; i -= 1) {
        const iOther = Math.floor(getRandom() * (i + 1));
        [aCopy[i], aCopy[iOther]] = [aCopy[iOther], aCopy[i]];
    }
    return aCopy;
}
const getOrder = (iSeed) => shuffle(["a", "b", "c", "d"], createRandom(iSeed)).join("");
getOrder(1) === getOrder(1);  // => true
getOrder(1) === getOrder(2);  // => false

// Random Values: Red in About 1 of 6 Runs, w/ a Fixed Seed in Every Run
// NOTE: Math.round() gives the index behind the last item in one of six picks, and the first item only half as often
//       as it should. Math.floor() is right: each item comes in about one of three picks.
const pickWrong = (aItems, getRandom) => aItems[Math.round(getRandom() * aItems.length)];
const pick = (aItems, getRandom) => aItems[Math.floor(getRandom() * aItems.length)];
const countPicks = (pickItem) => {
    const getRandom = createRandom(1);
    const oCounts = { pen: 0, ink: 0, cap: 0, undefined: 0 };
    for (let i = 0; i < 6000; i += 1) oCounts[pickItem(["pen", "ink", "cap"], getRandom)] += 1;
    return oCounts;
};
countPicks(pickWrong);  // => { pen: 1011, ink: 1999, cap: 2039, undefined: 951 }
countPicks(pick);       // => { pen: 2022, ink: 1991, cap: 1987, undefined: 0 }

// Date: Green until 28 January, Red on the Last Three Days
// NOTE: "One month later" is 29, 30 or 31 February. In 2026 JavaScript turns them into 1, 2 and 3 March. In a leap year
//       29 February exists, so only the last two days are red.
const getNextMonth = () => {
    const oDate = new Date();
    oDate.setUTCMonth(oDate.getUTCMonth() + 1);
    return oDate.getUTCMonth() + 1;
};
const getNextMonthOn = (sDay) => {
    mock.timers.enable({ apis: ["Date"], now: new Date(sDay) });
    try {
        return getNextMonth();
    } finally {
        mock.timers.reset();
    }
};
getNextMonthOn("2026-01-28");  // => 2
getNextMonthOn("2026-01-29");  // => 3
getNextMonthOn("2026-01-31");  // => 3
getNextMonthOn("2028-01-29");  // => 2 (a leap year)
getNextMonthOn("2028-01-30");  // => 3

// Time Zone: Another Day on Another Computer
const getDayIn = (sTimeZone) => {
    const sBefore = process.env.TZ;
    process.env.TZ = sTimeZone;
    try {
        return new Date("2026-12-31").getDate();
    } finally {
        if (sBefore === undefined) delete process.env.TZ;
        else process.env.TZ = sBefore;
    }
};
getDayIn("Europe/Istanbul");   // => 31
getDayIn("America/New_York");  // => 30

// Language: The Default Depends on the Computer, So Name It
(1234.5).toLocaleString("en-US");  // => 1,234.5
(1234.5).toLocaleString("de-DE");  // => 1.234,5

// Fixed Wait: Green on a Fast Computer, Red on a Slow One
const isSavedAfter = (iWait, iDuration) => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
        let bSaved = false;
        setTimeout(() => { bSaved = true; }, iDuration);  // the work
        mock.timers.tick(iWait);                          // the test waits a fixed time
        return bSaved;
    } finally {
        mock.timers.reset();
    }
};
isSavedAfter(100, 80);   // => true
isSavedAfter(100, 120);  // => false (the same code, a busy computer)
// Repair: Wait for the event or for the result, as in ./AsyncTesting.js

// Folder Name from the Clock: Two Runs in the Same Millisecond
const sBase = mkdtempSync(path.join(os.tmpdir(), "guide-"));
try {
    mock.timers.enable({ apis: ["Date"], now: 1000 });
    const createFolder = () => mkdirSync(path.join(sBase, `run-${Date.now()}`));
    createFolder();
    assert.throws(createFolder, { code: "EEXIST" });  // => undefined
    mock.timers.reset();
    // Repair: The System Chooses a Free Name
    mkdtempSync(path.join(sBase, "run-")) === mkdtempSync(path.join(sBase, "run-"));  // => false
} finally {
    mock.timers.reset();
    rmSync(sBase, { recursive: true, force: true, maxRetries: 3 });
}

// Port: A Fixed Number Can Be Taken, 0 Asks the System for a Free One
async function listen(iPort) {
    const oServer = net.createServer().listen(iPort, "127.0.0.1");
    await once(oServer, "listening");  // rejects when the server reports an error
    return oServer;
}
const oFirst = await listen(0);
const oSecond = await listen(0);
oFirst.address().port === oSecond.address().port;                           // => false
await assert.rejects(listen(oFirst.address().port), { code: "EADDRINUSE" });  // => undefined
await Promise.all([oFirst, oSecond].map((oServer) => new Promise((resolve) => oServer.close(resolve))));

// Trap: Repeat until Green Hides the Error, the Report Shows Only the Last Try
const repeat = (iTries, runTest) => {
    const aTries = [];
    for (let i = 0; i < iTries && aTries.at(-1) !== "ok"; i += 1) aTries.push(runTest(i) ? "ok" : "fails");
    return aTries;
};
const aTries = repeat(3, (i) => i === 2);  // the test fails twice, then it passes
aTries.at(-1);                             // => ok
aTries;                                    // => ["fails", "fails", "ok"]

// How Often It Still Shows: An Error in 1 of 5 Runs, With up to 3 Tries
(0.2 ** 3).toFixed(3);  // => 0.008 (8 of 1000 runs are red)
