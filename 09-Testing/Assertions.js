import assert from "node:assert/strict";
import looseAssert from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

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

// Helper: Say If an Assertion Passes
function check(callAssert) {
    try {
        callAssert();
        return "passes";
    } catch (oError) {
        return oError.code === "ERR_ASSERTION" ? "fails" : oError.code ?? `${oError.name}: ${oError.message}`;
    }
}

// Trap: node:assert Compares w/ ==, node:assert/strict w/ Object.is()
// NOTE: A form field gives the text "12". The loose test is green, and 12 + 1 gives "121" later.
const getAmount = () => "12";
check(() => looseAssert.equal(getAmount(), 12));                  // => passes
check(() => assert.equal(getAmount(), 12));                       // => fails
check(() => looseAssert.equal(null, undefined));                  // => passes
check(() => looseAssert.deepEqual({ Paid: 1 }, { Paid: true }));  // => passes
check(() => assert.deepEqual({ Paid: 1 }, { Paid: true }));       // => fails

// equal: The Same Object, deepEqual: The Same Content
check(() => assert.equal({ ID: 1 }, { ID: 1 }));                                // => fails
check(() => assert.deepEqual({ ID: 1, Name: "Pen" }, { Name: "Pen", ID: 1 }));  // => passes
check(() => assert.deepEqual([1, 2], [2, 1]));                                  // => fails
check(() => assert.deepEqual(new Set([1, 2]), new Set([2, 1])));                // => passes

// NaN and -0: As Object.is() Sees Them
check(() => assert.equal(NaN, NaN));       // => passes
check(() => assert.equal(-0, 0));          // => fails
check(() => assert.deepEqual([-0], [0]));  // => fails

// Field w/ undefined: Not the Same as a Missing Field
check(() => assert.deepEqual({ ID: 1, Name: undefined }, { ID: 1 }));  // => fails

// Prototype: A Class Instance Is Not a Plain Object
class Product {
    constructor(iID) {
        this.ID = iID;
    }
}
check(() => assert.deepEqual(new Product(1), { ID: 1 }));                                 // => fails
check(() => assert.deepEqual({ ...new Product(1) }, { ID: 1 }));                          // => passes
check(() => assert.deepEqual(Object.assign(Object.create(null), { ID: 1 }), { ID: 1 }));  // => fails

// partialDeepStrictEqual: Only the Fields That Matter for This Test
// NOTE: It does not compare prototypes.
const oOrder = { ID: 7, Status: "paid", CreatedAt: Date.now(), Items: ["pen", "ink", "cap"] };
check(() => assert.partialDeepStrictEqual(oOrder, { Status: "paid" }));         // => passes
check(() => assert.partialDeepStrictEqual(oOrder, { Items: ["pen", "cap"] }));  // => passes
check(() => assert.partialDeepStrictEqual(oOrder, { Items: ["cap", "pen"] }));  // => fails
check(() => assert.partialDeepStrictEqual(new Product(1), { ID: 1 }));          // => passes

// Trap: An Empty Expectation Fits Every Object
check(() => assert.partialDeepStrictEqual(oOrder, {}));             // => passes
check(() => assert.partialDeepStrictEqual(oOrder, { Items: [] }));  // => passes

// throws: Check the Error, Not Only That There Is One
const parseAmount = (sAmount) => {
    if (!/^\d+$/.test(sAmount)) throw new RangeError(`Not an amount: ${sAmount}`);
    return Number(sAmount);
};
check(() => assert.throws(() => parseAmount("x"), { name: "RangeError", message: /^Not an/ }));  // => passes
check(() => assert.throws(() => parseAmount("x"), TypeError));                                   // => fails
check(() => assert.throws(() => parseAmount("12"), RangeError));                                 // => fails

// Trap: w/out a Check, a Typing Error in the Test Also Counts
check(() => assert.throws(() => parseAmuont("x")));  // => passes

// Trap: A Text as Second Argument Is Only the Message, Not a Check
check(() => assert.throws(() => parseAmount("x"), "Amount is missing"));  // => passes
check(() => assert.throws(() => parseAmount("x"), "Not an amount: x"));   // => ERR_AMBIGUOUS_ARGUMENT

// Trap: Call Instead of Function, the Error Comes before assert.throws()
check(() => assert.throws(parseAmount("x"), RangeError));  // => RangeError: Not an amount: x

// rejects: The Same Check for a Promise
const loadOrder = async (iID) => {
    if (iID < 1) throw new RangeError("ID starts at 1");
    return { ID: iID };
};
await assert.rejects(loadOrder(0), { name: "RangeError", message: "ID starts at 1" });  // => undefined

// Trap: rejects w/out await, the Test Itself Is Green
// NOTE: The error comes after the test and is reported for the file. With await the test is red.
const sLoad = `const loadOrder = async () => ({ ID: 1 });`;
runTests(`${sLoad} test("refuses 0", () => { assert.rejects(loadOrder(0)); });`);
// => ok: refuses 0, not ok: cart.test.js, exit code 1
runTests(`${sLoad} test("refuses 0", async () => { await assert.rejects(loadOrder(0)); });`);
// => not ok: refuses 0, exit code 1

// match: A Text w/ a Part That Changes
check(() => assert.match("Order 4711 saved", /^Order \d+ saved$/));  // => passes
check(() => assert.match(4711, /4711/));                             // => fails (a number is not a text)

// Own Message: It Names the Case, and the Values Stay in the Message
function getMessage(callAssert) {
    try {
        callAssert();
        return "";
    } catch (oError) {
        return oError.message.replace(/\s+/g, " ").trim();
    }
}
const isLeapYear = (iYear) => iYear % 4 === 0;  // wrong for 1900
getMessage(() => assert.equal(isLeapYear(1900), false));
// => Expected values to be strictly equal: true !== false
getMessage(() => assert.equal(isLeapYear(1900), false, "year 1900"));
// => year 1900 true !== false

// ok: Without an Own Message It Names Only the Expression, Not the Value
const iStock = 3;
getMessage(() => assert.ok(iStock > 5, `stock is ${iStock}`));  // => stock is 3

// Snapshot: The Expected Value Is in a File Next to the Test
const sSnapshotTest = `test("order", (t) => t.assert.snapshot({ Sum: 12 }));`;
const getSnapshotFile = (iSum) => `exports[\`order 1\`] = \`\n{\n  "Sum": ${iSum}\n}\n\`;\n`;
const getFiles = (iSum) => ({ "cart.test.js": sSnapshotTest, "cart.test.js.snapshot": getSnapshotFile(iSum) });
runTests(getFiles(12));  // => ok: order, exit code 0
runTests(getFiles(10));  // => not ok: order, exit code 1

// Snapshot w/out a File: The First Run Fails, the Update Flag Writes the File
runTests(sSnapshotTest);                             // => not ok: order, exit code 1
runTests(sSnapshotTest, "--test-update-snapshots");  // => ok: order, exit code 0

// Trap: The Update Flag Accepts Everything, Also a Wrong Sum
// NOTE: 10 was right, the code now gives 12. After the update the error is the expected value. A snapshot proves
//       something only if a person reads its change.
runTests(getFiles(10), "--test-update-snapshots");  // => ok: order, exit code 0

// More: ./NodeTest.js for the runner
