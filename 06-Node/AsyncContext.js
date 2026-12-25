// VERSION-DEPENDENT: AsyncLocalStorage.enterWith(), experimental (stability 1) in Node.js 24 and 26; Promise.try, ES2025, Baseline newly available (2025-01-07)

import { AsyncLocalStorage, AsyncResource } from "node:async_hooks";
import { EventEmitter, once } from "node:events";
import http from "node:http";
import { setTimeout as wait } from "node:timers/promises";

// Context: A Value That Follows the Work, w/out Passing It On
const oRequestContext = new AsyncLocalStorage();

function createLine(sText) {
    return `[${oRequestContext.getStore()?.ID ?? "no request"}] ${sText}`;
}
async function loadOrder() {
    await wait(5);
    return createLine("order loaded");  // loadOrder() knows nothing about the ID
}
oRequestContext.run({ ID: "A1" }, loadOrder);  // => [A1] order loaded
loadOrder();                                   // => [no request] order loaded

// Parallel Work: Each Run Keeps Its Own Value
Promise.all(["A1", "B2", "C3"].map((sID) => oRequestContext.run({ ID: sID }, loadOrder)));
// => ["[A1] order loaded", "[B2] order loaded", "[C3] order loaded"]

// Trap: A Global Variable Belongs to All Requests at Once
let sCurrentID;

async function loadWithGlobal(sID) {
    sCurrentID = sID;
    await wait(5);
    return sCurrentID;
}
Promise.all(["A1", "B2", "C3"].map(loadWithGlobal));  // => ["C3", "C3", "C3"]

// Server: One run() per Request, at the Entrance
async function askServer() {
    let iNumber = 0;
    const oServer = http.createServer((request, response) => {
        iNumber += 1;
        oRequestContext.run({ ID: `request ${iNumber}` }, async () => {
            response.end(await loadOrder());
        });
    });
    oServer.listen(0, "127.0.0.1");
    await once(oServer, "listening");
    const sURL = `http://127.0.0.1:${oServer.address().port}`;
    const aAnswers = [];
    for (let i = 0; i < 2; i += 1) {
        aAnswers.push(await (await fetch(sURL)).text());
    }
    oServer.close();
    oServer.closeAllConnections();
    return aAnswers;
}
askServer();  // => ["[request 1] order loaded", "[request 2] order loaded"]

// Store: Nested Runs Replace the Value, They Do Not Merge It
oRequestContext.run({ ID: "A1", User: "Anna" }, () =>
    oRequestContext.run({ ...oRequestContext.getStore(), Step: "save" }, () => oRequestContext.getStore()));
// => { ID: "A1", User: "Anna", Step: "save" }

// Trap: A Listener Runs in the Context of emit(), Not in the One of on()
const oShop = new EventEmitter();

function listenInContext(sID, wrap) {
    return oRequestContext.run({ ID: sID }, () => new Promise((resolve) => {
        oShop.once("order", wrap(() => resolve(createLine("order received"))));
    }));
}
const oLost = listenInContext("A1", (listener) => listener);
const oKept = listenInContext("A1", (listener) => AsyncLocalStorage.bind(listener));

oRequestContext.run({ ID: "B2" }, () => oShop.emit("order"));  // => true
oLost;                                                         // => [B2] order received
oKept;                                                         // => [A1] order received

// Trap: A Queue Runs the Work in the Context of the First Caller
class SimpleQueue {
    #aJobs = [];
    #bRunning = false;

    add(work) {
        return new Promise((resolve, reject) => {
            this.#aJobs.push({ work: work, resolve: resolve, reject: reject });
            this.#runAll();
        });
    }

    async #runAll() {
        if (this.#bRunning) {
            return;
        }
        this.#bRunning = true;
        while (this.#aJobs.length > 0) {
            const { work, resolve, reject } = this.#aJobs.shift();
            await Promise.try(work).then(resolve, reject);
        }
        this.#bRunning = false;
    }
}

// Queue: snapshot() Keeps the Context of Each Caller
class ContextQueue extends SimpleQueue {
    add(work) {
        const runInContext = AsyncLocalStorage.snapshot();
        return super.add(() => runInContext(work));
    }
}
const askQueue = (oQueue) =>
    Promise.all(["A1", "B2"].map((sID) => oRequestContext.run({ ID: sID }, () => oQueue.add(loadOrder))));

askQueue(new SimpleQueue());   // => ["[A1] order loaded", "[A1] order loaded"]
askQueue(new ContextQueue());  // => ["[A1] order loaded", "[B2] order loaded"]

// Pool: AsyncResource Does the Same for a Class That Calls Back Later
class Task extends AsyncResource {
    constructor(callback) {
        super("Task");
        this.callback = callback;
    }

    finish(xResult) {
        this.runInAsyncScope(this.callback, null, xResult);
        this.emitDestroy();  // only once
    }
}
const aLines = [];
const oTask = oRequestContext.run({ ID: "A1" }, () => new Task((sText) => aLines.push(createLine(sText))));

oRequestContext.run({ ID: "B2" }, () => oTask.finish("task done"));
aLines;  // => ["[A1] task done"]

// Trap: enterWith() Has No End
// NOTE: The value stays for the rest of the synchronous code, here for the caller, too. run() ends with its function.
//       The AsyncResource only keeps the value away from the examples below.
const oUser = new AsyncLocalStorage();

function checkUser() {
    oUser.enterWith("Anna");
}
function handleTwo() {
    checkUser();
    return oUser.getStore();  // the next caller is Anna, too
}
new AsyncResource("example").runInAsyncScope(handleTwo);  // => Anna
oUser.run("Anna", () => {});
oUser.getStore();                                         // => undefined

// Mutable Store: All Steps of a Request See the Same Object
async function countQuery() {
    await wait(1);
    oRequestContext.getStore().Queries += 1;
}
oRequestContext.run({ ID: "A1", Queries: 0 }, async () => {
    await Promise.all([countQuery(), countQuery(), countQuery()]);
    return oRequestContext.getStore().Queries;
});  // => 3
