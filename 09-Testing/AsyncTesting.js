// VERSION-DEPENDENT: await test() that waits for the end, Node.js 24.3+

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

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

// Trap: Forgotten await, a Promise Is Always True
const isPaid = async (iID) => iID === 1;
Boolean(isPaid(2));        // => true
Boolean(await isPaid(2));  // => false

// Trap: An Assertion in a Callback That Never Runs, and t.plan() That Notices It
// NOTE: The event is named "paid", both tests listen for "payed". The plan counts only t.assert, not assert.
runTests(`
    import { EventEmitter } from "node:events";
    test("without a plan", (t) => {
        const oOrder = new EventEmitter();
        oOrder.on("payed", (iSum) => t.assert.equal(iSum, 12));
        oOrder.emit("paid", 10);
    });
    test("with a plan", (t) => {
        t.plan(1);
        const oOrder = new EventEmitter();
        oOrder.on("payed", (iSum) => t.assert.equal(iSum, 12));
        oOrder.emit("paid", 10);
    });
`);  // => ok: without a plan, not ok: with a plan, exit code 1

// Event: Listen First, Then Act, Then Wait
await test("reports the payment", async (t) => {
    const oOrder = new EventEmitter();
    const oPaid = once(oOrder, "paid", { signal: t.signal });
    oOrder.emit("paid", 12);
    await oPaid;  // => [12]
});

// Event That Never Comes: once() w/ a Time Limit
await test("gives up", async () => {
    const oController = new AbortController();
    const oTimer = setTimeout(() => oController.abort(new Error("no payment in 20 ms")), 20);
    const oError = await once(new EventEmitter(), "paid", { signal: oController.signal }).catch((oReason) => oReason);
    clearTimeout(oTimer);
    oError.name;           // => AbortError
    oError.cause.message;  // => no payment in 20 ms
});

// t.waitFor: Asks Again until the Check Passes, Instead of a Fixed Wait
// NOTE: By default it asks every 50 ms for 1 second. A fixed wait is too short on a slow computer and too long on a
//       fast one.
await test("sees the row", async (t) => {
    const aRows = [];
    setTimeout(() => aRows.push("pen"), 20);
    await t.waitFor(() => {
        assert.equal(aRows.length, 1);
        return aRows[0];
    }, { interval: 5, timeout: 5000 });  // => pen
});

// t.signal: Is Aborted When the Test Ends, So Work That Still Runs Can Stop
let oSignal;
await test("starts some work", (t) => {
    oSignal = t.signal;
    oSignal.aborted;  // => false
});
oSignal.aborted;  // => true

// Cancellation: Check the Error, and That Nothing Goes On
async function saveAll(aRows, saveRow, oAbortSignal) {
    for (const sRow of aRows) {
        oAbortSignal.throwIfAborted();
        await saveRow(sRow);
    }
}
await test("stops after the first row", async (t) => {
    const oController = new AbortController();
    const saveRow = t.mock.fn(async () => oController.abort());
    await assert.rejects(saveAll(["pen", "ink", "cap"], saveRow, oController.signal), { name: "AbortError" });
    saveRow.mock.callCount();  // => 1
});

// Clock and Promises: After tick() the Code behind await Has Not Run Yet
async function loadWithPause(load) {
    try {
        return await load();
    } catch {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        return load();
    }
}
const runPromises = () => new Promise((resolve) => setImmediate(resolve));  // real, only setTimeout is mocked
await test("tries again after a second", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const load = t.mock.fn(async () => "order");
    load.mock.mockImplementationOnce(async () => { throw new Error("busy"); });
    const oResult = loadWithPause(load);
    await runPromises();         // now the timer is set
    t.mock.timers.tick(1000);
    load.mock.callCount();       // => 1
    await runPromises();
    load.mock.callCount();       // => 2
    await oResult;               // => order
});

// Order w/out Sleeping: The Test Decides Which Answer Comes First
function createSearch(load) {
    const oSearch = { Result: null };
    let iLast = 0;
    oSearch.find = async (sText) => {
        const iOwn = iLast += 1;
        const sResult = await load(sText);
        if (iOwn === iLast) oSearch.Result = sResult;  // an old answer must not win
    };
    return oSearch;
}
await test("the last question wins", async () => {
    const oAnswers = { p: Promise.withResolvers(), pen: Promise.withResolvers() };
    const oSearch = createSearch((sText) => oAnswers[sText].promise);
    const aRuns = [oSearch.find("p"), oSearch.find("pen")];
    oAnswers.pen.resolve("pens");
    oAnswers.p.resolve("all with p");  // the first question is answered last
    await Promise.all(aRuns);
    oSearch.Result;  // => pens
});

// Open Server: What Keeps the Process Alive
// NOTE: With an open server or interval the test is green, but node --test does not end, also not with --test-timeout:
//       the test is already over. Print this list at the end of the file to find the reason.
const getOpen = () => process.getActiveResourcesInfo().filter((sName) => sName === "TCPServerWrap");
await test("closes its server", async (t) => {
    const oServer = http.createServer((oRequest, oResponse) => oResponse.end("ok"));
    t.after(() => new Promise((resolve) => oServer.close(resolve)));  // also runs when the test fails
    oServer.listen(0, "127.0.0.1");
    await once(oServer, "listening");
    getOpen();  // => ["TCPServerWrap"]
});
await test("no server is left", async (t) => {
    // the list is current only after some rounds of the event loop
    await t.waitFor(() => assert.deepEqual(getOpen(), []), { interval: 5, timeout: 5000 });
    getOpen();  // => []
});

// Trap: --test-force-exit Ends the Run, but Also Hides What Comes Later
const getLateError = (iDelay) => `
    test("saves", () => {
        setTimeout(() => { throw new Error("not saved"); }, ${iDelay});
    });
`;
runTests(getLateError(50));                         // => ok: saves, not ok: cart.test.js, exit code 1
runTests(getLateError(60_000), "--test-force-exit");  // => ok: saves, exit code 0
