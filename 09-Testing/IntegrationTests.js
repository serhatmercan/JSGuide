// VERSION-DEPENDENT: await test() that waits, Node.js 24.3+; node:sqlite, release candidate (stability 1.2)

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

// Code under Test: A Client That Says What Went Wrong
async function loadOrder(sBaseURL, iID, iLimit = 10_000) {
    const oResponse = await fetch(`${sBaseURL}/orders/${iID}`, { signal: AbortSignal.timeout(iLimit) });
    if (!oResponse.ok) throw new Error(`HTTP ${oResponse.status}`);
    try {
        return await oResponse.json();
    } catch (oError) {
        if (oError.name === "TimeoutError") throw oError;
        throw new Error("answer is not JSON", { cause: oError });
    }
}

// Helper: An Own Server for One Test, on a Free Port
// NOTE: Port 0 lets the system choose. closeAllConnections() also ends requests that never got an answer.
async function startServer(t, handleRequest) {
    const oServer = http.createServer(handleRequest).listen(0, "127.0.0.1");
    t.after(() => {
        oServer.closeAllConnections();
        return new Promise((resolve) => oServer.close(resolve));
    });
    await once(oServer, "listening");
    return `http://127.0.0.1:${oServer.address().port}`;
}

// Real fetch and Real Server: Address, Method and Headers Are Checked, Too
await test("loads an order", async (t) => {
    const aRequests = [];
    const sURL = await startServer(t, (oRequest, oResponse) => {
        aRequests.push(`${oRequest.method} ${oRequest.url}`);
        oResponse.setHeader("Content-Type", "application/json");
        oResponse.end(`{ "ID": 7 }`);
    });
    await loadOrder(sURL, 7);  // => { ID: 7 }
    aRequests;                 // => ["GET /orders/7"]
});

// Wrong Answers on Purpose: What Does the Client Do?
await test("reports each kind of failure", async (t) => {
    const sURL = await startServer(t, (oRequest, oResponse) => {
        if (oRequest.url === "/orders/1") oResponse.writeHead(500).end("<h1>Error</h1>");
        if (oRequest.url === "/orders/2") oResponse.end(`{ "ID": `);
        // /orders/3 never gets an answer
    });
    const getError = (oPromise) => oPromise.then(() => "no error", (oError) => oError);
    (await getError(loadOrder(sURL, 1))).message;   // => HTTP 500
    (await getError(loadOrder(sURL, 2))).message;   // => answer is not JSON
    (await getError(loadOrder(sURL, 3, 50))).name;  // => TimeoutError
});

// Guard: A Request to a Foreign Address Fails at Once
// NOTE: It sees only the first address of a fetch(). A redirect to another host goes past it, and so does a library
//       that uses node:http or node:net.
function guardNetwork(t) {
    const fetchReal = globalThis.fetch;
    t.mock.method(globalThis, "fetch", async (xInput, oOptions) => {
        const { hostname: sHost } = new URL(xInput instanceof Request ? xInput.url : xInput);
        if (sHost !== "127.0.0.1") throw new Error(`no network in a test: ${sHost}`);
        return fetchReal(xInput, oOptions);
    });
}
await test("does not leave the computer", async (t) => {
    guardNetwork(t);
    const sURL = await startServer(t, (oRequest, oResponse) => oResponse.end("{}"));
    await loadOrder(sURL, 7);  // => {}
    const oError = await loadOrder("https://shop.example", 7).catch((oReason) => oReason);
    oError.message;  // => no network in a test: shop.example
});

// Folder: A New One for Each Test, Removed Also after a Failure
function createFolder(t) {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    t.after(() => rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 }));
    return sFolder;
}
let sUsedFolder;
await test("writes the report", (t) => {
    sUsedFolder = createFolder(t);
    const sFile = path.join(sUsedFolder, "report.txt");
    writeFileSync(sFile, "12 orders");
    readFileSync(sFile, "utf8");  // => 12 orders
});
existsSync(sUsedFolder);  // => false

// Test Data: A Function w/ Default Values, So a Test Names Only What Matters
const createOrder = (oChanges = {}) => ({ ID: 1, Customer: "Anna", Status: "open", Sum: 10, ...oChanges });
const canCancel = ({ Status: sStatus }) => sStatus === "open";
canCancel(createOrder());                    // => true
canCancel(createOrder({ Status: "paid" }));  // => false

// Database in Memory: New and Empty for Each Test
// NOTE: It does not show: locks between processes ("database is locked"), a file that is full or missing, data that
//       must survive a restart, and an old table layout. If the real database is another product, it also has other
//       types and other SQL. Keep some tests with the real one.
function createDatabase(t) {
    const oDatabase = new DatabaseSync(":memory:");
    t.after(() => oDatabase.close());
    oDatabase.exec("CREATE TABLE Orders (ID INTEGER PRIMARY KEY, Customer TEXT, Status TEXT, Sum INTEGER) STRICT");
    return oDatabase;
}
const insertOrder = (oDatabase, { ID: iID, Customer: sCustomer, Status: sStatus, Sum: iSum }) =>
    oDatabase.prepare("INSERT INTO Orders VALUES (?, ?, ?, ?)").run(iID, sCustomer, sStatus, iSum);
const getOpenSum = (oDatabase) =>
    oDatabase.prepare("SELECT total(Sum) AS Sum FROM Orders WHERE Status = 'open'").get().Sum;
await test("adds up the open orders", (t) => {
    const oDatabase = createDatabase(t);
    insertOrder(oDatabase, createOrder({ ID: 1, Sum: 10 }));
    insertOrder(oDatabase, createOrder({ ID: 2, Sum: 5 }));
    insertOrder(oDatabase, createOrder({ ID: 3, Status: "paid" }));
    getOpenSum(oDatabase);  // => 15
});

// Rollback: One Database for All Tests, and Each Test Undoes Its Changes
// NOTE: Worth it when creating the database is slow, for example with many tables.
const countOrders = (oDatabase) => oDatabase.prepare("SELECT count(*) AS Count FROM Orders").get().Count;
await test("orders", async (t) => {
    const oDatabase = createDatabase(t);
    t.beforeEach(() => oDatabase.exec("BEGIN"));
    t.afterEach(() => oDatabase.exec("ROLLBACK"));
    await t.test("saves one", () => {
        insertOrder(oDatabase, createOrder());
        countOrders(oDatabase);  // => 1
    });
    await t.test("starts empty again", () => {
        countOrders(oDatabase);  // => 0
    });
});

// Trap: The Code Has a Transaction of Its Own
// NOTE: BEGIN inside a transaction is an error. Worse is a COMMIT alone: it ends the transaction of the test, and the
//       row stays for the next test.
await test("a commit in the code", (t) => {
    const oDatabase = createDatabase(t);
    oDatabase.exec("BEGIN");  // the test
    assert.throws(() => oDatabase.exec("BEGIN"), /cannot start a transaction within a transaction/);
    insertOrder(oDatabase, createOrder());
    oDatabase.exec("COMMIT");  // the code
    assert.throws(() => oDatabase.exec("ROLLBACK"), /no transaction is active/);
    countOrders(oDatabase);  // => 1
});

// Repair: SAVEPOINT Works Alone and Inside Another Transaction
function saveBoth(oDatabase, aOrders) {
    oDatabase.exec("SAVEPOINT SaveBoth");
    try {
        for (const oOrder of aOrders) insertOrder(oDatabase, oOrder);
    } catch (oError) {
        oDatabase.exec("ROLLBACK TO SaveBoth");
        throw oError;
    } finally {
        oDatabase.exec("RELEASE SaveBoth");
    }
}
await test("a savepoint in the code", (t) => {
    const oDatabase = createDatabase(t);
    oDatabase.exec("BEGIN");
    saveBoth(oDatabase, [createOrder({ ID: 1 }), createOrder({ ID: 2 })]);
    countOrders(oDatabase);  // => 2
    assert.throws(() => saveBoth(oDatabase, [createOrder({ ID: 3 }), createOrder({ ID: 1 })]), /UNIQUE/);
    countOrders(oDatabase);  // => 2
    oDatabase.exec("ROLLBACK");
    countOrders(oDatabase);  // => 0
});

// Real Program: Start It, Read Its Port, Ask It, Stop It
// NOTE: Wait for its line, not for a fixed time. The limit is only a safeguard.
// NOTE: On Windows kill() is a hard stop, and the program cannot clean up. Elsewhere kill() sends SIGTERM, which the
//       program can handle. So test a clean end on the system where it runs.
const sProgram = `
    import http from "node:http";
    const oServer = http.createServer((oRequest, oResponse) => oResponse.end('{ "ID": 7 }'));
    oServer.listen(0, "127.0.0.1", () => console.log("port " + oServer.address().port));
`;
await test("answers as a program", async (t) => {
    const sFile = path.join(createFolder(t), "server.mjs");
    writeFileSync(sFile, sProgram);
    const oProgram = spawn(process.execPath, [sFile], { env: {}, stdio: ["ignore", "pipe", "inherit"] });
    const oExit = once(oProgram, "exit");
    try {
        const oLines = readline.createInterface({ input: oProgram.stdout });
        const [sLine] = await once(oLines, "line", { signal: AbortSignal.timeout(20_000) });
        await loadOrder(`http://127.0.0.1:${sLine.replace("port ", "")}`, 7);  // => { ID: 7 }
    } finally {
        oProgram.kill();
        await oExit;  // => [null, "SIGTERM"]
    }
});

// More: Process.md in 06-Node for signals and a clean end
