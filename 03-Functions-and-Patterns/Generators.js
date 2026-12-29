// Generator: A Function That Stops at Each yield
function* createSteps() {
    yield "read";
    yield "check";
    return "done";
}
const oSteps = createSteps();

oSteps.next();  // => { value: "read", done: false }
oSteps.next();  // => { value: "check", done: false }
oSteps.next();  // => { value: "done", done: true }
oSteps.next();  // => { value: undefined, done: true }

// Trap: Loops and Spread Do Not See the Value of return
[...createSteps()];  // => ["read", "check"]

// Lazy: The Call Does Not Run the Body, Not Even the Check of the Arguments
// NOTE: Only defaults and destructuring of the parameters run at the call.
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
function* readWrong(iSize) {
    if (!(iSize > 0)) {
        throw new RangeError("Size must be positive");
    }
    yield iSize;
}
const oWrong = readWrong(0);    // no error here
getError(() => oWrong.next());  // => RangeError: Size must be positive

// Answer: Check in a Normal Function, Then Return the Generator
function readRight(iSize) {
    if (!(iSize > 0)) {
        throw new RangeError("Size must be positive");
    }
    return (function* () {
        yield iSize;
    })();
}
getError(() => readRight(0));  // => RangeError: Size must be positive

// Own Iterable: The Shortest Way
class Team {
    #aNames = ["John", "Anna", "Oliver"];
    *[Symbol.iterator]() {
        yield* this.#aNames;
    }
}
const oTeam = new Team();
[...oTeam].length;  // => 3
[...oTeam].length;  // => 3 (a new generator per loop)

// Trap: A Generator Object Works Once
const oUsed = createSteps();
[...oUsed].length;               // => 2
[...oUsed].length;               // => 0
oUsed[Symbol.iterator]() === oUsed;  // => true

// yield*: Hand Over to Another Iterable, and Get Its return Value
function* readPart(sName) {
    yield `${sName}1`;
    yield `${sName}2`;
    return 2;
}
function* readAll() {
    const iFirst = yield* readPart("A");
    const iSecond = yield* readPart("B");
    yield `${iFirst + iSecond} rows`;
}
[...readAll()];  // => ["A1", "A2", "B1", "B2", "4 rows"]

// yield*: Walk through a Tree
const oTree = { Name: "root", Children: [{ Name: "a", Children: [{ Name: "a1" }] }, { Name: "b" }] };
function* walk(oNode, iLevel = 0) {
    yield `${"-".repeat(iLevel)}${oNode.Name}`;
    for (const oChild of oNode.Children ?? []) {
        yield* walk(oChild, iLevel + 1);
    }
}
[...walk(oTree)];  // => ["root", "-a", "--a1", "-b"]

// Endless Sequence: The Caller Decides When It Ends
function* createIDs(sPrefix) {
    for (let i = 1; ; i += 1) {
        yield `${sPrefix}-${i}`;
    }
}
const oIDs = createIDs("order");
oIDs.next().value;  // => order-1
oIDs.next().value;  // => order-2

// Take: Only the First Values, the finally of the Source Runs
// NOTE: Written by hand to show the way of the values. The built-in take() of iterators is in ./Iterators.js.
const aLog = [];
function* readRows() {
    try {
        for (let i = 1; ; i += 1) {
            aLog.push(`read ${i}`);
            yield i;
        }
    } finally {
        aLog.push("close");
    }
}
function* take(oValues, iCount) {
    if (iCount <= 0) {
        return;
    }
    let iTaken = 0;
    for (const xValue of oValues) {
        yield xValue;
        iTaken += 1;
        if (iTaken >= iCount) {
            return;  // leaves for...of, so the source is closed
        }
    }
}
[...take(readRows(), 2)];  // => [1, 2]
aLog.splice(0);            // => ["read 1", "read 2", "close"]

// Early Exit: break and an Error in the Loop Run finally
for (const iRow of readRows()) {
    break;
}
aLog.splice(0);  // => ["read 1", "close"]

// Trap: next() by Hand Closes Nothing
const oOpen = readRows();
oOpen.next().value;  // => 1
aLog.splice(0);      // => ["read 1"]
oOpen.return("stop");  // => { value: "stop", done: true }
aLog.splice(0);        // => ["close"]

// Trap: A Generator That Never Started Has No finally to Run
readRows().return();  // => { value: undefined, done: true }
aLog;                 // => []

// Trap: return in finally Hides the Error
function* hideError() {
    try {
        yield 1;
        throw new Error("Lost");
    } finally {
        return "all fine";
    }
}
const oHidden = hideError();
oHidden.next();
oHidden.next();  // => { value: "all fine", done: true }

// Both Directions: next(value) Is the Result of the Waiting yield
function* createAverage() {
    let iSum = 0;
    let iCount = 0;
    let fAverage;
    while (true) {
        iSum += yield fAverage;
        iCount += 1;
        fAverage = iSum / iCount;
    }
}
const oAverage = createAverage();
oAverage.next(100).value;  // => undefined (the first value is lost, no yield is waiting yet)
oAverage.next(10).value;   // => 10
oAverage.next(20).value;   // => 15

// throw(): The Error Appears at the Waiting yield
function* createWorker() {
    let iErrors = 0;
    while (true) {
        try {
            yield `${iErrors} errors`;
        } catch {
            iErrors += 1;
        }
    }
}
const oWorker = createWorker();
oWorker.next().value;                     // => 0 errors
oWorker.throw(new Error("Bad")).value;    // => 1 errors

// An Error That Nobody Catches Ends the Generator
const oBroken = createSteps();
oBroken.next();
getError(() => oBroken.throw(new Error("Bad")));  // => Error: Bad
oBroken.next();                                   // => { value: undefined, done: true }

// Steps w/ Values: The Generator Describes, the Caller Does
// NOTE: The test answers without a server. async functions do the same for promises.
function* saveOrder(oOrder) {
    const bValid = yield { Type: "check", Order: oOrder };
    if (!bValid) {
        return "rejected";
    }
    const sID = yield { Type: "save", Order: oOrder };
    return `saved as ${sID}`;
}
function run(oGenerator, oAnswers) {
    let oStep = oGenerator.next();
    while (!oStep.done) {
        oStep = oGenerator.next(oAnswers[oStep.value.Type]);
    }
    return oStep.value;
}
run(saveOrder({ Item: "Pen" }), { check: true, save: "4711" });  // => saved as 4711
run(saveOrder({ Item: "Pen" }), { check: false });               // => rejected

// Trap: yield Works Only Directly in the Generator, Not in a Callback
const sWrongCode = "return function* () { [1].forEach((i) => { yield i; }); }";
getError(() => new Function(sWrongCode)).split(":")[0];  // => SyntaxError

// Trap: No Arrow Function and No new
getError(() => new createSteps()).split(":")[0];  // => TypeError
