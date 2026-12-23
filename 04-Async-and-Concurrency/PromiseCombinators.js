// VERSION-DEPENDENT: Promise.try, ES2025, Baseline newly available (2025-01-07)

// Helper: Settle After a Delay
const resolveAfter = (iDelay, xValue) => new Promise(resolve => setTimeout(resolve, iDelay, xValue));
const rejectAfter = (iDelay, sMessage) => new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error(sMessage)), iDelay);
});

// All: Results Keep the Order of the Input
Promise.all([resolveAfter(20, "slow"), resolveAfter(5, "fast"), "no promise"]);  // => ["slow", "fast", "no promise"]

// All: Reject w/ the First Rejection
Promise.all([resolveAfter(1, "A"), rejectAfter(10, "B failed"), rejectAfter(5, "C failed")])
    .catch(oError => oError.message);  // => C failed

// All: The Other Operations Go On After a Rejection
async function saveOrder(sName, iDelay) {
    await resolveAfter(iDelay);
    console.log(`${sName} saved`);
}

function saveAll() {
    Promise.all([rejectAfter(5, "stock failed"), saveOrder("order", 20)])
        .catch(oError => console.log(oError.message));
}
saveAll();  // => stock failed, order saved

// All: Concurrent, the Operations Start Together
async function load(sName) {
    console.log(`start ${sName}`);
    await resolveAfter(5);
    console.log(`end ${sName}`);
}

async function loadConcurrently() {
    await Promise.all([load("A"), load("B")]);
}
loadConcurrently();  // => start A, start B, end A, end B

// Loop: Sequential, Each Operation Waits for the One Before
async function loadSequentially() {
    for (const sName of ["A", "B"]) {
        await load(sName);
    }
}
loadSequentially();  // => start A, end A, start B, end B

// All Settled: One Result Object per Input
Promise.allSettled([resolveAfter(1, "A"), rejectAfter(1, "B failed")])
    .then(aResults => aResults.map(oResult => oResult.status));  // => ["fulfilled", "rejected"]

// All Settled: Split Values and Errors
async function loadPartly() {
    const aResults = await Promise.allSettled([resolveAfter(1, "A"), rejectAfter(1, "B failed"), resolveAfter(1, "C")]);
    return {
        Values: aResults.filter(oResult => oResult.status === "fulfilled").map(oResult => oResult.value),
        Errors: aResults.filter(oResult => oResult.status === "rejected").map(oResult => oResult.reason.message)
    };
}
loadPartly();  // => { Values: ["A", "C"], Errors: ["B failed"] }

// Any: First Fulfilled, Rejections Are Skipped
Promise.any([rejectAfter(1, "mirror 1 failed"), resolveAfter(10, "mirror 2")]);  // => mirror 2

// Any: All Rejected
Promise.any([rejectAfter(5, "mirror 1 failed"), rejectAfter(1, "mirror 2 failed")])
    .catch(oError => [oError.name, ...oError.errors.map(oItem => oItem.message)]);  // => ["AggregateError", "mirror 1 failed", "mirror 2 failed"]

// Race: First Settled, a Rejection Wins Too
Promise.race([rejectAfter(1, "mirror 1 failed"), resolveAfter(10, "mirror 2")])
    .catch(oError => oError.message);  // => mirror 1 failed

// Race: Limit the Waiting Time
// NOTE: This limits only the waiting; the operation goes on. ./Cancellation.js stops it.
async function withTimeLimit(oPromise, iLimit) {
    const { promise: oLimit, reject } = Promise.withResolvers();
    const iTimerID = setTimeout(() => reject(new Error(`no result after ${iLimit} ms`)), iLimit);
    try {
        return await Promise.race([oPromise, oLimit]);
    } finally {
        clearTimeout(iTimerID);
    }
}
withTimeLimit(resolveAfter(1, "in time"), 50);                                   // => in time
withTimeLimit(resolveAfter(50, "too late"), 5).catch(oError => oError.message);  // => no result after 5 ms

// Empty Input
Promise.all([]);                               // => []
Promise.allSettled([]);                        // => []
Promise.any([]).catch(oError => oError.name);  // => AggregateError
Promise.race([Promise.race([]), "fallback"]);  // => fallback (an empty race never settles)

// Functions Are Values, Not Operations
const loadPrice = async () => 10;
Promise.all([loadPrice]).then(([xPrice]) => typeof xPrice);    // => function
Promise.all([loadPrice()]).then(([xPrice]) => typeof xPrice);  // => number

// Try: Turn a Synchronous Error into a Rejection
function parseConfig(sText) {
    return JSON.parse(sText);
}
Promise.try(parseConfig, "{ \"Port\": 80 }");                       // => { Port: 80 }
Promise.try(parseConfig, "{ broken").catch(oError => oError.name);  // => SyntaxError

// Try: The Function Runs at Once, w/ Then It Runs Later
function showTryOrder() {
    Promise.resolve().then(() => console.log("then"));
    Promise.try(() => console.log("try"));
    console.log("script");
}
showTryOrder();  // => try, script, then

// With Resolvers: Settle a Promise from Outside
function createGate() {
    const { promise: oOpened, resolve: open } = Promise.withResolvers();
    return { oOpened, open };
}
const oGate = createGate();
setTimeout(() => oGate.open("opened"), 1);
oGate.oOpened;  // => opened
