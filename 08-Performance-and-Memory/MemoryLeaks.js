// VERSION-DEPENDENT: abort signal that frees the listeners it removes, Node.js 24.22+

import { spawnSync } from "node:child_process";

// Helper: Memory Is Measured in a Second Process That Can Start the Garbage Collection
// NOTE: gc() exists only with --expose-gc. Use it to examine memory, never in the program itself.
const createRows = () => Array.from({ length: 200_000 }, (_, i) => ({ ID: i }));

async function measureHeap() {
    for (let i = 0; i < 2; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        gc();
    }
    return process.memoryUsage().heapUsed / 2 ** 20;
}

function runNode(sSource, aOptions) {
    const oResult = spawnSync(process.execPath, [...aOptions, "--eval", sSource], { encoding: "utf8" });
    return { Code: oResult.status, Output: oResult.stdout.trim(), Errors: oResult.stderr };
}

// Helper: Megabytes That Are Still in Use after the Function Has Returned
function measureGrowth(work) {
    const oResult = runNode(`
        const createRows = ${createRows};
        const measureHeap = ${measureHeap};
        (async () => {
            const fBefore = await measureHeap();
            globalThis.xResult = (${work})();
            console.log(await measureHeap() - fBefore);
            process.exit();
        })();`, ["--expose-gc"]);
    if (oResult.Code !== 0) {
        throw new Error(oResult.Errors);
    }
    return Number(oResult.Output);
}
const isHeld = (work) => measureGrowth(work) > 4;  // the 200,000 rows need more than that

// Reachable: Held as Long as Something Leads to It
measureGrowth(() => createRows());       // => e.g. 7.6 (the result is stored in a global variable)
isHeld(() => createRows());              // => true
isHeld(() => createRows().length);       // => false (only the number is stored)

// Cycle: Two Objects That Point to Each Other Are Not a Leak
isHeld(() => {
    const oOrder = { Rows: createRows() };
    const oCustomer = { Order: oOrder };
    oOrder.Customer = oCustomer;
});  // => false

// Closure: Holds the Variables That It Uses
isHeld(() => {
    const aRows = createRows();
    return () => aRows.length;
});  // => true

isHeld(() => {
    const iCount = createRows().length;
    return () => iCount;
});  // => false

// Trap: Closures of One Scope Share Their Variables
// NOTE: The returned function does not use aRows, but logRows does. This is a detail of the engine (V8).
isHeld(() => {
    const aRows = createRows();
    const iCount = aRows.length;
    const logRows = () => console.log(aRows);  // never called, never returned
    return () => iCount;
});  // => true

// Listener: A Long-Living Target Holds the Listener and Its Data
isHeld(() => {
    const oBus = new EventTarget();
    const openView = () => {
        const aRows = createRows();
        oBus.addEventListener("refresh", () => aRows.length);
    };
    openView();
    return oBus;
});  // => true

// Listener: One Signal Removes All Listeners of a View
isHeld(() => {
    const oBus = new EventTarget();
    const openView = () => {
        const aRows = createRows();
        const oController = new AbortController();
        oBus.addEventListener("refresh", () => aRows.length, { signal: oController.signal });
        oBus.addEventListener("resize", () => aRows.length, { signal: oController.signal });
        return () => oController.abort();
    };
    const closeView = openView();
    closeView();
    return oBus;
});  // => false

// Timer: An Interval Holds Its Data until It Is Cleared
isHeld(() => {
    const aRows = createRows();
    setInterval(() => aRows.length, 60_000);
});  // => true

isHeld(() => {
    const aRows = createRows();
    const oTimer = setInterval(() => aRows.length, 60_000);
    clearInterval(oTimer);
});  // => false

// Trap: unref Lets Node.js End, but Releases Nothing
isHeld(() => {
    const aRows = createRows();
    setInterval(() => aRows.length, 60_000).unref();
});  // => true

// Cache w/out a Limit: Every New Key Stays Forever
const oTexts = new Map();

function getText(sKey) {
    if (!oTexts.has(sKey)) {
        oTexts.set(sKey, `text of ${sKey}`);
    }
    return oTexts.get(sKey);
}
for (let i = 0; i < 1000; i += 1) {
    getText(`search ${i}`);  // the key comes from the user, so the number of keys has no end
}
oTexts.size;  // => 1000

// Cache w/ a Limit: The Entry That Was Not Used for the Longest Time Goes First (LRU)
class LimitedCache {
    #oEntries = new Map();  // keeps the order of insertion
    #iLimit;

    constructor(iLimit) {
        this.#iLimit = iLimit;
    }

    get Keys() {
        return [...this.#oEntries.keys()];
    }

    get(sKey) {
        if (!this.#oEntries.has(sKey)) {
            return undefined;
        }
        const xValue = this.#oEntries.get(sKey);
        this.set(sKey, xValue);  // moves the entry to the end
        return xValue;
    }

    set(sKey, xValue) {
        this.#oEntries.delete(sKey);
        this.#oEntries.set(sKey, xValue);
        if (this.#oEntries.size > this.#iLimit) {
            this.#oEntries.delete(this.#oEntries.keys().next().value);
        }
    }
}

function showLimit() {
    const oCache = new LimitedCache(2);
    oCache.set("A", 1);
    oCache.set("B", 2);
    oCache.get("A");
    oCache.set("C", 3);  // B is the oldest now
    return oCache.Keys.join(" ");
}
showLimit();  // => A C

// Buffer: Its Bytes Are Not Part of the JavaScript Heap
// NOTE: A garbage collection can run between the two measurements and make the heap smaller. So compare the growth with
// a limit, do not show it as a number.
function describeGrowth(create) {
    const oBefore = process.memoryUsage();
    const xData = create();
    const oAfter = process.memoryUsage();
    const getGrowth = (sPart) => (oAfter[sPart] - oBefore[sPart]) / 2 ** 20;
    const bSmall = getGrowth("heapUsed") < 1;
    return `length ${xData.length}, heap below 1 MB: ${bSmall}, 20 MB outside: ${getGrowth("arrayBuffers") > 19}`;
}
const compareParts = (create) => runNode(`
    const createRows = ${createRows};
    console.log((${describeGrowth})(${create}));`, []).Output;

compareParts(() => Buffer.alloc(20 * 2 ** 20));  // => length 20971520, heap below 1 MB: true, 20 MB outside: true
compareParts(() => createRows());                // => length 200000, heap below 1 MB: false, 20 MB outside: false

// Heap Limit: The Process Ends, and No catch Can Stop It
function fillHeap() {
    const aAll = [];
    try {
        for (;;) {
            aAll.push(new Array(100_000).fill(1.5));
        }
    } catch {
        console.log("caught");
    }
}
const oCrash = runNode(`(${fillHeap})()`, ["--max-old-space-size=32"]);

oCrash.Code === 0;                             // => false
oCrash.Output;                                 // => "" (the catch block did not run)
oCrash.Errors.includes("heap out of memory");  // => true
