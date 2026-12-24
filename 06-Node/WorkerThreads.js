import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";

// Helper: Start a Worker with a Function as Its Program
// NOTE: The function is sent as text, so it cannot see any variable from here. In a project, the program is its own
//       file: new Worker(new URL("./worker.js", import.meta.url)).
function startWorker(work, oOptions = {}) {
    return new Worker(`(${work})()`, { eval: true, ...oOptions });
}

// Helper: One Task, One Worker: Result, Error or Exit
// NOTE: The last listener matters. A worker that ends without an answer sends no error, and await would never return.
function runOnce(work, xData, oOptions = {}) {
    return new Promise((resolve, reject) => {
        const oWorker = startWorker(work, { workerData: xData, ...oOptions });
        oWorker.once("message", resolve);
        oWorker.once("error", reject);
        oWorker.once("exit", (iCode) => reject(new Error(`worker ended without an answer, code ${iCode}`)));
    });
}

// Calculate: The Main Thread Stays Free
function countPrimes() {
    const { parentPort, workerData } = require("node:worker_threads");
    let iCount = 0;
    for (let i = 2; i < workerData; i += 1) {
        let bPrime = true;
        for (let k = 2; k * k <= i && bPrime; k += 1) {
            bPrime = i % k !== 0;
        }
        iCount += bPrime ? 1 : 0;
    }
    parentPort.postMessage(iCount);
}
async function countTicks() {
    let iTicks = 0;
    const iTimer = setInterval(() => {
        iTicks += 1;
    }, 5);
    const iPrimes = await runOnce(countPrimes, 2_000_000);
    clearInterval(iTimer);
    return `${iPrimes} primes, timer ran meanwhile: ${iTicks > 3}`;
}
countTicks();  // => 148933 primes, timer ran meanwhile: true

// Errors: The Type of a Built-In Error Arrives, an Own Class Becomes Error
// NOTE: name, message and own fields are copied. So check name or a code, not instanceof.
const describeError = (oError) => `${oError.constructor.name}, ${oError.name}, ${oError.message}, ${oError.Code}`;

runOnce(() => {
    throw new RangeError("too large");
}).catch(describeError);  // => RangeError, RangeError, too large, undefined

runOnce(() => {
    class OrderError extends Error {
        name = "OrderError";
        Code = 7;
    }
    throw new OrderError("no stock");
}).catch(describeError);  // => Error, OrderError, no stock, 7

// Exit: process.exit() Ends Only the Thread
runOnce(() => process.exit(3)).catch((oError) => oError.message);  // => worker ended without an answer, code 3
runOnce(() => {}).catch((oError) => oError.message);               // => worker ended without an answer, code 0

// Copy: Data Is Cloned, Functions and Classes Are Not
function describeData() {
    const { parentPort, workerData } = require("node:worker_threads");
    parentPort.postMessage(`${workerData.constructor.name}, ${typeof workerData.getTotal}`);
}
class Order {
    Price = 5;

    getTotal() {
        return this.Price;
    }
}
runOnce(describeData, new Order());                              // => Object, undefined
runOnce(describeData, Buffer.from("abc"));                       // => Uint8Array, undefined
runOnce(describeData, () => 1).catch((oError) => oError.name);  // => DataCloneError

// Transfer: Move the Memory instead of Copying It
// NOTE: Afterwards the sender has an empty buffer. SharedMemory.md shows memory that both sides see.
function sumBytes() {
    const { parentPort } = require("node:worker_threads");
    parentPort.once("message", (aBytes) => parentPort.postMessage(aBytes.reduce((iSum, iByte) => iSum + iByte, 0)));
}
async function sendBytes(bTransfer) {
    const oWorker = startWorker(sumBytes);
    const aBytes = new Uint8Array(1000).fill(2);
    oWorker.postMessage(aBytes, bTransfer ? [aBytes.buffer] : []);
    const [iSum] = await once(oWorker, "message");
    return `sum ${iSum}, left here: ${aBytes.length}`;
}
sendBytes(false);  // => sum 2000, left here: 1000
sendBytes(true);   // => sum 2000, left here: 0

// Trap: A Small Buffer Is Part of a Shared Pool and Cannot Be Transferred
// NOTE: A copy sends the whole pool with it. new Uint8Array(oBuffer) makes a buffer of its own.
const oPooled = Buffer.from("abc");

oPooled.buffer.byteLength > 1000;                    // => true
new Uint8Array(oPooled).buffer.byteLength;           // => 3
runOnce(() => {
    const { parentPort, workerData } = require("node:worker_threads");
    parentPort.postMessage(workerData.buffer.byteLength > 1000);
}, oPooled);  // => true

// Pool: A Fixed Number of Workers and a Queue
// NOTE: A worker that dies is replaced, and only its own task fails.
class WorkerPool {
    #aIdle = [];
    #aQueue = [];
    #oAll = new Set();
    #work;
    #bClosed = false;

    constructor(work, iSize) {
        this.#work = work;
        for (let i = 0; i < iSize; i += 1) {
            this.#addWorker();
        }
    }

    run(xData) {
        if (this.#bClosed) {
            return Promise.reject(new Error("pool is closed"));
        }
        return new Promise((resolve, reject) => {
            this.#aQueue.push({ data: xData, resolve: resolve, reject: reject });
            this.#startNext();
        });
    }

    async close() {
        this.#bClosed = true;
        this.#aQueue.splice(0).forEach((oTask) => oTask.reject(new Error("pool is closed")));
        await Promise.all([...this.#oAll].map((oEntry) => oEntry.worker.terminate()));
    }

    #addWorker() {
        const oEntry = { worker: startWorker(this.#work), task: null };
        this.#oAll.add(oEntry);
        this.#aIdle.push(oEntry);
        oEntry.worker.on("message", (xResult) => {
            oEntry.task.resolve(xResult);
            oEntry.task = null;
            this.#aIdle.push(oEntry);
            this.#startNext();
        });
        oEntry.worker.on("error", (oError) => oEntry.task?.reject(oError));
        oEntry.worker.on("exit", (iCode) => {
            oEntry.task?.reject(new Error(`worker ended, code ${iCode}`));  // no effect after an error
            this.#oAll.delete(oEntry);
            this.#aIdle = this.#aIdle.filter((oOther) => oOther !== oEntry);
            if (!this.#bClosed) {
                this.#addWorker();
                this.#startNext();
            }
        });
    }

    #startNext() {
        while (this.#aIdle.length > 0 && this.#aQueue.length > 0) {
            const oEntry = this.#aIdle.pop();
            oEntry.task = this.#aQueue.shift();
            oEntry.worker.postMessage(oEntry.task.data);
        }
    }
}
function square() {
    const { parentPort, threadId } = require("node:worker_threads");
    parentPort.on("message", (iNumber) => {
        if (iNumber < 0) {
            throw new RangeError("negative");
        }
        parentPort.postMessage({ Result: iNumber * iNumber, Thread: threadId });
    });
}
async function usePool() {
    const oPool = new WorkerPool(square, 2);
    const aResults = await Promise.allSettled([1, 2, -3, 4, 5, 6].map((iNumber) => oPool.run(iNumber)));
    await oPool.close();
    return aResults.map((oResult) => oResult.value?.Result ?? oResult.reason.message);
}
usePool();  // => [1, 4, "negative", 16, 25, 36]

async function countThreads() {
    const oPool = new WorkerPool(square, 2);
    const aResults = await Promise.all(Array.from({ length: 100 }, (xEmpty, i) => oPool.run(i)));
    await oPool.close();
    return new Set(aResults.map((oResult) => oResult.Thread)).size <= 2;
}
countThreads();  // => true (100 tasks, not 100 workers)

// Time Limit: terminate() Stops Even an Endless Loop
async function stopLoop() {
    const oWorker = startWorker(() => {
        for (;;) {
            // never ends, and hears no message
        }
    });
    await once(oWorker, "online");
    await wait(20);
    return oWorker.terminate();
}
stopLoop();  // => 1 (exit code)

// Memory Limit: The Worker Ends with an Error, the Program Goes On
// NOTE: Only for normal objects, not for buffers. And it is no protection, see WorkerThreads.md.
runOnce(() => {
    const aRows = [];
    for (;;) {
        aRows.push({ ID: aRows.length });
    }
}, null, { resourceLimits: { maxOldGenerationSizeMb: 16 } }).catch((oError) => oError.code);
// => ERR_WORKER_OUT_OF_MEMORY

// Environment: A Worker Gets a Copy
async function changeEnvironment() {
    await runOnce(() => {
        process.env.GUIDE_MODE = "worker";
        require("node:worker_threads").parentPort.postMessage("done");
    });
    return process.env.GUIDE_MODE;
}
changeEnvironment();  // => undefined

// Cluster: Several Processes Share One Port
// NOTE: cluster starts its workers from a file, so the program is written to a temporary folder and runs in a
//       second process. Which worker gets a request depends on the system.
function runCluster() {
    const cluster = require("node:cluster");
    if (cluster.isPrimary) {
        const oPorts = new Set();
        let iListening = 0;
        cluster.fork();
        cluster.fork();
        cluster.on("listening", (oWorker, oAddress) => {
            oPorts.add(oAddress.port);
            iListening += 1;
            if (iListening === 2) {
                oWorker.process.kill();
            } else if (iListening === 3) {
                console.log(`${iListening} workers started, ports: ${oPorts.size}`);
                cluster.disconnect();
            }
        });
        cluster.on("exit", (oWorker) => {
            if (!oWorker.exitedAfterDisconnect) {
                cluster.fork();  // nobody else replaces a dead worker
            }
        });
    } else {
        require("node:http").createServer((request, response) => response.end()).listen(0, "127.0.0.1");
    }
}
async function startCluster() {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "guide-"));
    try {
        const sFile = path.join(sFolder, "cluster.cjs");
        await writeFile(sFile, `(${runCluster})()`);
        return (await promisify(execFile)(process.execPath, [sFile])).stdout.trim();
    } finally {
        await rm(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
startCluster();  // => 3 workers started, ports: 1
