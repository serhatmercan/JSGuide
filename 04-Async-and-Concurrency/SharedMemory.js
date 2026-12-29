// VERSION-DEPENDENT: Atomics.waitAsync, ES2024, Baseline newly available (2025-11-11)

import { once } from "node:events";
import { Worker } from "node:worker_threads";

// Helper: Run a Function in a New Worker and Return Its Answer
// NOTE: The function is sent as text. It sees only its parameter, not the variables of this file.
async function runInWorker(work, oData, aTransfer = []) {
    const sCode = `const { parentPort, workerData } = require("node:worker_threads");
        parentPort.postMessage((${work})(workerData));`;
    const oWorker = new Worker(sCode, { eval: true, workerData: oData, transferList: aTransfer });
    const [xAnswer] = await once(oWorker, "message");
    return xAnswer;
}

const setFirst = (aNumbers) => {
    aNumbers[0] = 99;
    return aNumbers[0];
};

// Copy: The Worker Changes Its Own Copy
async function sendCopy() {
    const aNumbers = Int32Array.of(1, 2);
    return { Worker: await runInWorker(setFirst, aNumbers), Here: aNumbers[0] };
}
sendCopy();  // => { Worker: 99, Here: 1 }

// Transfer: The Memory Moves, the Sender Keeps an Empty View
async function sendAndLose() {
    const aNumbers = Int32Array.of(1, 2);
    const iAnswer = await runInWorker(setFirst, aNumbers, [aNumbers.buffer]);
    return { Worker: iAnswer, Here: aNumbers[0], Length: aNumbers.length };
}
sendAndLose();  // => { Worker: 99, Here: undefined, Length: 0 }

// Share: Both Sides See the Same Memory
async function share() {
    const aNumbers = new Int32Array(new SharedArrayBuffer(8));
    return { Worker: await runInWorker(setFirst, aNumbers), Here: aNumbers[0] };
}
share();  // => { Worker: 99, Here: 99 }

// Transfer List: Only the Buffer, Not the View and Not Shared Memory
function tryTransfer(xValue) {
    try {
        structuredClone(xValue, { transfer: [xValue] });
        return "moved";
    } catch (oError) {
        return oError.name;
    }
}
tryTransfer(new ArrayBuffer(8));        // => moved
tryTransfer(new Uint8Array(8));         // => DataCloneError
tryTransfer(new SharedArrayBuffer(8));  // => DataCloneError

// Buffer: Small Ones Are Views of a Larger Pool
Buffer.from("text").buffer.byteLength > 4;  // => true

// Race: Two Threads Count Without Atomics
const countPlain = (aCells) => {
    Atomics.add(aCells, 1, 1);
    while (Atomics.load(aCells, 1) < 2);  // start together
    for (let i = 0; i < 1_000_000; i++) {
        aCells[0]++;  // read, add, write: the other thread can come in between
    }
};
const countAtomic = (aCells) => {
    Atomics.add(aCells, 1, 1);
    while (Atomics.load(aCells, 1) < 2);
    for (let i = 0; i < 1_000_000; i++) {
        Atomics.add(aCells, 0, 1);
    }
};

async function countInTwoWorkers(count) {
    const aCells = new Int32Array(new SharedArrayBuffer(8));
    await Promise.all([runInWorker(count, aCells), runInWorker(count, aCells)]);
    return aCells[0];
}
countInTwoWorkers(countPlain);   // => e.g. 1067743 (updates are lost)
countInTwoWorkers(countAtomic);  // => 2000000

// Atomics: The Return Value Is the Old Value, Except for store
const aCells = new Int32Array(new SharedArrayBuffer(8));
Atomics.add(aCells, 0, 5);                 // => 0
Atomics.exchange(aCells, 0, 7);            // => 5
Atomics.compareExchange(aCells, 0, 7, 8);  // => 7 (as expected, 8 is written)
Atomics.compareExchange(aCells, 0, 7, 9);  // => 8 (not 7, nothing is written)
Atomics.load(aCells, 0);                   // => 8
Atomics.store(aCells, 0, 3);               // => 3 (the new value)

// Compare Exchange: Build an Own Atomic Operation w/ a Retry Loop
function storeMax(aNumbers, iIndex, iValue) {
    let iCurrent = Atomics.load(aNumbers, iIndex);
    while (iValue > iCurrent) {
        const iFound = Atomics.compareExchange(aNumbers, iIndex, iCurrent, iValue);
        if (iFound === iCurrent) {
            return;
        }
        iCurrent = iFound;  // another thread was faster, compare again
    }
}
[3, 9, 4].forEach(iValue => storeMax(aCells, 1, iValue));
Atomics.load(aCells, 1);  // => 9

// Wait: The Result Tells Why the Thread Goes On
Atomics.wait(aCells, 1, 0);      // => not-equal (the cell holds 9, no waiting)
Atomics.wait(aCells, 1, 9, 10);  // => timed-out

// Wait and Notify: Write the Data First, Then the Flag
const waitForPrice = (aShared) => {
    while (Atomics.load(aShared, 0) === 0) {
        Atomics.wait(aShared, 0, 0);  // sleeps without using the CPU
    }
    return aShared[1];
};

async function publishPrice() {
    const aShared = new Int32Array(new SharedArrayBuffer(8));
    const oAnswer = runInWorker(waitForPrice, aShared);
    aShared[1] = 42;
    Atomics.store(aShared, 0, 1);
    Atomics.notify(aShared, 0);
    return oAnswer;
}
publishPrice();  // => 42

// Wait Async: Wait for a Worker Without Blocking This Thread
const finish = (aShared) => {
    Atomics.store(aShared, 0, 1);
    return Atomics.notify(aShared, 0);
};

async function waitForWorker() {
    const aShared = new Int32Array(new SharedArrayBuffer(4));
    const oWait = Atomics.waitAsync(aShared, 0, 0);
    const iWoken = await runInWorker(finish, aShared);
    return { Async: oWait.async, Result: await oWait.value, Woken: iWoken };
}
waitForWorker();                  // => { Async: true, Result: "ok", Woken: 1 }
Atomics.waitAsync(aCells, 1, 0);  // => { async: false, value: "not-equal" }

// Mutex: Change Several Cells as One Step
const moveMoney = (aAccounts) => {
    const lock = () => {
        while (Atomics.compareExchange(aAccounts, 0, 0, 1) !== 0) {
            Atomics.wait(aAccounts, 0, 1);
        }
    };
    const unlock = () => {
        Atomics.store(aAccounts, 0, 0);
        Atomics.notify(aAccounts, 0, 1);
    };

    for (let i = 0; i < 10_000; i++) {
        lock();
        try {
            aAccounts[1]--;
            aAccounts[2]++;
        } finally {
            unlock();
        }
    }
};

async function moveInTwoWorkers() {
    const aAccounts = new Int32Array(new SharedArrayBuffer(12));
    aAccounts[1] = 20_000;
    await Promise.all([runInWorker(moveMoney, aAccounts), runInWorker(moveMoney, aAccounts)]);
    return [aAccounts[1], aAccounts[2]];
}
moveInTwoWorkers();  // => [0, 20000]
