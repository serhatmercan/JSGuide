import { spawnSync } from "node:child_process";
import { EventEmitter, errorMonitor, once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";

// Emit: The Listeners Run One After the Other, Before emit() Returns
function showOrder() {
    const oShop = new EventEmitter();
    const aSteps = [];
    oShop.on("order", (iID, sName) => aSteps.push(`first ${iID} ${sName}`));
    oShop.on("order", (iID) => aSteps.push(`second ${iID}`));
    aSteps.push("before");
    oShop.emit("order", 7, "Anna");
    aSteps.push("after");
    return aSteps.join(", ");
}
showOrder();  // => before, first 7 Anna, second 7, after

// Emit: false Means That Nobody Listens
new EventEmitter().emit("order", 7);  // => false

// Trap: An Event in the Constructor Comes Before Any Listener
class EarlyShop extends EventEmitter {
    constructor() {
        super();
        this.emit("open");
    }
}
class LaterShop extends EventEmitter {
    constructor() {
        super();
        queueMicrotask(() => this.emit("open"));
    }
}
async function countOpen(oShop) {
    let iCount = 0;
    oShop.on("open", () => {
        iCount += 1;
    });
    await wait(1);
    return iCount;
}
countOpen(new EarlyShop());  // => 0
countOpen(new LaterShop());  // => 1

// Trap: An Error in One Listener Stops the Others and Reaches the Caller of emit()
function showFailingListener() {
    const oShop = new EventEmitter();
    const aSteps = [];
    oShop.on("order", () => {
        throw new Error("printer is off");
    });
    oShop.on("order", () => aSteps.push("booked"));  // never runs
    try {
        oShop.emit("order");
    } catch (oError) {
        aSteps.push(`caller sees: ${oError.message}`);
    }
    return aSteps.join(", ");
}
showFailingListener();  // => caller sees: printer is off

// Error Event: Without a Listener, emit() Throws the Error
function emitError(oShop) {
    try {
        return oShop.emit("error", new Error("no connection"));
    } catch (oError) {
        return `thrown: ${oError.message}`;
    }
}
emitError(new EventEmitter());                         // => thrown: no connection
emitError(new EventEmitter().on("error", () => {}));  // => true

// Trap: Later There Is No Caller Left, So the Whole Process Ends
// NOTE: These functions run in a second Node.js process, because the first one ends with an error.
function runNode(work) {
    const aArguments = ["--input-type=commonjs", "--eval", `(${work})()`];
    const oResult = spawnSync(process.execPath, aArguments, { encoding: "utf8" });
    return { Code: oResult.status, Output: oResult.stdout.trim() };
}
runNode(() => {
    const oShop = new (require("node:events"))();
    try {
        setTimeout(() => oShop.emit("error", new Error("no connection")), 1);
    } catch {
        console.log("caught");  // never runs, the block was left long ago
    }
});  // => { Code: 1, Output: "" }

// Error Event: Look at It w/out Handling It
// NOTE: A listener for errorMonitor does not count as a listener for "error".
function showMonitor() {
    const oShop = new EventEmitter();
    const aSteps = [];
    oShop.on(errorMonitor, (oError) => aSteps.push(`log ${oError.message}`));
    aSteps.push(emitError(oShop));
    return aSteps.join(", ");
}
showMonitor();  // => log no connection, thrown: no connection

// Trap: Nobody Sees the Rejection of an async Listener
// NOTE: emit() ignores the returned promise, and the listener for "error" is not called either.
runNode(() => {
    const oShop = new (require("node:events"))();
    oShop.on("error", () => console.log("handled"));
    oShop.on("order", async () => {
        throw new Error("not saved");
    });
    oShop.emit("order");
});  // => { Code: 1, Output: "" }

// Async Listener: Handle the Error Inside, or Send It to "error" w/ captureRejections
async function showCapture() {
    const oShop = new EventEmitter({ captureRejections: true });
    const aSteps = [];
    oShop.on("error", (oError) => aSteps.push(`error event: ${oError.message}`));
    oShop.on("order", async () => {
        throw new Error("not saved");
    });
    oShop.emit("order");
    aSteps.push("emit is back");
    await wait(1);
    return aSteps.join(", ");
}
showCapture();  // => emit is back, error event: not saved

// Trap: The Listener for "error" Must Not Be async Itself
runNode(() => {
    const oShop = new (require("node:events"))({ captureRejections: true });
    oShop.on("error", async () => {
        throw new Error("log is full");
    });
    oShop.emit("error", new Error("not saved"));
});  // => { Code: 1, Output: "" }

// Once: The Listener Is Removed Before It Runs
function countOnce() {
    const oShop = new EventEmitter();
    let iCount = 0;
    oShop.once("open", () => {
        iCount += 1;
        oShop.emit("open");  // no endless loop
    });
    oShop.emit("open");
    return iCount;
}
countOnce();  // => 1

// Once as a Promise: All Arguments in an Array, "error" Rejects
function waitForOrder(work) {
    const oShop = new EventEmitter();
    const oWaiting = once(oShop, "order");
    work(oShop);
    return oWaiting;
}
waitForOrder((oShop) => oShop.emit("order", 7, "Anna"));                     // => [7, "Anna"]
waitForOrder((oShop) => oShop.emit("error", new Error("no connection")))
    .catch((oError) => oError.message);                                      // => no connection

// Once w/ a Time Limit: The Listener Is Removed, Too
// NOTE: The timer of AbortSignal.timeout() does not keep the process alive. In a server, an open connection does;
// here it is an interval. Without it, the process could end before the time limit is reached.
async function waitWithLimit() {
    const oShop = new EventEmitter();
    const oConnection = setInterval(() => {}, 1000);
    const sResult = await once(oShop, "order", { signal: AbortSignal.timeout(10) }).catch((oError) => oError.name);
    clearInterval(oConnection);
    return `${sResult}, ${oShop.listenerCount("order")} listeners`;
}
waitWithLimit();  // => AbortError, 0 listeners

// Trap: Two await in a Row Miss an Event That Comes in the Same Turn
function start(oShop) {
    oShop.emit("open");
    oShop.emit("order", 7);
}
async function waitInTurn(oShop) {
    await once(oShop, "open");
    return Promise.race([once(oShop, "order"), wait(20, "missed")]);  // listens too late
}
async function waitTogether(oShop) {
    const [, [iOrder]] = await Promise.all([once(oShop, "open"), once(oShop, "order")]);
    return `order ${iOrder}`;
}
function tryToWait(work) {
    const oShop = new EventEmitter();
    const oResult = work(oShop);
    start(oShop);
    return oResult;
}
tryToWait(waitInTurn);    // => missed
tryToWait(waitTogether);  // => order 7

// Remove: off() Needs the Same Function and Removes It Once
function countAfterRemoval() {
    const oShop = new EventEmitter();
    const print = () => {};
    oShop.on("order", print).on("order", print);  // added twice, no check
    oShop.off("order", () => {});                 // another function, removes nothing
    oShop.off("order", print);
    return oShop.listenerCount("order");
}
countAfterRemoval();  // => 1

// Remove: A Running emit() Still Calls Every Listener It Started With
function removeWhileRunning() {
    const oShop = new EventEmitter();
    const aCalls = [];
    const second = () => aCalls.push("second");
    oShop.on("order", () => {
        aCalls.push("first");
        oShop.off("order", second);
    });
    oShop.on("order", second);
    oShop.emit("order");
    oShop.emit("order");
    return aCalls.join(" ");
}
removeWhileRunning();  // => first second first

// Leak: The Warning Comes with the 11th Listener of One Event
// NOTE: It appears once per event and emitter, and it is only a hint. The listeners are added all the same.
async function openViews(iViews, iLimit) {
    const oShop = new EventEmitter();
    if (iLimit) {
        oShop.setMaxListeners(iLimit);  // only if so many listeners are intended
    }
    let sWarning = "no warning";
    const keepWarning = (oWarning) => {
        if (oWarning.emitter === oShop) {
            sWarning = `${oWarning.name}: ${oWarning.count} for ${oWarning.type}`;
        }
    };
    process.on("warning", keepWarning);
    for (let i = 0; i < iViews; i += 1) {
        oShop.on("price", () => {});  // each view adds a listener, none removes it
    }
    await wait(5);
    process.off("warning", keepWarning);
    return sWarning;
}
openViews(10);      // => no warning
openViews(11);      // => MaxListenersExceededWarning: 11 for price
openViews(20, 25);  // => no warning

// EventTarget: The Same Function Counts Once, "error" Is an Event Like Any Other
// NOTE: In a page an event also travels through the parents: ./EventModel.js in 05-Browser-Platform.
function showTarget() {
    const oTarget = new EventTarget();
    let iCount = 0;
    const count = () => {
        iCount += 1;
    };
    oTarget.addEventListener("order", count);
    oTarget.addEventListener("order", count);
    oTarget.dispatchEvent(new Event("order"));
    return `${iCount} call, error without a listener: ${oTarget.dispatchEvent(new Event("error"))}`;
}
showTarget();  // => 1 call, error without a listener: true

// EventTarget: An Error in One Listener Does Not Stop the Others, but It Is Uncaught
runNode(() => {
    const oTarget = new EventTarget();
    oTarget.addEventListener("order", () => {
        throw new Error("printer is off");
    });
    oTarget.addEventListener("order", () => console.log("booked"));
    oTarget.dispatchEvent(new Event("order"));
});  // => { Code: 1, Output: "booked" }
