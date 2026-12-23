// NOTE: The examples start together, so a run of the whole file mixes their lines.
//       Each comment lists only the lines of its own example, in order.

// Order: Script, Microtasks, Task
function showOrder() {
    setTimeout(() => console.log("task"), 0);
    Promise.resolve().then(() => console.log("promise"));
    queueMicrotask(() => console.log("microtask"));
    console.log("script");
}
showOrder();  // => script, promise, microtask, task

// Order: A Microtask Queued by a Microtask Still Runs Before the Next Task
function showNestedMicrotasks() {
    setTimeout(() => console.log("task"), 0);
    queueMicrotask(() => {
        console.log("outer");
        queueMicrotask(() => console.log("inner"));
    });
}
showNestedMicrotasks();  // => outer, inner, task

// Order: Microtasks Run Between Two Tasks
function showMicrotasksBetweenTasks() {
    ["A", "B"].forEach(sName => {
        setTimeout(() => {
            queueMicrotask(() => console.log(`microtask ${sName}`));
            console.log(`task ${sName}`);
        }, 0);
    });
}
showMicrotasksBetweenTasks();  // => task A, microtask A, task B, microtask B

// Await: The Function Runs Synchronously up to the First Await
async function loadSettings() {
    console.log("load");
    await null;
    console.log("loaded");
}

function showAwaitOrder() {
    loadSettings();
    console.log("caller goes on");
}
showAwaitOrder();  // => load, caller goes on, loaded

// Await: Return a Promise w/ and w/out Await
// NOTE: An async function that returns a promise needs extra microtasks to adopt it.
//       Never build an order on that count; wait for the promise you depend on.
const returnValue = async () => "value";
const returnPromise = async () => Promise.resolve("promise");
const returnAwaited = async () => await Promise.resolve("awaited");

function showReturnOrder() {
    returnPromise().then(sText => console.log(sText));
    returnAwaited().then(sText => console.log(sText));
    returnValue().then(sText => console.log(sText));
}
showReturnOrder();  // => value, awaited, promise

// Timer: The Delay Is a Minimum, a Busy Thread Makes It Later
function measureTimer(iDelay, iBusy) {
    const iStart = performance.now();
    const oTimer = new Promise(resolve => {
        setTimeout(() => resolve(performance.now() - iStart), iDelay);
    });
    while (performance.now() - iStart < iBusy) { /* blocks the thread */ }
    return oTimer;
}
measureTimer(0, 40).then(fElapsed => fElapsed >= 40);  // => true (asked for 0 ms)

// Callback: Always Asynchronous, w/ and w/out a Cached Value
const oCache = new Map([["TR", "Ankara"]]);

function getCapital(sCountry, onResult) {
    if (oCache.has(sCountry)) {
        queueMicrotask(() => onResult(oCache.get(sCountry)));  // NOTE: not onResult(...) directly
        return;
    }
    setTimeout(() => onResult("unknown"), 0);
}

function showCallbackOrder() {
    getCapital("TR", sCapital => console.log(sCapital));
    console.log("requested");
}
showCallbackOrder();  // => requested, Ankara

// Batch: Collect All Calls of One Turn
const aPendingIDs = [];

function requestProduct(iID) {
    aPendingIDs.push(iID);
    if (aPendingIDs.length === 1) {
        queueMicrotask(() => console.log(`one request for ${aPendingIDs.splice(0).join("+")}`));
    }
}

function renderList() {
    [1, 2, 3].forEach(iID => requestProduct(iID));
    console.log("rendered");
}
renderList();  // => rendered, one request for 1+2+3

// Long Work: Yield w/ a Task, So That Waiting Tasks Get a Turn
const yieldToLoop = () => new Promise(resolve => setTimeout(resolve, 0));

async function processChunks(aChunks) {
    for (const sChunk of aChunks) {
        console.log(sChunk);
        await yieldToLoop();
    }
}

function showYieldWithTask() {
    setTimeout(() => console.log("click"), 0);
    processChunks(["chunk 1", "chunk 2"]);
}
showYieldWithTask();  // => chunk 1, click, chunk 2

// Long Work: Yield w/ a Microtask Does Not Help
async function processWithoutYield(aChunks) {
    for (const sChunk of aChunks) {
        console.log(sChunk);
        await null;
    }
}

function showYieldWithMicrotask() {
    setTimeout(() => console.log("click"), 0);
    processWithoutYield(["chunk 1", "chunk 2"]);
}
showYieldWithMicrotask();  // => chunk 1, chunk 2, click
