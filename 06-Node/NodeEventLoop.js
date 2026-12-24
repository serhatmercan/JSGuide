// VERSION-DEPENDENT: eventLoopUtilization imported by name, Node.js 24.12+

import { spawnSync } from "node:child_process";
import { readFile } from "node:fs";
import { eventLoopUtilization, monitorEventLoopDelay } from "node:perf_hooks";
import { setImmediate as nextRound, setTimeout as wait } from "node:timers/promises";

// Helper: Run a Function at the Top Level of a Script in a Second Node.js Process
function runNode(work, sType = "commonjs", oEnv = {}) {
    const aArguments = [`--input-type=${sType}`, "--eval", `(${work})()`];
    const oOptions = { encoding: "utf8", env: { ...process.env, ...oEnv } };
    return spawnSync(process.execPath, aArguments, oOptions).stdout.trim().split(/\r?\n/).join(", ");
}

// Order: nextTick Against Promises at the Top Level Depends on the Module Type
// NOTE: An ES module already runs inside a microtask, so the other microtasks come first.
function logOrder() {
    process.nextTick(() => console.log("nextTick"));
    Promise.resolve().then(() => console.log("promise"));
    console.log("script");
}
runNode(logOrder, "commonjs");  // => script, nextTick, promise
runNode(logOrder, "module");    // => script, promise, nextTick

// Order: Inside a Callback nextTick Always Comes First
// NOTE: This runs in the callback of a timer, where the module type no longer matters.
function collectInTimer() {
    return new Promise((resolve) => {
        setTimeout(() => {
            const aSteps = [];
            setImmediate(() => resolve(aSteps.join(", ")));
            Promise.resolve().then(() => aSteps.push("promise"));
            process.nextTick(() => aSteps.push("nextTick"));
            aSteps.push("callback");
        }, 1);
    });
}
collectInTimer();  // => callback, nextTick, promise

// Phases: After Reading a File, setImmediate Comes Before a Timer of 0 ms
// NOTE: This runs in the callback of readFile, in the poll phase. The check phase follows directly.
function collectAfterReading() {
    return new Promise((resolve) => {
        readFile(import.meta.filename, () => {
            const aSteps = [];
            const add = (sStep) => {
                aSteps.push(sStep);
                if (aSteps.length === 2) {
                    resolve(aSteps.join(", "));
                }
            };
            setTimeout(add, 0, "timeout");
            setImmediate(add, "immediate");
        });
    });
}
collectAfterReading();  // => immediate, timeout

// Trap: At the Top Level the Same Two Calls Have No Fixed Order
runNode(() => {
    setTimeout(() => console.log("timeout"), 0);
    setImmediate(() => console.log("immediate"));
});  // => e.g. immediate, timeout

// Phases: Both Queues Are Emptied Between Two Callbacks of the Same Phase
// NOTE: This runs in the check phase. An immediate that is added there waits for the next round.
function collectInCheckPhase() {
    return new Promise((resolve) => {
        const aSteps = [];
        setImmediate(() => {
            aSteps.push("A");
            process.nextTick(() => aSteps.push("nextTick of A"));
            setImmediate(() => {
                aSteps.push("C");
                resolve(aSteps.join(", "));
            });
        });
        setImmediate(() => aSteps.push("B"));
    });
}
collectInCheckPhase();  // => A, nextTick of A, B, C

// Trap: A Chain of nextTick Stops the Loop, a Chain of setImmediate Does Not
// NOTE: The timer is due after 1 ms. Each chain adds its next step for 60 ms.
function runChain(addNext) {
    return new Promise((resolve) => {
        const fEnd = performance.now() + 60;
        let bTimerRan = false;
        const goOn = () => {
            if (performance.now() < fEnd) {
                addNext(goOn);
            } else {
                resolve(bTimerRan ? "timer ran in between" : "timer had to wait");
            }
        };
        setTimeout(() => {
            bTimerRan = true;
        }, 1);
        goOn();
    });
}
runChain(process.nextTick);  // => timer had to wait
runChain(setImmediate);      // => timer ran in between

// Helper: The Measurements Run One After the Other, or One Would See the Delay of the Other
let oQueue = Promise.resolve();

function measureInTurn(measure) {
    oQueue = oQueue.then(measure);
    return oQueue;
}

// Helper: Highest Delay of the Loop During Some Work, in Milliseconds
function measureDelay(work) {
    return measureInTurn(async () => {
        const oDelay = monitorEventLoopDelay({ resolution: 5 });
        oDelay.enable();
        await wait(30);
        await work();
        await wait(30);
        oDelay.disable();
        return oDelay.max / 1e6;  // the histogram counts in nanoseconds
    });
}

// Helper: Calculation That Takes the Given Time
function calculate(fTime) {
    const fEnd = performance.now() + fTime;
    while (performance.now() < fEnd) {
        // stands for sorting, parsing or compressing
    }
}

// Blocked Loop: One Long Calculation Delays Every Other Request
measureDelay(() => calculate(400));                               // => e.g. 400.6
measureDelay(() => calculate(400)).then((fTime) => fTime > 350);  // => true

// Portions: The Same Work with a Pause for the Loop After Every 10 ms
async function calculateInPortions(fTime) {
    for (let fDone = 0; fDone < fTime; fDone += 10) {
        calculate(10);
        await nextRound();  // setImmediate as a promise
    }
}
measureDelay(() => calculateInPortions(400));                               // => e.g. 21.4
measureDelay(() => calculateInPortions(400)).then((fTime) => fTime < 200);  // => true

// Trap: await Alone Gives No Pause, It Only Adds a Microtask
async function calculateWithAwait(fTime) {
    for (let fDone = 0; fDone < fTime; fDone += 10) {
        calculate(10);
        await null;
    }
}
measureDelay(() => calculateWithAwait(400)).then((fTime) => fTime > 350);  // => true

// Utilization: Share of the Time in Which the Loop Was Busy
function measureShare(work) {
    return measureInTurn(async () => {
        await nextRound();
        const oBefore = eventLoopUtilization();
        await work();
        await nextRound();
        return eventLoopUtilization(oBefore).utilization;
    });
}
measureShare(() => wait(200)).then((fShare) => fShare < 0.5);       // => true
measureShare(() => calculate(200)).then((fShare) => fShare > 0.9);  // => true

// Thread Pool: Four Slow Jobs Keep Even a Small File Operation Waiting
// NOTE: scrypt and the file system share the threads of the pool, a timer does not need them.
//       UV_THREADPOOL_SIZE must be set before the process starts.
function startJobs() {
    const { scrypt } = require("node:crypto");
    const { stat } = require("node:fs");
    for (let i = 0; i < 4; i += 1) {
        scrypt("password", "salt", 32, { N: 2 ** 15, r: 8, p: 5, maxmem: 2 ** 26 }, () => {});
    }
    stat(process.execPath, () => console.log("file"));
    setTimeout(() => console.log("timer"), 60);
}
runNode(startJobs, "commonjs", { UV_THREADPOOL_SIZE: "4" });  // => timer, file
runNode(startJobs, "commonjs", { UV_THREADPOOL_SIZE: "5" });  // => file, timer
