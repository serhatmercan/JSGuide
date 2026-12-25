// Base Case and Step: Each Call Has a Smaller Task
function getSum(aValues, iStart = 0) {
    if (iStart === aValues.length) {
        return 0;                                            // base case: the end
    }
    return aValues[iStart] + getSum(aValues, iStart + 1);  // step: one value less
}
getSum([1, 2, 3, 4]);  // => 10

// Trap: A Base Case That Is Never Reached
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
const countDown = (iValue) => (iValue === 0 ? "done" : countDown(iValue - 2));
countDown(4);                  // => done
getError(() => countDown(3));  // => RangeError: Maximum call stack size exceeded

// Trap: A Getter That Reads Itself Is Also Recursion
const oLoop = { get Name() { return this.Name; } };
getError(() => oLoop.Name);  // => RangeError: Maximum call stack size exceeded

// Depth: The Call Stack Is Limited, and the Limit Is Not Fixed
// NOTE: It depends on the engine, on the stack size and on the variables of the function.
function getDepth() {
    try {
        return 1 + getDepth();
    } catch {
        return 1;
    }
}
getDepth();  // => e.g. 10400
getError(() => getSum(Array.from({ length: 1_000_000 }, () => 1)));  // => RangeError: Maximum call stack size exceeded

// Trap: No Help from a Tail Call
// NOTE: ECMAScript says that a call at the very end of a strict function needs no new place on the stack.
// V8 does not do this. It had the feature behind a flag and removed it: https://v8.dev/blog/modern-javascript
// JavaScriptCore (Safari) does: https://webkit.org/blog/6240/ecmascript-6-proper-tail-calls-in-webkit/
// In SpiderMonkey (Firefox) the request is still open: https://bugzilla.mozilla.org/show_bug.cgi?id=723959
// So code that relies on tail calls may work in Safari and break in Chrome, Firefox and Node.js.
function addAll(iValue, iSum) {
    "use strict";
    return iValue === 0 ? iSum : addAll(iValue - 1, iSum + iValue);
}
addAll(100, 0);                        // => 5050
getError(() => addAll(1_000_000, 0));  // => RangeError: Maximum call stack size exceeded

// Tree: The Case for Recursion, the Data Is Nested Itself
const oTree = {
    Name: "root", Size: 1,
    Children: [
        { Name: "a", Size: 2, Children: [{ Name: "a1", Size: 3 }, { Name: "a2", Size: 4 }] },
        { Name: "b", Size: 5 }
    ]
};
const getSize = (oNode) => (oNode.Children ?? []).reduce((iSum, oChild) => iSum + getSize(oChild), oNode.Size);
getSize(oTree);  // => 15

// Own Stack: The Same Walk w/out Recursion, the Depth Is Limited Only by Memory
// NOTE: The last child is put on the stack first, so that the first child comes off first.
function getNames(oRoot) {
    const aNames = [];
    const aStack = [oRoot];
    while (aStack.length > 0) {
        const oNode = aStack.pop();
        aNames.push(oNode.Name);
        for (const oChild of (oNode.Children ?? []).toReversed()) {
            aStack.push(oChild);
        }
    }
    return aNames;
}
getNames(oTree);  // => ["root", "a", "a1", "a2", "b"]

const oDeep = { Name: "0", Size: 1 };
let oLast = oDeep;
for (let i = 1; i < 100_000; i += 1) {
    const oNext = { Name: String(i), Size: 1 };
    oLast.Children = [oNext];
    oLast = oNext;
}
getError(() => getSize(oDeep));  // => RangeError: Maximum call stack size exceeded
getNames(oDeep).length;          // => 100000

// Trap: Built-In Functions Also Have a Depth Limit
// NOTE: JSON.stringify(oDeep) fails in Node.js 24 but works in 26. Since V8 13.8 its fast path is not recursive:
// https://v8.dev/blog/json-stringify. W/ a replacer or an indent it still fails.
// Limit the depth of data from outside.
getError(() => structuredClone(oDeep));  // => RangeError: Maximum call stack size exceeded

// Level by Level: One List per Level Instead of a Stack
function getLevels(oRoot) {
    const aNames = [];
    let aLevel = [oRoot];
    while (aLevel.length > 0) {
        aNames.push(aLevel.map((oNode) => oNode.Name).join("+"));
        aLevel = aLevel.flatMap((oNode) => oNode.Children ?? []);
    }
    return aNames;
}
getLevels(oTree);  // => ["root", "a+b", "a1+a2"]

// Generator: The Walk as a Sequence, the Caller Can Stop, see ./Generators.js
function* walk(oNode) {
    yield oNode;
    for (const oChild of oNode.Children ?? []) {
        yield* walk(oChild);
    }
}
for (const oNode of walk(oTree)) {
    if (oNode.Size > 2) {
        console.log(oNode.Name);  // => a1
        break;
    }
}

// Trampoline: The Function Returns the Next Step Instead of Calling It
function trampoline(xStep) {
    while (typeof xStep === "function") {
        xStep = xStep();
    }
    return xStep;
}
const isEven = (iValue) => (iValue === 0 ? true : () => isOdd(iValue - 1));
const isOdd = (iValue) => (iValue === 0 ? false : () => isEven(iValue - 1));
trampoline(isEven(100_001));  // => false
// NOTE: It fits functions that call each other. For one function a loop is simpler.

// Trap: The Same Question Again and Again
let iCalls = 0;
function fibonacci(iValue) {
    iCalls += 1;
    return iValue < 2 ? iValue : fibonacci(iValue - 1) + fibonacci(iValue - 2);
}
fibonacci(20);  // => 6765
iCalls;         // => 21891

// Memoization: Each Question Once, see ./HigherOrderFunctions.js
function createFibonacci() {
    const oResults = new Map();
    return function get(iValue) {
        if (iValue < 2) {
            return iValue;
        }
        if (!oResults.has(iValue)) {
            iCalls += 1;
            oResults.set(iValue, get(iValue - 1) + get(iValue - 2));
        }
        return oResults.get(iValue);
    };
}
iCalls = 0;
createFibonacci()(20);  // => 6765
iCalls;                 // => 19
// NOTE: The depth stays the same, so a large number still ends in a RangeError.
getError(() => createFibonacci()(100_000));  // => RangeError: Maximum call stack size exceeded

// Cycle: Data That Contains Itself Has No End
const oTeam = { Name: "Team", Members: [{ Name: "John" }] };
oTeam.Members[0].Team = oTeam;

const oSelf = { Size: 1 };
oSelf.Children = [oSelf];
getError(() => getSize(oSelf));                         // => RangeError: Maximum call stack size exceeded
getError(() => JSON.stringify(oTeam)).split("\n")[0];  // => TypeError: Converting circular structure to JSON

// Trap: The Same Object Twice Is Not a Cycle, but JSON Makes Two of It
const oAddress = { City: "Rome" };
const oOrder = { From: oAddress, To: oAddress };
const oParsed = JSON.parse(JSON.stringify(oOrder));
oOrder.From === oOrder.To;    // => true
oParsed.From === oParsed.To;  // => false

// Trap: Copying w/ an Assignment, "__proto__" as a Key Sets the Prototype
// NOTE: JSON.parse creates it as a normal own key, see ../07-Security/PrototypePollution.md.
const oInput = JSON.parse(`{ "__proto__": { "Role": "admin" }, "Name": "John" }`);
const oAssigned = {};
for (const sKey of Object.keys(oInput)) {
    oAssigned[sKey] = oInput[sKey];
}
Object.keys(oAssigned);  // => ["Name"]
oAssigned.Role;          // => admin (from the new prototype)

// Deep Copy: A WeakMap Remembers What Has Been Copied
// NOTE: The copy must be in the map before its properties are read, otherwise a cycle never ends.
// Object.defineProperty creates each key as an own property, also "__proto__". Symbol keys are not copied.
function copyDeep(xValue, oSeen = new WeakMap()) {
    if (typeof xValue !== "object" || xValue === null) {
        return xValue;
    }
    if (oSeen.has(xValue)) {
        return oSeen.get(xValue);
    }
    if (!Array.isArray(xValue) && Object.getPrototypeOf(xValue) !== Object.prototype) {
        throw new TypeError(`Cannot copy ${xValue.constructor?.name ?? "this object"}`);
    }
    const xCopy = Array.isArray(xValue) ? [] : {};
    oSeen.set(xValue, xCopy);
    for (const sKey of Object.keys(xValue)) {
        Object.defineProperty(xCopy, sKey, {
            value: copyDeep(xValue[sKey], oSeen),
            enumerable: true,
            writable: true,
            configurable: true
        });
    }
    return xCopy;
}
const oCopy = copyDeep(oTeam);
oCopy === oTeam;                      // => false
oCopy.Members[0].Team === oCopy;      // => true (the cycle points into the copy)
copyDeep(oOrder).From === oAddress;   // => false
getError(() => copyDeep(new Date()));  // => TypeError: Cannot copy Date

const oInputCopy = copyDeep(oInput);
Object.keys(oInputCopy);                                     // => ["__proto__", "Name"]
Object.getPrototypeOf(oInputCopy) === Object.prototype;      // => true
oInputCopy.Role;                                             // => undefined
Object.keys(copyDeep({ [Symbol("ID")]: 1, Name: "John" }));  // => ["Name"]

// structuredClone: Does the Same and Knows Date, Map and Set, see ./Cloning.js in 02
const oClone = structuredClone({ Team: oTeam, Date: new Date(0), Tags: new Set(["a"]) });
oClone.Team.Members[0].Team === oClone.Team;  // => true
oClone.Date.getTime();                        // => 0
oClone.Tags.has("a");                         // => true
getError(() => structuredClone({ run() {} })).split(":")[0];       // => DataCloneError (copyDeep keeps functions)
structuredClone(new (class Item { ID = 1; })()).constructor.name;  // => Object (the class is lost)

// Cost: A Call per Step against a Loop, a Ratio Instead of a Time
// NOTE: Both ways run first without measuring, their order changes, and the result is used.
// See ./Benchmarking.js in 08. For a tree walk against an own stack the ratio was
// about 2 in a chain of 2,000 nodes and 1.1 to 1.2 in a balanced tree (four starts w/ Node.js 24 and 26).
const count = (iValue) => (iValue === 0 ? 0 : 1 + count(iValue - 1));
let iTotal = 0;
const oWays = {
    Recursion: () => {
        for (let i = 0; i < 20; i += 1) {
            iTotal += count(5_000);
        }
    },
    Loop: () => {
        for (let i = 0; i < 20; i += 1) {
            for (let iValue = 5_000; iValue > 0; iValue -= 1) {
                iTotal += 1;
            }
        }
    }
};
function measure(run) {
    const fStart = performance.now();
    run();
    return performance.now() - fStart;
}
function getMedian(aValues) {
    return aValues.toSorted((fA, fB) => fA - fB)[Math.floor(aValues.length / 2)];
}
const oTimes = { Recursion: [], Loop: [] };
for (let i = 0; i < 60; i += 1) {
    for (const sWay of i % 2 ? ["Recursion", "Loop"] : ["Loop", "Recursion"]) {
        const fTime = measure(oWays[sWay]);
        if (i >= 20) {
            oTimes[sWay].push(fTime);
        }
    }
}
getMedian(oTimes.Recursion) > 2 * getMedian(oTimes.Loop);  // => true
getMedian(oTimes.Recursion) / getMedian(oTimes.Loop);      // => e.g. 7
