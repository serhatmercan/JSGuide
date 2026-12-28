// VERSION-DEPENDENT: Error.isError, ES2026, limited availability (not in Safari, read 2026-12-28)

import vm from "node:vm";

// Helper: The Error Itself
const getError = (run) => {
    try {
        run();
    } catch (oError) {
        return oError;
    }
};

// Low Level: Throw, and Do Not Catch
const readPort = (sText) => {
    const oSettings = JSON.parse(sText);
    if (!Number.isInteger(oSettings.Port)) throw new RangeError("Port must be an integer");
    return oSettings.Port;
};

// Trap: Caught Too Early, an Error Looks Like a Value
const readPortQuietly = (sText) => {
    try {
        return readPort(sText);
    } catch {
        return 0;
    }
};
readPortQuietly('{ "Port": 8080 }');  // => 8080
readPortQuietly('{ "Port": "x" }');   // => 0
readPortQuietly("{");                 // => 0

// Answer: One Place at the Top Decides What Happens
const startServer = (sText) => {
    try {
        return `started on ${readPort(sText)}`;
    } catch (oError) {
        return `not started, ${oError.name}`;
    }
};
startServer('{ "Port": 8080 }');  // => started on 8080
startServer('{ "Port": "x" }');   // => not started, RangeError
startServer("{");                 // => not started, SyntaxError

// Trap: catch Also Hides a Mistake in Your Own Code
const readPortWithTypo = (sText) => {
    try {
        return readPort(sTxet);
    } catch {
        return 80;
    }
};
readPortWithTypo('{ "Port": 8080 }');  // => 80 (nobody sees the ReferenceError)

// Answer: Handle the Expected Error, Throw the Rest Again
const readPortOrDefault = (sText) => {
    try {
        return readPort(sText);
    } catch (oError) {
        if (oError instanceof RangeError) return 80;
        throw oError;
    }
};
readPortOrDefault('{ "Port": "x" }');         // => 80
getError(() => readPortOrDefault("{")).name;  // => SyntaxError

// Cause: Say What You Were Doing, and Keep the Reason
const loadSettings = (sFile, sText) => {
    try {
        return readPort(sText);
    } catch (oError) {
        throw new Error(`Cannot use ${sFile}`, { cause: oError });
    }
};
const oLoadError = getError(() => loadSettings("app.json", "{"));

oLoadError.message;     // => Cannot use app.json
oLoadError.cause.name;  // => SyntaxError

// Trap: The Second Argument Is an Options Object, Not the Error
const oReason = new Error("Disk is full");
new Error("Not saved", oReason).cause;                     // => undefined
new Error("Not saved", { cause: oReason }).cause.message;  // => Disk is full

// Trap: return in finally Hides the Error
const saveQuietly = () => {
    try {
        throw new Error("save failed");
    } finally {
        return "saved";
    }
};
saveQuietly();  // => saved

// Trap: A Second Error in finally Replaces the First One
const save = () => { throw new Error("save failed"); };
const close = () => { throw new Error("close failed"); };

getError(() => {
    try {
        save();
    } finally {
        close();
    }
}).message;  // => close failed

// AggregateError: Try Everything, Then Report All Errors
const runAll = (...aSteps) => {
    const aErrors = [];
    for (const runStep of aSteps) {
        try {
            runStep();
        } catch (oError) {
            aErrors.push(oError);
        }
    }
    if (aErrors.length > 0) throw new AggregateError(aErrors, `${aErrors.length} of ${aSteps.length} steps failed`);
};
const oAllErrors = getError(() => runAll(save, () => "ok", close));

oAllErrors.message;                                 // => 2 of 3 steps failed
oAllErrors.errors.map((oError) => oError.message);  // => ["save failed", "close failed"]

// Trap: A Thrown Text Has No Stack, No name, No message
const xThrown = getError(() => { throw "save failed"; });
[typeof xThrown, xThrown.message, xThrown.stack];  // => ["string", undefined, undefined]

// Trap: throw null Lets the catch Block Fail
getError(() => {
    try {
        throw null;
    } catch (oError) {
        return oError.message;
    }
}).name;  // => TypeError

// Answer: Turn Any Value into an Error, Where Foreign Code Ends
const toError = (xValue) => (Error.isError(xValue) ? xValue : new Error("Not an error object", { cause: xValue }));

toError(oReason) === oReason;  // => true
toError("save failed").cause;  // => save failed
toError(null).cause;           // => null

// Error.isError: Also for an Error from Another Context
// NOTE: vm creates one, like an iframe in a page. It has its own Error and TypeError.
const oForeign = vm.runInNewContext("new TypeError('from another context')");

oForeign instanceof Error;  // => false
Error.isError(oForeign);    // => true
oForeign.name;              // => TypeError

// Error.isError: Only for Real Errors
const oLooksLikeError = Object.create(Error.prototype);

oLooksLikeError instanceof Error;                          // => true
Error.isError(oLooksLikeError);                            // => false
Error.isError({ name: "Error", message: "save failed" });  // => false

// Trap: JSON Drops name, message, stack and cause
const oOrderError = Object.assign(new Error("Order not saved", { cause: oReason }), { OrderID: "4711" });

JSON.stringify(oReason);      // => {}
JSON.stringify(oOrderError);  // => {"OrderID":"4711"}

// Answer: Name the Fields That a Log Entry May Contain
// NOTE: { ...oError } would also copy a password that somebody attached to the error. A cause that is no error can be
// any object, so only its type is logged. The limit also ends a chain that leads back to itself.
const LOG_FIELDS = ["OrderID"];
const MAX_CAUSES = 3;

function toLogEntry(oError, iDepth = 0) {
    const oEntry = { Name: oError.name, Message: oError.message };
    for (const sField of LOG_FIELDS) {
        if (Object.hasOwn(oError, sField)) oEntry[sField] = oError[sField];
    }
    if (Error.isError(oError.cause)) {
        oEntry.Cause = iDepth < MAX_CAUSES ? toLogEntry(oError.cause, iDepth + 1) : "more causes";
    } else if (oError.cause !== undefined) {
        oEntry.Cause = `not an error: ${typeof oError.cause}`;
    }
    return oEntry;
}
JSON.stringify(toLogEntry(oOrderError));
// => Log Entry
/*
{"Name":"Error","Message":"Order not saved","OrderID":"4711","Cause":{"Name":"Error","Message":"Disk is full"}}
*/

// Log Entry: Another Field Does Not Appear
const oLoginError = Object.assign(new Error("Login failed"), { OrderID: "4711", Password: "secret" });

Object.keys({ ...oLoginError });       // => ["OrderID", "Password"]
Object.keys(toLogEntry(oLoginError));  // => ["Name", "Message", "OrderID"]

// Log Entry: A Chain of Causes That Never Ends
const oFirstError = new Error("A");
const oSecondError = new Error("B", { cause: oFirstError });
oFirstError.cause = oSecondError;

JSON.stringify(toLogEntry(oFirstError)).match(/"Message":"."|more causes/g).length;  // => 5 (four errors, then the end)

// Trap: A Copy Loses the Class, Its Name and Own Properties
// NOTE: postMessage() to a worker copies in the same way.
class OrderError extends Error {
    static { this.prototype.name = "OrderError"; }
    OrderID = "4711";
}
const oCopy = structuredClone(new OrderError("Order not saved", { cause: oReason }));

[oCopy.name, oCopy.message];                            // => ["Error", "Order not saved"]
[oCopy instanceof OrderError, oCopy instanceof Error];  // => [false, true]
oCopy.OrderID;                                          // => undefined
oCopy.cause.message;                                    // => Disk is full (others may lose it)

// Stack: Let It Start at the Caller, Not in the Helper
// NOTE: stack and captureStackTrace are not in ECMAScript. The web-features data (3.51.0) has no entry for
// captureStackTrace, so there is no Baseline for it. The text of a stack differs from engine to engine.
const getFirstFunction = (oError) => /^\s+at (\S+)/m.exec(oError.stack)[1];

function assertText(xValue) {
    if (typeof xValue !== "string") throw new TypeError("A text is needed");
}
function assertTextShort(xValue) {
    if (typeof xValue === "string") return;
    const oError = new TypeError("A text is needed");
    Error.captureStackTrace?.(oError, assertTextShort);
    throw oError;
}
function saveName(xName, check) {
    check(xName);
}
getFirstFunction(getError(() => saveName(5, assertText)));       // => assertText
getFirstFunction(getError(() => saveName(5, assertTextShort)));  // => saveName
