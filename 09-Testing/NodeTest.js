// VERSION-DEPENDENT: await test() waits for the end, Node.js 24.3+; test.expectFailure(), Node.js 24.14

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, run, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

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

// Test: The Name Says the Rule, the Function Checks It
// NOTE: The value is undefined, also after a failure. The result is in the report and in the exit code.
const getPrice = (iSum) => (iSum >= 100 ? iSum * 0.9 : iSum);
await test("gives a discount from 100 on", () => {
    assert.equal(getPrice(100), 90);
});  // => undefined

// Exit Code: One Failed Test Is Enough for 1
runTests(`
    test("adds", () => assert.equal(1 + 1, 2));
    test("rounds", () => assert.equal(Math.round(1.4), 2));
`);  // => ok: adds, not ok: rounds, exit code 1

// Result as a Value: run() Reports Each Test as an Object
// NOTE: run() does not set the exit code after a failure. A script of your own has to do it.
async function getResults(sText) {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        const sFile = path.join(sFolder, "cart.test.mjs");
        writeFileSync(sFile, `import { test } from "node:test"; ${sText}`);
        const aResults = [];
        for await (const { type: sType, data: oData } of run({ files: [sFile] })) {
            if (sType === "test:pass" || sType === "test:fail") aResults.push([oData.name, sType === "test:pass"]);
        }
        return Object.fromEntries(aResults);
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
await getResults(`
    test("adds", () => {});
    test("rounds", () => { throw new Error("wrong"); });
`);                // => { adds: true, rounds: false }
process.exitCode;  // => undefined

// Hooks: Once Around the Suite, and Around Each Test
const aHooks = [];
await describe("cart", () => {
    before(() => aHooks.push("before"));
    beforeEach(() => aHooks.push("beforeEach"));
    afterEach(() => aHooks.push("afterEach"));
    after(() => aHooks.push("after"));
    test("adds", () => aHooks.push("adds"));
    test("removes", () => aHooks.push("removes"));
});
aHooks.join(", ");  // => before, beforeEach, adds, afterEach, beforeEach, removes, afterEach, after

// Hook That Fails: before() Stops the Whole Suite
runTests(`
    describe("cart", () => {
        before(() => { throw new Error("no database"); });
        test("adds", () => {});
        test("removes", () => {});
    });
`);  // => not ok: adds, not ok: removes, not ok: cart, exit code 1

// Hook That Fails: afterEach() Makes a Good Test Red
runTests(`
    describe("cart", () => {
        afterEach(() => { throw new Error("cannot delete the file"); });
        test("adds", () => assert.equal(1 + 1, 2));
    });
`);  // => not ok: adds, not ok: cart, exit code 1

// Subtest w/ await: The Next Line Waits
const aWithAwait = [];
await test("order with await", async (t) => {
    await t.test("saves", async () => {
        await wait(5);
        aWithAwait.push("saved");
    });
    aWithAwait.push("next line");
});
aWithAwait;  // => ["saved", "next line"]

// Trap: Subtest w/out await, the Next Line Is Earlier
// NOTE: The parent still waits for its subtests before it ends. In Node.js 24.0 to 24.2, t.test() gives no promise, and
//       both examples have this order.
const aWithoutAwait = [];
await test("order without await", (t) => {
    t.test("saves", async () => {
        await wait(5);
        aWithoutAwait.push("saved");
    });
    aWithoutAwait.push("next line");
});
aWithoutAwait;  // => ["next line", "saved"]

// Subtest That Fails: The Parent Fails, Too
runTests(`
    test("cart", async (t) => {
        await t.test("adds", () => {});
        await t.test("removes", () => assert.fail());
    });
`);  // => ok: adds, not ok: removes, not ok: cart, exit code 1

// Skip and Todo w/ a Reason: skip Does Not Run, todo Runs and May Fail
runTests(`
    test("prints", { skip: "no printer" }, () => assert.fail());
    test("rounds", { todo: "half a cent" }, () => assert.fail());
`);  // => ok: prints # SKIP no printer, not ok: rounds # TODO half a cent, exit code 0

// Trap: t.skip() Does Not End the Test, and a Failure Behind It Does Not Count
// NOTE: Write return t.skip("no printer").
runTests(`
    test("prints", (t) => {
        t.skip("no printer");
        assert.fail();
    });
`);  // => not ok: prints # SKIP no printer, exit code 0

// Trap: only Has No Effect w/out the Flag
const sOnly = `
    test.only("adds", () => {});
    test("removes", () => {});
`;
runTests(sOnly);                 // => ok: adds, ok: removes, exit code 0
runTests(sOnly, "--test-only");  // => ok: adds, exit code 0

// Name Filter: A Regular Expression for Tests and Suites
const sSuites = `
    describe("cart", () => {
        test("adds", () => {});
        test("removes", () => {});
    });
    test("price", () => {});
`;
runTests(sSuites, "--test-name-pattern=adds");   // => ok: adds, ok: cart, exit code 0
runTests(sSuites, "--test-name-pattern=^cart");  // => ok: adds, ok: removes, ok: cart, exit code 0
runTests(sSuites, "--test-skip-pattern=price");  // => ok: adds, ok: removes, ok: cart, exit code 0

// Trap: A Filter w/out a Match Is Green, Only the File Is Reported
runTests(sSuites, "--test-name-pattern=remvoes");  // => ok: cart.test.js, exit code 0

// Trap: A Search That Finds No File Is Green, Too
// NOTE: The default search and a pattern accept an empty result. Only the plain name of a missing file is an error.
const sOneTest = `test("adds", () => {});`;
runTests({ "cart.tests.js": sOneTest });   // => exit code 0 (the ending is .test.js)
runTests(sOneTest, "tests/**/*.test.js");  // => exit code 0
runTests(sOneTest, "price.test.js");       // => exit code 1

// Protection: A Reporter of Your Own Counts the Tests and Sets the Exit Code
// NOTE: A filter without a match reports one test, the file. So ask for the number that you expect, not only for
//       more than 0.
const oCounted = {
    "cart.test.js": `test("adds", () => {}); test("removes", () => {});`,
    "minimum.js": `
        export default async function* countTests(oEvents) {
            let iTests = 0;
            for await (const { type: sType, data: oData } of oEvents) {
                if (sType === "test:summary" && !oData.file) iTests = oData.counts.tests;
            }
            if (iTests >= 2) return;
            process.exitCode = 1;
            yield \`only \${iTests} tests\\n\`;
        }
    `
};
const aMinimum = [
    "--test-reporter-destination=stdout", "--test-reporter=./minimum.js", "--test-reporter-destination=stderr"
];
runTests(oCounted, ...aMinimum);                                 // => ok: adds, ok: removes, exit code 0
runTests(oCounted, ...aMinimum, "tests/**/*.test.js");           // => exit code 1
runTests(oCounted, ...aMinimum, "--test-name-pattern=remvoes");  // => ok: cart.test.js, exit code 1

// Shared State: Tests of One File See the Same Variables
runTests(`
    const aCart = [];
    test("adds", () => assert.equal(aCart.push("pen"), 1));
    test("starts empty", () => assert.equal(aCart.length, 0));
`);  // => ok: adds, not ok: starts empty, exit code 1

// Files: Each One Has Its Own Process, So globalThis Is Not Shared
const sCount = `
    globalThis.iFiles = (globalThis.iFiles ?? 0) + 1;
    test("is alone", () => assert.equal(globalThis.iFiles, 1));
`;
const oTwoFiles = { "cart.test.js": sCount, "price.test.js": sCount };
runTests(oTwoFiles);                           // => ok: is alone, ok: is alone, exit code 0
runTests(oTwoFiles, "--test-isolation=none");  // => not ok: is alone, not ok: is alone, exit code 1

// Test That Never Ends: Only a Time Limit Stops It
// NOTE: There is no limit by default. Without one this run did not end.
runTests(`
    test("loads", () => new Promise(() => {}));
    test("adds", () => {});
`, "--test-timeout=200");  // => not ok: loads, ok: adds, exit code 1

// Trap: A Time Limit Cannot Interrupt a Loop, and the Slow Test Passes
// NOTE: A loop that never ends is not stopped at all, and the run hangs. Then only a limit from outside helps, such as
//       the one of the pipeline.
runTests(`
    test("counts", { timeout: 20 }, () => {
        const iEnd = Date.now() + 200;
        while (Date.now() < iEnd);
    });
`);  // => ok: counts, exit code 0

// Trap: process.exit(0) in the Code Hides All Tests of the File
runTests(`
    test("imports", () => process.exit(0));
    test("rounds", () => assert.fail());
`);  // => ok: cart.test.js, exit code 0

// Known Bug: The Test Is Green as Long as the Bug Exists, and Red after the Repair
// NOTE: test.expectFailure() needs Node.js 24.14. Before, assert.throws() says nearly the same.
const getKnownBug = (sCheck) => (test.expectFailure
    ? `test.expectFailure("rounds half a cent", () => ${sCheck});`
    : `test("rounds half a cent", () => assert.throws(() => ${sCheck}));`);
const runKnownBug = (sCheck) => runTests(getKnownBug(sCheck)).replace(" # EXPECTED FAILURE", "");
runKnownBug(`assert.equal((1.005).toFixed(2), "1.01")`);  // => ok: rounds half a cent, exit code 0
runKnownBug(`assert.equal((1.5).toFixed(0), "2")`);       // => not ok: rounds half a cent, exit code 1

// More: ./Assertions.js for the comparisons
