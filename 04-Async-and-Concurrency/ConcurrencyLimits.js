// Helper: Settle After a Delay
const wait = (iDelay, xValue) => new Promise(resolve => setTimeout(resolve, iDelay, xValue));

// Helper: Tasks That Remember How Many of Them Ran Together
function createMeter() {
    let iRunning = 0;
    const oMeter = {
        Peak: 0,
        async load(iID) {
            oMeter.Peak = Math.max(oMeter.Peak, ++iRunning);
            await wait(5);
            iRunning--;
            return iID * 10;
        }
    };
    return oMeter;
}

// No Limit: Every Task Starts at Once
async function loadAll(aIDs) {
    const oMeter = createMeter();
    await Promise.all(aIDs.map(oMeter.load));
    return oMeter.Peak;
}
loadAll([1, 2, 3, 4, 5, 6]);  // => 6

// Batches: A Limit, but the Slowest Task Holds Up the Next Batch
async function runInBatches(aItems, iSize, work) {
    const aResults = [];
    for (let i = 0; i < aItems.length; i += iSize) {
        aResults.push(...await Promise.all(aItems.slice(i, i + iSize).map(work)));
    }
    return aResults;
}

// NOTE: These tasks end when the example calls finish(), not after a time. So the order is always the same.
function createTasks() {
    const oOpen = {};
    return {
        work: async (sName) => {
            console.log(`start ${sName}`);
            await new Promise(resolve => { oOpen[sName] = resolve; });
            console.log(`end ${sName}`);
        },
        finish: async (sName) => {
            oOpen[sName]();
            await wait(0);  // lets the next task start first
        }
    };
}

async function showBatches() {
    const { work, finish } = createTasks();
    runInBatches(["A", "B", "C"], 2, work);
    await finish("B");
    await finish("A");  // A is the slow one: C can start only now
    await finish("C");
}
showBatches();  // => start A, start B, end B, end A, start C, end C

// Pool: Workers Take the Next Item From One Shared Iterator
async function runInPool(aItems, iLimit, work) {
    const aResults = new Array(aItems.length);
    const oEntries = aItems.entries();
    const runWorker = async () => {
        for (const [iIndex, xItem] of oEntries) {
            aResults[iIndex] = await work(xItem);
        }
    };
    await Promise.all(Array.from({ length: Math.min(iLimit, aItems.length) }, runWorker));
    return aResults;
}

async function showPool() {
    const { work, finish } = createTasks();
    runInPool(["A", "B", "C"], 2, work);
    await finish("B");
    await finish("C");  // C has started already, A is still running
    await finish("A");
}
showPool();  // => start A, start B, end B, start C, end C, end A

// Pool: The Limit Holds, Results Keep the Order of the Input
async function loadInPool(aIDs) {
    const oMeter = createMeter();
    const aResults = await runInPool(aIDs, 2, oMeter.load);
    return { Peak: oMeter.Peak, Results: aResults };
}
loadInPool([1, 2, 3, 4, 5]);  // => { Peak: 2, Results: [10, 20, 30, 40, 50] }

// Error: The Caller Gets It at Once, the Other Workers Go On
const saveRow = async (iRow) => {
    await wait(5 * iRow);
    if (iRow === 1) {
        throw new Error("row 1 failed");
    }
    console.log(`row ${iRow} saved`);
};
const showLateSaves = () => { runInPool([1, 2, 3, 4], 2, saveRow).catch(oError => console.log(oError.message)); };
showLateSaves();  // => row 1 failed, row 2 saved, row 3 saved, row 4 saved

// Error: Stop the Pool, Wait for the Running Tasks, Then Reject
async function runInSafePool(aItems, iLimit, work, { signal: oOuterSignal } = {}) {
    const aResults = new Array(aItems.length);
    const oEntries = aItems.entries();
    const oController = new AbortController();
    const oSignal = oOuterSignal ? AbortSignal.any([oOuterSignal, oController.signal]) : oController.signal;
    const runWorker = async () => {
        try {
            for (const [iIndex, xItem] of oEntries) {
                oSignal.throwIfAborted();
                aResults[iIndex] = await work(xItem, oSignal);
            }
        } catch (oError) {
            oController.abort(oError);  // only the first error counts
        }
    };
    await Promise.all(Array.from({ length: Math.min(iLimit, aItems.length) }, runWorker));
    oSignal.throwIfAborted();
    return aResults;
}
const showStoppedPool = () => { runInSafePool([1, 2, 3, 4], 2, saveRow).catch(oError => console.log(oError.message)); };
showStoppedPool();  // => row 2 saved, row 1 failed

// Signal: Cancel the Pool From Outside
runInSafePool([1, 2], 2, saveRow, { signal: AbortSignal.abort(new Error("left")) }).catch(oError => oError.message);  // => left

// Error: Go On and Report Every Item
const settle = (work) => async (xItem) => (await Promise.allSettled([work(xItem)]))[0];
const parsePrice = async (sText) => JSON.parse(sText);
runInPool(["10", "free", "30"], 2, settle(parsePrice))
    .then(aResults => aResults.map(oResult => oResult.value ?? oResult.reason.name));  // => [10, "SyntaxError", 30]

// Generator as Source: An Item Is Created Only When a Worker Is Free
async function* createOrders(iCount) {
    for (let iOrder = 1; iOrder <= iCount; iOrder++) {
        console.log(`read ${iOrder}`);
        yield iOrder;
    }
}

async function consumeInPool(oSource, iLimit, work) {
    const runWorker = async () => {
        for await (const xItem of oSource) {
            await work(xItem);
        }
    };
    await Promise.all(Array.from({ length: iLimit }, runWorker));
}
const sendOrder = async (iOrder) => {
    await wait(10 * iOrder);
    console.log(`sent ${iOrder}`);
};
const showDemand = () => { consumeInPool(createOrders(3), 2, sendOrder); };
showDemand();  // => read 1, read 2, sent 1, read 3, sent 2, sent 3

// Limiter: One Limit for Calls From Different Places
function createLimiter(iLimit) {
    const aWaiting = [];
    let iRunning = 0;

    return async function run(work) {
        if (iRunning < iLimit) {
            iRunning++;
        } else {
            await new Promise(resolve => aWaiting.push(resolve));
        }
        try {
            return await work();
        } finally {
            // NOTE: The slot goes straight to the next caller. With iRunning-- first, a new call could take
            // the same slot before the woken one runs, and the limit would be exceeded.
            const startNext = aWaiting.shift();
            if (startNext) {
                startNext();
            } else {
                iRunning--;
            }
        }
    };
}

async function loadFromTwoPlaces() {
    const oMeter = createMeter();
    const run = createLimiter(3);
    const loadPage = (aIDs) => Promise.all(aIDs.map(iID => run(() => oMeter.load(iID))));
    const [aHeader, aList] = await Promise.all([loadPage([1, 2]), loadPage([3, 4, 5, 6])]);
    return { Peak: oMeter.Peak, Count: aHeader.length + aList.length };
}
loadFromTwoPlaces();  // => { Peak: 3, Count: 6 }

// Limiter: A Rejected Task Gives Its Slot Back
async function runAfterError() {
    const run = createLimiter(1);
    await run(() => Promise.reject(new Error("failed"))).catch(() => {});
    return run(async () => "next task runs");
}
runAfterError();  // => next task runs

// Retry: The Longest Pause Doubles After Each Failure, and the Real One Is Random
// NOTE: Without the random part, all clients that failed together come back together.
const getPause = (iFailures, fRandom = Math.random()) => Math.round(fRandom * Math.min(30_000, 100 * 2 ** iFailures));
[1, 2, 3, 9].map(iFailures => getPause(iFailures, 1));    // => [200, 400, 800, 30000]
[0, 0.25, 0.5].map(fRandom => getPause(3, fRandom));      // => [0, 200, 400]

// Retry: A Last Attempt, a Signal, and Only What Is Temporary and May Run Twice
// NOTE: After a lost answer nobody knows if the other side has done the work. Reading may run twice. A payment may not,
//       unless you send a key by which the server recognises the second call. So the caller must say SafeToRepeat.
const waitOrStop = (iDelay, oSignal) => new Promise((resolve, reject) => {
    oSignal?.throwIfAborted();
    const stop = () => {
        clearTimeout(oTimer);
        reject(oSignal.reason);
    };
    const oTimer = setTimeout(() => {
        oSignal?.removeEventListener("abort", stop);
        resolve();
    }, iDelay);
    oSignal?.addEventListener("abort", stop, { once: true });
});

async function retry(work, oOptions = {}) {
    const { SafeToRepeat: bSafe = false, Attempts: iAttempts = 4, signal: oSignal } = oOptions;
    const { isTemporary = () => false, getDelay = getPause } = oOptions;
    for (let iAttempt = 1; ; iAttempt++) {
        oSignal?.throwIfAborted();
        try {
            return await work(oSignal);
        } catch (oError) {
            oSignal?.throwIfAborted();  // the caller has left: its reason counts, not the error
            if (!bSafe || iAttempt >= iAttempts || !isTemporary(oError)) {
                throw oError;
            }
        }
        await waitOrStop(getDelay(iAttempt), oSignal);
    }
}

// Helper: A Server That Is Busy for the First Calls
async function callBusyServer(iFailures, oOptions) {
    let iCalls = 0;
    const load = async () => {
        if (++iCalls <= iFailures) {
            throw Object.assign(new Error(`busy ${iCalls}`), { Status: 503 });
        }
        return "loaded";
    };
    const isTemporary = (oError) => oError.Status === 503;
    const sResult = await retry(load, { SafeToRepeat: true, isTemporary, getDelay: () => 1, ...oOptions })
        .catch(oError => oError.message);
    return `${sResult}, calls: ${iCalls}`;
}
callBusyServer(2);                                // => loaded, calls: 3
callBusyServer(9);                                // => busy 4, calls: 4 (the last attempt, the caller gets its error)
callBusyServer(2, { SafeToRepeat: false });       // => busy 1, calls: 1
callBusyServer(2, { isTemporary: () => false });  // => busy 1, calls: 1 (a wrong password stays wrong)

// Retry: The Signal Ends the Pause Too
const oLeave = new AbortController();
const leaveInPause = () => {
    setImmediate(() => oLeave.abort(new Error("left")));
    return 60_000;
};
callBusyServer(9, { signal: oLeave.signal, getDelay: leaveInPause });  // => left, calls: 1

// Limit 1: Protect a Read-Change-Write Across await
function createAccount() {
    let iBalance = 100;
    return {
        read: () => wait(1, iBalance),
        write: async (iValue) => { await wait(1); iBalance = iValue; }
    };
}

async function bookTwice(run) {
    const oAccount = createAccount();
    const book = async (iAmount) => oAccount.write(await oAccount.read() + iAmount);
    await Promise.all([run(() => book(10)), run(() => book(20))]);
    return oAccount.read();
}
bookTwice(work => work());    // => 120 (the first booking is lost)
bookTwice(createLimiter(1));  // => 130

// Deadlock: A Task Waits for a Slot That It Holds Itself
async function runNested(iLimit) {
    const run = createLimiter(iLimit);
    return Promise.race([run(() => run(async () => "done")), wait(20, "still waiting")]);
}
runNested(1);  // => still waiting
runNested(2);  // => done
