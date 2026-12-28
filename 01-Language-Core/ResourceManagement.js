// VERSION-DEPENDENT: using and DisposableStack, ES2027, Node.js 24.5+, Baseline newly available (2026-12-14)

import { createWriteStream, existsSync } from "node:fs";
import { mkdtempDisposable, open, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { finished } from "node:stream/promises";

// Resource: An Object w/ a Method That Closes It
// NOTE: Each example collects its steps in a list, so the result shows the order.
const openResource = (sName, aSteps) => ({
    Name: sName,
    [Symbol.dispose]() { aSteps.push(`close ${sName}`); }
});
const openAsyncResource = (sName, aSteps) => ({
    Name: sName,
    async [Symbol.asyncDispose]() {
        aSteps.push(`closing ${sName}`);
        await null;
        aSteps.push(`closed ${sName}`);
    }
});
const getError = (run) => {
    try {
        run();
    } catch (oError) {
        return oError;
    }
};

// Using: Closed at the End of the Block, in Reverse Order
function copyRows(aSteps) {
    using oSource = openResource("source", aSteps);
    using oTarget = openResource("target", aSteps);
    aSteps.push(`copy from ${oSource.Name} to ${oTarget.Name}`);
    return aSteps;
}
copyRows([]);  // => ["copy from source to target", "close target", "close source"]

// Using: Also after an Error
const aFailedSteps = [];
const oFailed = getError(() => {
    using oSource = openResource("source", aFailedSteps);
    throw new Error(`Cannot read ${oSource.Name}`);
});
oFailed.message;  // => Cannot read source
aFailedSteps;     // => ["close source"]

// Using in a Loop: Closed after Each Turn
function readAll(aSteps) {
    for (using oFile of [openResource("a", aSteps), openResource("b", aSteps)]) {
        aSteps.push(`read ${oFile.Name}`);
    }
    return aSteps;
}
readAll([]);  // => ["read a", "close a", "read b", "close b"]

// Null and Undefined: Nothing to Close
function run(oLock) {
    using oOptionalLock = oLock;
    return oOptionalLock?.Name ?? "no lock";
}
run(null);                      // => no lock
run(undefined);                 // => no lock
run(openResource("lock", []));  // => lock

// TypeError: A Value w/out Symbol.dispose
// NOTE: The error comes at the declaration. What was opened before is closed.
const aOpenedSteps = [];
const oNotDisposable = getError(() => {
    using oFirst = openResource("first", aOpenedSteps);
    using oSecond = { close() {} };
    aOpenedSteps.push("never reached");
});
oNotDisposable.name;  // => TypeError
aOpenedSteps;         // => ["close first"]

// Closure: The Resource Is Closed, Even if a Function Still Holds It
// NOTE: Node.js 24.0 to 24.4 do not close it here, and no error tells you. Use 24.5 or later.
function getReader(aSteps) {
    using oFile = openResource("file", aSteps);
    return () => oFile.Name;
}
const aReaderSteps = [];
const readName = getReader(aReaderSteps);
aReaderSteps;  // => ["close file"]
readName();    // => file (the object exists, but it is closed)

// Await Using: Waits for Each Close, One after the Other
async function copyRowsAsync(aSteps) {
    await using oSource = openAsyncResource("source", aSteps);
    await using oTarget = openAsyncResource("target", aSteps);
    aSteps.push(`copy from ${oSource.Name} to ${oTarget.Name}`);
}
const aAsyncSteps = [];
copyRowsAsync(aAsyncSteps).then(() => aAsyncSteps);
// => ["copy from source to target", "closing target", "closed target", "closing source", "closed source"]

// Await Using Takes Both Kinds, Using Only Symbol.dispose
async function mixKinds(aSteps) {
    await using oSync = openResource("sync", aSteps);
    return `with ${oSync.Name}`;
}
mixKinds([]);  // => with sync
getError(() => { using oFile = openAsyncResource("file", []); }).name;  // => TypeError

// Two Errors: SuppressedError Keeps Both
const oBroken = { [Symbol.dispose]() { throw new Error("Cannot close"); } };
const oBoth = getError(() => {
    using oResource = oBroken;
    throw new Error("Disk is full");
});
oBoth.name;                // => SuppressedError
oBoth.error.message;       // => Cannot close (the later one)
oBoth.suppressed.message;  // => Disk is full (the first one, usually the reason)
oBoth instanceof Error;    // => true

// Compare: finally Keeps Only the Second One
getError(() => {
    try {
        throw new Error("Disk is full");
    } finally {
        oBroken[Symbol.dispose]();
    }
}).message;  // => Cannot close

// One Error While Closing: No SuppressedError
getError(() => { using oResource = oBroken; }).message;  // => Cannot close

// DisposableStack: use, adopt and defer
// NOTE: use() takes a resource, adopt() a value and its clean-up, defer() only a clean-up.
function runJob(aSteps) {
    using oStack = new DisposableStack();
    const oFile = oStack.use(openResource("file", aSteps));
    const iHandle = oStack.adopt(7, (iValue) => aSteps.push(`release ${iValue}`));
    oStack.defer(() => aSteps.push("write the log"));
    aSteps.push(`work with ${oFile.Name} and ${iHandle}`);
    return aSteps;
}
runJob([]);  // => ["work with file and 7", "write the log", "release 7", "close file"]

// Move: A Function That Opens Two Things and May Fail Between Them
// NOTE: An error before move() closes what is open. After move() the caller is responsible.
function openBoth(aSteps, bFail) {
    using oStack = new DisposableStack();
    const oSource = oStack.use(openResource("source", aSteps));
    if (bFail) throw new Error("No target");
    const oTarget = oStack.use(openResource("target", aSteps));
    const oOwner = oStack.move();
    return { Source: oSource, Target: oTarget, [Symbol.dispose]: () => oOwner.dispose() };
}
const aFailSteps = [];
getError(() => openBoth(aFailSteps, true)).message;  // => No target
aFailSteps;                                          // => ["close source"]

function useBoth(aSteps) {
    using oPair = openBoth(aSteps, false);
    aSteps.push(`use ${oPair.Source.Name} and ${oPair.Target.Name}`);
    return aSteps;
}
useBoth([]);  // => ["use source and target", "close target", "close source"]

// Move: The Old Stack Is Finished
const oOldStack = new DisposableStack();
const oNewStack = oOldStack.move();
[oOldStack.disposed, oNewStack.disposed];                      // => [true, false]
getError(() => oOldStack.use(openResource("late", []))).name;  // => ReferenceError

// AsyncDisposableStack: Both Kinds in One Stack
async function runAsyncJob(aSteps) {
    await using oStack = new AsyncDisposableStack();
    oStack.use(openResource("lock", aSteps));
    oStack.use(openAsyncResource("file", aSteps));
    oStack.defer(async () => aSteps.push("write the log"));
    aSteps.push("work");
}
const aStackSteps = [];
runAsyncJob(aStackSteps).then(() => aStackSteps);
// => ["work", "write the log", "closing file", "closed file", "close lock"]

// Node.js: A Temporary Folder and a File
// NOTE: The file is closed first, then the folder and its content are removed.
async function writeDraft() {
    await using oFolder = await mkdtempDisposable(join(tmpdir(), "jsguide-"));
    const sFile = join(oFolder.path, "draft.txt");
    await using oFile = await open(sFile, "w");
    await oFile.writeFile("Hello");
    return { Path: oFolder.path, Text: await readFile(sFile, "utf8") };
}
writeDraft().then(({ Path, Text }) => [Text, existsSync(Path)]);  // => ["Hello", false]

// Node.js: A Timer
const oTimer = setTimeout(() => console.log("never printed"), 60_000);
oTimer[Symbol.dispose]();  // => undefined (the same as clearTimeout)

// Trap: A Write Stream Is Destroyed, Not Finished
// NOTE: What is still waiting in the stream is lost, w/out an error. End the stream first and wait for it.
async function writeWithStream(bFinish) {
    await using oFolder = await mkdtempDisposable(join(tmpdir(), "jsguide-"));
    const sFile = join(oFolder.path, "draft.txt");
    {
        await using oStream = createWriteStream(sFile);
        oStream.write("Hello");
        if (bFinish) await finished(oStream.end());
    }
    return existsSync(sFile) ? (await readFile(sFile, "utf8")).length : 0;
}
writeWithStream(false);  // => 0
writeWithStream(true);   // => 5

// Trap: The Returned Resource Is Already Closed
// NOTE: Return it from a const, and let the caller write using.
function openFile(aSteps) {
    using oFile = openResource("file", aSteps);
    return oFile;
}
const aReturnedSteps = [];
openFile(aReturnedSteps).Name;  // => file
aReturnedSteps;                 // => ["close file"]

// Trap: A Promise Returned w/out await Runs On after the Close
async function readSlowly(aSteps) {
    aSteps.push("start");
    await null;
    aSteps.push("read");
    return aSteps;
}
async function readTooLate(aSteps) {
    using oFile = openResource("file", aSteps);
    return readSlowly(aSteps);
}
async function readInTime(aSteps) {
    using oFile = openResource("file", aSteps);
    return await readSlowly(aSteps);
}
readTooLate([]);  // => ["start", "close file", "read"]
readInTime([]);   // => ["start", "read", "close file"]

// Trap: Forgotten await in Front of the Value
// NOTE: The value is then a promise, and a promise has no Symbol.asyncDispose. await using waits only at the end.
async function forgetAwait() {
    await using oFile = Promise.resolve(openAsyncResource("file", []));
}
forgetAwait().catch((oError) => oError.name);  // => TypeError

// Trap: using Directly in a case
// NOTE: A block after case is the answer. Node.js 24.0 to 24.4 still accepted the first form.
const getSyntax = (sCode) => getError(() => new Function(sCode))?.name ?? "valid";

getSyntax("switch (1) { case 1: using oFile = null; }");      // => SyntaxError
getSyntax("switch (1) { case 1: { using oFile = null; } }");  // => valid

// Trap: A Missing using Keyword
// NOTE: const is valid code. Nothing is closed, and nothing warns you.
function forgetUsing(aSteps) {
    const oFile = openResource("file", aSteps);
    aSteps.push(`read ${oFile.Name}`);
    return aSteps;
}
forgetUsing([]);  // => ["read file"]
