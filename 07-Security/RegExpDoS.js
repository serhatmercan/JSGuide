// VERSION-DEPENDENT: RegExp.escape, ES2025, Baseline newly available (2025-05-01)

import { Worker } from "node:worker_threads";

// Reason: The Number of Ways to Split a Text into Groups
// NOTE: ^(a+)+$ may split "aaa" as aaa, aa|a, a|aa or a|a|a. When the end does not match, the engine tries them all.
const countSplits = (iLength) => {
    let iWays = iLength === 0 ? 1 : 0;
    for (let iFirst = 1; iFirst <= iLength; iFirst += 1) {
        iWays += countSplits(iLength - iFirst);
    }
    return iWays;
};
countSplits(3);   // => 4
countSplits(4);   // => 8
countSplits(20);  // => 524288

// Helper: Shortest of Three Runs in Milliseconds
function measure(oPattern, sText) {
    const aTimes = [1, 2, 3].map(() => {
        const fStart = performance.now();
        oPattern.test(sText);
        return performance.now() - fStart;
    });
    return Math.min(...aTimes);
}
const createText = (iLength) => `${"a".repeat(iLength)}!`;  // the "!" prevents a match

// Exponential: One Character More Doubles the Time
const oNested = /^(a+)+$/;

measure(oNested, createText(18));  // => e.g. 1.6
measure(oNested, createText(22));  // => e.g. 25.4
measure(oNested, createText(22)) > 4 * measure(oNested, createText(18));  // => true

// Trap: A Test with a Valid Text Is Fast
oNested.test("a".repeat(1000));  // => true

// Rewrite: Only One Way to Match, So the Time Grows with the Length
const oFlat = /^a+$/;

measure(oFlat, createText(50_000)) < measure(oNested, createText(22));  // => true

// Real Pattern: Words Separated by Spaces
// NOTE: \s? may be empty, so (\w+\s?)* has the same problem. The second pattern requires a space between words.
const oWords = /^(\w+\s?)*$/;
const oSafeWords = /^(?:\w+(?:\s\w+)*\s?)?$/;

const aSamples = ["", "red", "red green", "red green ", "red  green", " red", "red-green"];
aSamples.every((sText) => oWords.test(sText) === oSafeWords.test(sText));                 // => true
measure(oSafeWords, createText(50_000)) < measure(oWords, createText(22));                // => true

// Quadratic: No Nested Group, and Still Slow for Long Texts
// NOTE: The search starts again at every space. Four times the length needs about 16 times the time.
const oEndSpaces = /\s+$/;
const createSpaces = (iLength) => `${" ".repeat(iLength)}x`;

measure(oEndSpaces, createSpaces(8000)) > 6 * measure(oEndSpaces, createSpaces(2000));    // => true

// Without a Pattern: A String Method Does the Same Work Once
"red   ".trimEnd();                  // => red
"red   ".replace(oEndSpaces, "");    // => red

// Length Limit: Check It before the Pattern
function isWordList(sText, iMaxLength = 200) {
    return typeof sText === "string" && sText.length <= iMaxLength && oSafeWords.test(sText);
}
isWordList("red green");        // => true
isWordList("a".repeat(1_000));  // => false

// RegExp.escape: The Input Stays Text
const sSearch = "1.5";
new RegExp(sSearch).test("125");                 // => true (the dot matches every character)
new RegExp(RegExp.escape(sSearch)).test("125");  // => false
new RegExp(RegExp.escape(sSearch)).test("1.5");  // => true

// RegExp.escape: It Does Not Repair Your Own Pattern
const oStillNested = new RegExp(`^(${RegExp.escape("a")}+)+$`);

measure(oStillNested, createText(22)) > 4 * measure(oStillNested, createText(18));  // => true

// Time Limit: The Last Defence for a Pattern That You Cannot Check
// NOTE: A timer cannot interrupt test() in its own thread. A worker can be terminated from outside, and the
// server keeps answering in the meantime.
const sWorkerCode = `
    const { parentPort, workerData } = require("node:worker_threads");
    parentPort.postMessage(new RegExp(workerData.Source).test(workerData.Text));
`;
function testWithLimit(sSource, sText, iLimit) {
    return new Promise((resolve, reject) => {
        const oWorker = new Worker(sWorkerCode, { eval: true, workerData: { Source: sSource, Text: sText } });
        let iTimer;
        oWorker.once("online", () => {
            iTimer = setTimeout(() => {
                reject(new Error("Time limit reached"));
                oWorker.terminate();
            }, iLimit);
        });
        oWorker.once("message", resolve);
        oWorker.once("error", reject);
        oWorker.once("exit", () => clearTimeout(iTimer));
    });
}
testWithLimit("^a+$", "aaa", 1000);                                               // => true
testWithLimit("^(a+)+$", createText(32), 200).catch((oError) => oError.message);  // => Time limit reached
testWithLimit("(", "aaa", 1000).catch((oError) => oError.name);                   // => SyntaxError
