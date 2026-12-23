import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Untrusted Data: Two Ways to Reach Object.prototype
const sProto = `{ "__proto__": { "IsAdmin": true } }`;
const sConstructor = `{ "constructor": { "prototype": { "IsAdmin": true } } }`;

// Helper: Merge into an Object, Then Ask a Different, New Object
// NOTE: The finally block repairs Object.prototype, because the change is visible in the whole process.
function isPolluted(merge, sJSON) {
    try {
        merge({}, JSON.parse(sJSON));
        return ({}).IsAdmin === true;
    } catch (oError) {
        return oError.message;
    } finally {
        delete Object.prototype.IsAdmin;
    }
}

const isObject = (xValue) => typeof xValue === "object" && xValue !== null;

// Unsafe Merge: oTarget["__proto__"] Is Object.prototype
function mergeUnsafe(oTarget, oSource) {
    for (const sKey of Object.keys(oSource)) {
        if (isObject(oSource[sKey])) {
            oTarget[sKey] ??= {};
            mergeUnsafe(oTarget[sKey], oSource[sKey]);
        } else {
            oTarget[sKey] = oSource[sKey];
        }
    }
    return oTarget;
}
isPolluted(mergeUnsafe, sProto);  // => true

// Half a Fix: "__proto__" Blocked, "constructor" Forgotten
function mergeHalfFixed(oTarget, oSource) {
    for (const sKey of Object.keys(oSource).filter((sName) => sName !== "__proto__")) {
        if (isObject(oSource[sKey])) {
            oTarget[sKey] ??= {};
            mergeHalfFixed(oTarget[sKey], oSource[sKey]);
        } else {
            oTarget[sKey] = oSource[sKey];
        }
    }
    return oTarget;
}
isPolluted(mergeHalfFixed, sProto);        // => false
isPolluted(mergeHalfFixed, sConstructor);  // => true

// Safe Merge: Go Down Only into Own Properties, and Define Instead of Assign
function mergeSafe(oTarget, oSource) {
    for (const [sKey, xValue] of Object.entries(oSource)) {
        const xOld = Object.hasOwn(oTarget, sKey) ? oTarget[sKey] : undefined;
        const xNew = isObject(xValue) && !Array.isArray(xValue) ? mergeSafe(isObject(xOld) ? xOld : {}, xValue) : xValue;
        Object.defineProperty(oTarget, sKey, { value: xNew, writable: true, enumerable: true, configurable: true });
    }
    return oTarget;
}
isPolluted(mergeSafe, sProto);        // => false
isPolluted(mergeSafe, sConstructor);  // => false
mergeSafe({ Page: { Size: 10, Sort: "ID" } }, { Page: { Size: 50 } });  // => { Page: { Size: 50, Sort: "ID" } }

// Allowed Keys: Read Only What You Expect, and Only Own Properties
function readSettings(oInput) {
    const oSettings = { Language: "en", PageSize: 10 };
    for (const sKey of Object.keys(oSettings)) {
        if (Object.hasOwn(oInput, sKey)) {
            oSettings[sKey] = oInput[sKey];
        }
    }
    if (typeof oSettings.Language !== "string" || !Number.isInteger(oSettings.PageSize)) {
        throw new TypeError("Invalid settings");
    }
    return oSettings;
}
readSettings(JSON.parse(`{ "Language": "de", "__proto__": { "IsAdmin": true } }`));  // => { Language: "de", PageSize: 10 }

// Default Value: Destructuring Takes the Polluted Value, readSettings Does Not
function readPageSizes() {
    Object.prototype.PageSize = 1000;  // simulates pollution by some other code
    try {
        const { PageSize = 10 } = {};
        return [PageSize, readSettings({}).PageSize];
    } finally {
        delete Object.prototype.PageSize;
    }
}
readPageSizes();  // => [1000, 10]

// JSON.parse: "__proto__" Is a Normal Own Property
Object.keys(JSON.parse(sProto));                        // => ["__proto__"]
JSON.parse(sProto).IsAdmin;                             // => undefined

// Object.assign: Changes the Prototype of This One Object, Spread Does Not
Object.assign({}, JSON.parse(sProto)).IsAdmin;          // => true
({ ...JSON.parse(sProto) }).IsAdmin;                    // => undefined

// JSON.parse: Remove the Key While Reading
const dropProto = (sKey, xValue) => (sKey === "__proto__" ? undefined : xValue);
Object.keys(JSON.parse(sProto, dropProto));             // => []

// Paths: The Same Problem with a List of Keys
function setPath(oTarget, sPath, xValue) {
    const aKeys = sPath.split(".");
    let oCurrent = oTarget;
    aKeys.forEach((sKey, iIndex) => {
        if (!Object.hasOwn(oCurrent, sKey)) {
            throw new RangeError(`Unknown key: ${sKey}`);
        }
        if (iIndex === aKeys.length - 1) {
            oCurrent[sKey] = xValue;
        } else {
            oCurrent = oCurrent[sKey];
        }
    });
    return oTarget;
}
setPath({ Page: { Size: 10 } }, "Page.Size", 20);  // => { Page: { Size: 20 } }
isPolluted((oTarget) => setPath(oTarget, "constructor.prototype.IsAdmin", true), "{}");  // => Unknown key: constructor

// Lookup Table: An Object Has More Keys Than You Wrote
const oPrices = { Pen: 2 };
const mPrices = new Map([["Pen", 2]]);
const oPlainPrices = Object.assign(Object.create(null), { Pen: 2 });

typeof oPrices["constructor"];         // => function
typeof mPrices.get("constructor");     // => undefined
typeof oPlainPrices["constructor"];    // => undefined
Object.hasOwn(oPrices, "constructor"); // => false

// Reading: A Missing Property Falls Back to the Prototype
function readFlags() {
    Object.prototype.IsAdmin = true;  // simulates pollution by some other code
    try {
        const oUser = { Name: "Ann" };
        const oSafeUser = { __proto__: null, Name: "Ann" };
        return [Boolean(oUser.IsAdmin), Object.hasOwn(oUser, "IsAdmin"), Boolean(oSafeUser.IsAdmin)];
    } finally {
        delete Object.prototype.IsAdmin;
    }
}
readFlags();  // => [true, false, false]

// Helper: Run Code in a New Node.js Process, Because the Next Settings Affect Everything
async function runNode(sCode, ...aFlags) {
    const { stdout } = await promisify(execFile)(process.execPath, [...aFlags, "--print", sCode]);
    return stdout.trim();
}

// --disable-proto: Closes "__proto__", Not "constructor"
runNode(`({}).__proto__`, "--disable-proto=delete");                                  // => undefined
runNode(`({})["constructor"]["prototype"] === Object.prototype`, "--disable-proto=delete");  // => true

// Object.freeze: Nobody Can Add to Object.prototype
// NOTE: Without strict mode the failed assignment is silent.
const sFreeze = `"use strict"; Object.freeze(Object.prototype); try { CODE; "changed" } catch (oError) { oError.name }`;
runNode(sFreeze.replace("CODE", `({}).__proto__.IsAdmin = true`));         // => TypeError

// Object.freeze: The Price, an Own toString Can No Longer Be Assigned
runNode(sFreeze.replace("CODE", `({}).toString = () => "Ann"`));           // => TypeError
runNode(sFreeze.replace("CODE", `({ toString() { return "Ann"; } })`));    // => changed (defined, not assigned)
