// VERSION-DEPENDENT: SharedWorker, Baseline newly available (2026-05-05)

// Helper: A Worker from a Function, So That the Example Stays in One File
// NOTE: The function is sent as text, so it cannot see the variables around it. In a project the worker has its own
// file: new Worker(new URL("./worker.js", import.meta.url), { type: "module" }).
// NOTE: A Blob URL keeps its text in memory until revokeObjectURL(). The worker has taken it when the constructor
// returns.
function createWorker(runInWorker, oOptions) {
    const sURL = URL.createObjectURL(new Blob([`(${runInWorker})()`], { type: "text/javascript" }));
    try {
        return new Worker(sURL, oOptions);
    } finally {
        URL.revokeObjectURL(sURL);
    }
}
const wait = (iMilliseconds) => new Promise((resolve) => setTimeout(resolve, iMilliseconds));

// Helper: The Next Message or Error of a Worker
function getNext(oWorker) {
    return new Promise((resolve) => {
        oWorker.addEventListener("message", (oEvent) => resolve(oEvent.data), { once: true });
        oWorker.addEventListener("error", (oEvent) => {
            oEvent.preventDefault();  // otherwise it goes on to the window
            resolve(`error: ${oEvent.message}`);
        }, { once: true });
    });
}

// Messages: Send Data, Get an Answer
async function addInWorker(aNumbers) {
    const oWorker = createWorker(() => {
        self.addEventListener("message", (oEvent) => {
            self.postMessage(oEvent.data.reduce((iSum, iNumber) => iSum + iNumber, 0));
        });
    });
    oWorker.postMessage(aNumbers);
    const iSum = await getNext(oWorker);
    oWorker.terminate();
    return iSum;
}
addInWorker([1, 2, 3]);  // => 6

// Requests: One Answer per Request, Found by Its ID
// NOTE: Answers can come in another order. The page waits forever if nobody rejects the open calls after an error or at
// the end, so this class does both. A call after the end is rejected at once: a terminated worker takes the message
// without an error and never answers.
class WorkerClient {
    #oWorker;
    #oOpen = new Map();
    #iLastID = 0;
    #sClosedReason = null;

    get isClosed() {
        return this.#sClosedReason !== null;
    }
    get openCalls() {
        return this.#oOpen.size;
    }
    constructor(oWorker) {
        this.#oWorker = oWorker;
        oWorker.addEventListener("message", ({ data: oAnswer }) => {
            const oCall = this.#oOpen.get(oAnswer.ID);
            this.#oOpen.delete(oAnswer.ID);
            if (oAnswer.Error) oCall?.reject(new Error(oAnswer.Error));
            else oCall?.resolve(oAnswer.Result);
        });
        oWorker.addEventListener("error", (oEvent) => {
            oEvent.preventDefault();
            this.close("worker failed");
        });
    }
    async call(sTask, xData, aTransfer = []) {
        if (this.isClosed) throw new Error(this.#sClosedReason);
        const oCall = Promise.withResolvers();
        this.#iLastID += 1;
        // NOTE: First send, then remember. If postMessage() throws, no open call stays behind.
        this.#oWorker.postMessage({ ID: this.#iLastID, Task: sTask, Data: xData }, aTransfer);
        this.#oOpen.set(this.#iLastID, oCall);
        return oCall.promise;
    }
    close(sReason = "worker closed") {
        this.#sClosedReason ??= sReason;
        this.#oWorker.terminate();
        this.#oOpen.forEach((oCall) => oCall.reject(new Error(sReason)));
        this.#oOpen.clear();
    }
}
function runTasks() {
    const oTasks = {
        double: (iNumber) => iNumber * 2,
        wait: (iMilliseconds) => new Promise((resolve) => setTimeout(resolve, iMilliseconds, iMilliseconds)),
        parse: (sText) => JSON.parse(sText).Text,
        crash: () => new Promise(() => setTimeout(() => { throw new Error("no memory"); }))  // outside of the try below
    };
    self.addEventListener("message", async ({ data: { ID: iID, Task: sTask, Data: xData } }) => {
        try {
            self.postMessage({ ID: iID, Result: await oTasks[sTask](xData) });
        } catch (oError) {
            self.postMessage({ ID: iID, Error: oError.name });
        }
    });
}
async function showCalls() {
    const oClient = new WorkerClient(createWorker(runTasks));
    const aOrder = [];
    const note = (xResult) => aOrder.push(xResult);
    await Promise.all([
        oClient.call("wait", 200).then(note),
        oClient.call("double", 21).then(note),
        oClient.call("parse", "no JSON").catch((oError) => note(oError.message))
    ]);
    const oLate = oClient.call("wait", 5000);
    oClient.close();
    await oLate.catch((oError) => note(oError.message));
    return aOrder;
}
showCalls();  // => [42, "SyntaxError", 200, "worker closed"]

// Requests: What Cannot Be Sent, and a Call after the End
async function showRejectedCalls() {
    const oClient = new WorkerClient(createWorker(runTasks));
    const sNotSent = await oClient.call("double", () => 21).catch((oError) => oError.name);  // a function has no copy
    const iOpen = oClient.openCalls;
    oClient.close();
    const sTooLate = await oClient.call("double", 21).catch((oError) => oError.message);
    return [sNotSent, iOpen, sTooLate];
}
showRejectedCalls();  // => ["DataCloneError", 0, "worker closed"]

// Data: A Copy Stays, a Transfer Leaves an Empty Buffer Behind
// NOTE: What a copy keeps: ./Cloning.js in 02-Data-and-Collections. Memory for both sides: ./SharedMemory.md in
// 04-Async-and-Concurrency.
async function sendBuffer(bTransfer) {
    const oWorker = createWorker(() => {
        self.addEventListener("message", (oEvent) => self.postMessage(oEvent.data.byteLength));
    });
    const oBuffer = new ArrayBuffer(8);
    oWorker.postMessage(oBuffer, bTransfer ? [oBuffer] : []);
    const iArrived = await getNext(oWorker);
    oWorker.terminate();
    return `arrived: ${iArrived}, left: ${oBuffer.byteLength}`;
}
sendBuffer(false);  // => arrived: 8, left: 8
sendBuffer(true);   // => arrived: 8, left: 0

// Module Worker: import Instead of importScripts(), Always Strict
function tellKind() {
    try {
        importScripts("data:text/javascript,");
        self.postMessage("importScripts() works");
    } catch (oError) {
        self.postMessage(oError.name);
    }
}
getNext(createWorker(tellKind));                      // => importScripts() works
getNext(createWorker(tellKind, { type: "module" }));  // => TypeError

// Missing: A Worker Has No Page
function listMissing() {
    const aNames = ["document", "window", "localStorage", "alert", "DOMParser", "fetch", "indexedDB", "crypto"];
    self.postMessage(aNames.filter((sName) => !(sName in self)));
}
getNext(createWorker(listMissing));  // => ["document", "window", "localStorage", "alert", "DOMParser"]

// Errors: An Exception Arrives as an error Event, and the Worker Goes On
function failFirst() {
    self.addEventListener("message", (oEvent) => {
        if (oEvent.data === "print") throw new Error("no paper");
        self.postMessage("still here");
    });
}
async function showError() {
    const oWorker = createWorker(failFirst);
    oWorker.postMessage("print");
    const sError = await getNext(oWorker);
    oWorker.postMessage("hello");
    const sNext = await getNext(oWorker);
    oWorker.terminate();
    return `${sError}, ${sNext}`;
}
showError();
// => Chrome and Edge 159: error: Uncaught Error: no paper, still here; Firefox 162: error: Error: no paper, still here

// Trap: An Unhandled Rejection Stays Inside the Worker
// NOTE: The page hears nothing. Turn it into an exception, and it arrives as an error event.
function rejectQuietly() {
    self.addEventListener("message", async () => { throw new Error("no ink"); });
}
function rejectLoudly() {
    self.addEventListener("unhandledrejection", (oEvent) => {
        oEvent.preventDefault();
        throw oEvent.reason;
    });
    self.addEventListener("message", async () => { throw new Error("no ink"); });
}
async function showRejection(runInWorker) {
    const oWorker = createWorker(runInWorker);
    oWorker.postMessage("print");
    const sAnswer = await Promise.race([getNext(oWorker), wait(3000)]);
    oWorker.terminate();
    return sAnswer?.replace("Uncaught ", "") ?? "nothing";
}
showRejection(rejectQuietly);  // => nothing
showRejection(rejectLoudly);   // => error: Error: no ink

// Trap: A Missing File Gives an error Event w/out a Message
// NOTE: So write the address of the worker into your own message.
getNext(new Worker("/api/missing.js"));  // => error: undefined

// End: close() Finishes the Current Run, terminate() Cuts at Any Point
function closeItself() {
    self.postMessage("before");
    self.close();
    Promise.resolve().then(() => self.postMessage("microtask"));
    setTimeout(() => self.postMessage("timer"));
    self.postMessage("after");
}
function workLong() {
    self.postMessage("start");
    const fEnd = performance.now() + 300;
    while (performance.now() < fEnd);
    self.postMessage("end");
}
async function listMessages(runInWorker, bTerminate) {
    const oWorker = createWorker(runInWorker);
    const aMessages = [];
    oWorker.addEventListener("message", (oEvent) => aMessages.push(oEvent.data));
    await getNext(oWorker);
    if (bTerminate) oWorker.terminate();
    await wait(1000);
    return aMessages;
}
listMessages(closeItself, false);  // => ["before", "after", "microtask"]
listMessages(workLong, false);     // => ["start", "end"]
listMessages(workLong, true);      // => ["start"]

// Trap: A Worker per Click, and None of Them Ends
// NOTE: Each one has its own thread and memory. Do not count on the browser to end them. Keep one and use it again, or
// a few in a pool: ./WorkerThreads.md in 06-Node. After a close or a failure the next caller gets a new one.
const getClient = (() => {
    let oClient;
    return () => {
        if (!oClient || oClient.isClosed) oClient = new WorkerClient(createWorker(runTasks));
        return oClient;
    };
})();
getClient() === getClient();  // => true

async function useAgain() {
    const oFirst = getClient();
    const sFailed = await oFirst.call("crash").catch((oError) => oError.message);
    const sTooLate = await oFirst.call("double", 4).catch((oError) => oError.message);
    const oSecond = getClient();
    const iResult = await oSecond.call("double", 4);
    oSecond.close();
    const oThird = getClient();
    oThird.close();
    return [sFailed, sTooLate, oSecond === oFirst, iResult, oThird === oSecond];
}
useAgain();  // => ["worker failed", "worker failed", false, 8, false]

// Shared Worker: One for All Tabs of the Same Origin
// NOTE: Each connection has its own port. The address and the name decide which worker it is, so this Blob URL has to
// stay until both sides have asked. A port w/ addEventListener() needs start().
function countConnections() {
    let iConnections = 0;
    self.addEventListener("connect", ({ ports: [oPort] }) => {
        iConnections += 1;
        oPort.addEventListener("message", () => oPort.postMessage(iConnections));
        oPort.addEventListener("messageerror", () => oPort.postMessage("not readable"));
        oPort.start();
    });
}
const sSharedURL = URL.createObjectURL(new Blob([`(${countConnections})()`], { type: "text/javascript" }));

function askShared(oWindow, xMessage) {
    const { port: oPort } = new oWindow.SharedWorker(sSharedURL, "counter");
    return new Promise((resolve) => {
        oPort.addEventListener("message", (oEvent) => {
            oPort.close();
            resolve(oEvent.data);
        }, { once: true });
        oPort.start();
        oPort.postMessage(xMessage);
    });
}

// messageerror: The Message Arrived, but It Cannot Be Read There
// NOTE: Rare. Compiled WebAssembly may go to an own worker, but not to a shared one.
async function showShared() {
    const oFrame = document.createElement("iframe");  // plays the second tab
    document.body.append(oFrame);
    const oModule = new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]));
    const aAnswers = [
        await askShared(window, "hello"),
        await askShared(oFrame.contentWindow, "hello"),
        await askShared(window, oModule)
    ];
    URL.revokeObjectURL(sSharedURL);
    oFrame.remove();
    return aAnswers;
}
showShared();  // => [1, 2, "not readable"]
