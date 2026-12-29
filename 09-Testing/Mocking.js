// VERSION-DEPENDENT: mock.property(), and await test() that waits, Node.js 24.3+

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import * as oPathModule from "node:path";
import path from "node:path";
import { mock, test } from "node:test";
import timers, { setTimeout as setNamedTimeout } from "node:timers";

// Helper: Run Test Files in a Second Process and Return a Line for Each Test and the Exit Code
// NOTE: A test that must fail belongs there. In this file it would set the exit code of the whole example to 1.
//       env: {} keeps settings such as NODE_OPTIONS away from the second process.
function runTests(xFiles, ...aOptions) {
    const oFiles = typeof xFiles === "string" ? { "cart.test.js": xFiles } : xFiles;
    const sImports = `
        import { after, afterEach, before, beforeEach, describe, test } from "node:test";
        import assert from "node:assert/strict";
    `;
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        writeFileSync(path.join(sFolder, "package.json"), `{ "type": "module" }`);
        for (const [sFile, sText] of Object.entries(oFiles)) {
            writeFileSync(path.join(sFolder, sFile), sFile.endsWith(".test.js") ? sImports + sText : sText);
        }
        const oResult = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...aOptions], {
            cwd: sFolder, encoding: "utf8", env: {}, timeout: 10_000
        });
        if (oResult.error) throw oResult.error;
        const aTests = [...oResult.stdout.matchAll(/^ *(ok|not ok) \d+ - (.*)$/gm)];
        const aLines = aTests.map(([, sResult, sName]) => `${sResult}: ${sName}`);
        return [...aLines, `exit code ${oResult.status}`].join(", ");
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}

// Inject First: The Function Gets Its Helper, and a Test Gives an Own One
// NOTE: No tool is needed. Everything below is for code that does not let you in.
const loadRate = async () => (await fetch("https://api.example/rate")).json();
const convert = async (iAmount, getRate = loadRate) => iAmount * await getRate();
await convert(10, async () => 2);  // => 20

// mock.fn: A Function That Writes Down Its Calls
const getPrice = mock.fn((iCount, iPrice) => iCount * iPrice);
getPrice(3, 5);                      // => 15
getPrice.mock.callCount();           // => 1
getPrice.mock.calls[0].arguments;    // => [3, 5]
getPrice.mock.calls[0].result;       // => 15

// mock.fn w/ an Error: The Call Is Written Down, Too
const refuse = mock.fn(() => { throw new RangeError("not enough"); });
assert.throws(() => refuse(), RangeError);
refuse.mock.calls[0].error.message;  // => not enough

// mock.fn w/out an Implementation Gives undefined
mock.fn()(1);  // => undefined

// A Different Answer Once: The First Try Fails, the Second One Works
const loadOrder = mock.fn(() => "order");
loadOrder.mock.mockImplementationOnce(() => { throw new Error("busy"); });
const getWithRetry = (load) => {
    try {
        return load();
    } catch {
        return load();
    }
};
getWithRetry(loadOrder);     // => order
loadOrder.mock.callCount();  // => 2

// Trap: mock.method w/out an Implementation Still Runs the Original
const createStore = () => ({
    aRows: ["pen", "ink"],
    clear() {
        this.aRows.length = 0;
        return "cleared";
    }
});
const oSpiedStore = createStore();
mock.method(oSpiedStore, "clear");
oSpiedStore.clear();
oSpiedStore.aRows;  // => []

// mock.method w/ an Implementation Replaces It
const oStubbedStore = createStore();
mock.method(oStubbedStore, "clear", () => "nothing done");
oStubbedStore.clear();  // => nothing done
oStubbedStore.aRows;    // => ["pen", "ink"]

// A Method That Does Not Exist Is Refused
assert.throws(() => mock.method(createStore(), "claer"), { code: "ERR_INVALID_ARG_VALUE" });  // => undefined

// t.mock: Restored by Itself after the Test
const oShop = { getName: () => "real" };
await test("uses t.mock", (t) => {
    t.mock.method(oShop, "getName", () => "mocked");
    oShop.getName();  // => mocked
});
oShop.getName();  // => real

// Trap: The Global mock Stays until You Restore It
await test("uses the global mock", () => {
    mock.method(oShop, "getName", () => "mocked");
});
oShop.getName();  // => mocked
mock.restoreAll();
oShop.getName();  // => real

// Clock: tick() Moves the Timers and Date Together
await test("closes the shop at midnight", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: new Date("2026-12-31T23:59:59Z") });
    const closeShop = t.mock.fn();
    setTimeout(closeShop, 1000);
    t.mock.timers.tick(999);
    closeShop.mock.callCount();  // => 0
    t.mock.timers.tick(1);
    closeShop.mock.callCount();  // => 1
    new Date().toISOString();    // => 2027-01-01T00:00:00.000Z
});

// Trap: A Function Imported by Its Name Keeps the Real Clock
await test("moves only some of the timers", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const aCalls = [];
    setTimeout(() => aCalls.push("global"), 1000);
    timers.setTimeout(() => aCalls.push("timers.setTimeout"), 1000);
    const oRealTimer = setNamedTimeout(() => aCalls.push("named import"), 1000);
    t.mock.timers.tick(1000);
    clearTimeout(oRealTimer);
    aCalls;  // => ["global", "timers.setTimeout"]
});

// Trap: performance.now() Does Not Move
await test("measures nothing", (t) => {
    t.mock.timers.enable();
    const fStart = performance.now();
    t.mock.timers.tick(3_600_000);
    performance.now() - fStart < 3_600_000;  // => true
});

// Trap: One Large Step Does Not Run a Timer That Another Timer Sets
await test("needs two steps", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const aCalls = [];
    setTimeout(() => {
        aCalls.push("first");
        setTimeout(() => aCalls.push("second"), 100);
    }, 100);
    t.mock.timers.tick(200);
    aCalls.join(", ");  // => first
    t.mock.timers.tick(100);
    aCalls.join(", ");  // => first, second
});

// fetch: A New Response for Each Call
await test("loads the order twice", async (t) => {
    const mockFetch = t.mock.method(globalThis, "fetch", async () => Response.json({ ID: 7 }));
    const load = async () => (await fetch("https://api.example/orders/7")).json();
    await load();                          // => { ID: 7 }
    await load();                          // => { ID: 7 }
    mockFetch.mock.calls[0].arguments[0];  // => https://api.example/orders/7
});

// Trap: The Same Response Twice, but a Body Can Be Read Only Once
await test("reads one body twice", async (t) => {
    const oResponse = Response.json({ ID: 7 });
    t.mock.method(globalThis, "fetch", async () => oResponse);
    await (await fetch("https://api.example/orders/7")).json();
    await assert.rejects(async () => (await fetch("https://api.example/orders/7")).json(), TypeError);  // => undefined
});

// mock.property: A Setting for One Test
const oSettings = { Limit: 100 };
await test("uses a small limit", (t) => {
    t.mock.property(oSettings, "Limit", 2);
    oSettings.Limit;  // => 2
});
oSettings.Limit;  // => 100

// Trap: An Export of an ES Module Cannot Be Replaced
// NOTE: The importer sees a view that only the module itself can change. This also holds for modules of your own.
assert.throws(() => mock.method(oPathModule, "join"), /Cannot redefine property: join/);  // => undefined

// mock.module: The Whole Module, before It Is Imported
// NOTE: Needs a flag and is marked as early development. The option was namedExports first and is exports from
//       Node.js 24.15 on. The import() must come after the mock, a normal import runs too early.
runTests({
    "rate.js": `export const getRate = () => { throw new Error("no network in a test"); };`,
    "price.js": `
        import { getRate } from "./rate.js";
        export const getPrice = (iAmount) => iAmount * getRate();
    `,
    "cart.test.js": `
        const [iMajor, iMinor] = process.versions.node.split(".").map(Number);
        const sOption = iMajor > 24 || iMinor >= 15 ? "exports" : "namedExports";
        test("multiplies with the rate", async (t) => {
            t.mock.module("./rate.js", { [sOption]: { getRate: () => 2 } });
            const { getPrice } = await import("./price.js");
            assert.equal(getPrice(10), 20);
        });
    `
}, "--experimental-test-module-mocks");  // => ok: multiplies with the rate, exit code 0

// Fake and Real Part: The Same Checks for Both, So the Fake Cannot Drift Away
const createFakeStore = () => {
    const oRows = new Map();
    return { save: (sID, sText) => { oRows.set(sID, sText); }, load: (sID) => oRows.get(sID) ?? null };
};
const createFileStore = (sFolder) => {
    const getFile = (sID) => path.join(sFolder, `${sID}.txt`);
    return {
        save: (sID, sText) => writeFileSync(getFile(sID), sText),
        load: (sID) => (existsSync(getFile(sID)) ? readFileSync(getFile(sID), "utf8") : null)
    };
};
const checkStore = (oStore) => {
    oStore.save("7", "pen");
    oStore.save("7", "ink");
    return [oStore.load("7"), oStore.load("8")];
};
checkStore(createFakeStore());  // => ["ink", null]
const sStoreFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
try {
    checkStore(createFileStore(sStoreFolder));  // => ["ink", null]
} finally {
    rmSync(sStoreFolder, { recursive: true, force: true, maxRetries: 3 });
}
