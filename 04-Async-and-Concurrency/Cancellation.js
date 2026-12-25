// Controller: The Signal Before and After
const oController = new AbortController();
oController.signal.aborted;  // => false
oController.abort();
oController.signal.aborted;      // => true
oController.signal.reason.name;  // => AbortError

// Controller: Own Reason, Only the First Abort Counts
const oReasonController = new AbortController();
oReasonController.abort(new Error("page left"));
oReasonController.abort(new Error("too late"));
oReasonController.signal.reason.message;  // => page left

// Abortable Function: Check, Listen, Clean Up
function wait(iDelay, { signal: oSignal } = {}) {
    return new Promise((resolve, reject) => {
        oSignal?.throwIfAborted();

        const onAbort = () => {
            clearTimeout(iTimerID);
            reject(oSignal.reason);
        };
        const iTimerID = setTimeout(() => {
            oSignal?.removeEventListener("abort", onAbort);
            resolve("done");
        }, iDelay);
        oSignal?.addEventListener("abort", onAbort, { once: true });
    });
}

function abortAfter(iDelay) {
    const oOwnController = new AbortController();
    setTimeout(() => oOwnController.abort(), iDelay);
    return oOwnController.signal;
}
wait(1);                                                                  // => done
wait(500, { signal: abortAfter(5) }).catch(oError => oError.name);        // => AbortError
wait(500, { signal: AbortSignal.abort() }).catch(oError => oError.name);  // => AbortError (rejects at once)

// Timeout: The Reason Is a TimeoutError
wait(500, { signal: AbortSignal.timeout(5) }).catch(oError => oError.name);  // => TimeoutError

// Any: The Reason Tells Which Signal Came First
function waitWithLimit(oUserSignal, iLimit) {
    const oSignal = AbortSignal.any([oUserSignal, AbortSignal.timeout(iLimit)]);
    return wait(500, { signal: oSignal }).catch(oError => oError.name);
}
waitWithLimit(abortAfter(5), 300);  // => AbortError
waitWithLimit(abortAfter(300), 5);  // => TimeoutError

// Loop: Check the Signal Between Two Steps
async function importRows(aRows, saveRow, oSignal) {
    for (const sRow of aRows) {
        oSignal.throwIfAborted();
        await saveRow(sRow);
    }
}

// NOTE: The cancel comes from the second row, not from a timer, so the result does not depend on the speed.
function importAndCancel() {
    const oOwnController = new AbortController();
    const saveRow = async (sRow) => {
        await wait(1);
        console.log(sRow);
        if (sRow === "row 2") oOwnController.abort();
    };
    importRows(["row 1", "row 2", "row 3"], saveRow, oOwnController.signal).catch(oError => console.log(oError.name));
}
importAndCancel();  // => row 1, row 2, AbortError

// Cooperative: An Operation w/out the Signal Goes On
async function writeLog() {
    await wait(10);
    console.log("log written");
}

function abortIgnored() {
    const oOwnController = new AbortController();
    writeLog();
    oOwnController.abort();
    console.log("aborted");
}
abortIgnored();  // => aborted, log written

// Group: The First Failure Cancels the Others
async function loadPart(sName, iDelay, oSignal) {
    try {
        await wait(iDelay, { signal: oSignal });
        if (sName === "prices") throw new Error("prices failed");
        return sName;
    } catch (oError) {
        console.log(`${sName}: ${oError.name}`);
        throw oError;
    }
}

async function loadPage() {
    const oOwnController = new AbortController();
    const { signal: oSignal } = oOwnController;
    try {
        return await Promise.all([loadPart("prices", 5, oSignal), loadPart("reviews", 500, oSignal)]);
    } finally {
        oOwnController.abort();
    }
}
loadPage().catch(() => {});  // => prices: Error, reviews: AbortError

// Latest Wins: A New Search Cancels the Previous One
let oSearchController = null;

async function search(sText) {
    oSearchController?.abort();
    oSearchController = new AbortController();
    const { signal: oSignal } = oSearchController;
    try {
        await wait(10, { signal: oSignal });
        console.log(`result for ${sText}`);
    } catch (oError) {
        if (oError !== oSignal.reason) throw oError;  // NOTE: a cancelled search is not a failure
        console.log(`${sText} cancelled`);
    }
}

function typeText() {
    ["J", "JS"].forEach(sText => search(sText));
}
typeText();  // => J cancelled, result for JS

// Events: Remove Several Listeners at Once
function countEvents() {
    const oTarget = new EventTarget();
    const oOwnController = new AbortController();
    let iCount = 0;
    ["open", "close"].forEach(sType => {
        oTarget.addEventListener(sType, () => iCount++, { signal: oOwnController.signal });
    });
    oTarget.dispatchEvent(new Event("open"));
    oOwnController.abort();
    oTarget.dispatchEvent(new Event("close"));
    return iCount;
}
countEvents();  // => 1

// Fetch: An Aborted Signal Rejects w/out a Request
fetch("https://jsonplaceholder.typicode.com/posts/1", { signal: AbortSignal.abort() })
    .catch(oError => oError.name);  // => AbortError
