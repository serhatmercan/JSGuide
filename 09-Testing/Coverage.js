import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Helper: Run Tests w/ Coverage and Return [lines, branches, functions] in Percent for Each File
// NOTE: env: {} keeps settings such as NODE_OPTIONS away from the second process.
function runCoverage(oFiles, ...aOptions) {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        writeFileSync(path.join(sFolder, "package.json"), `{ "type": "module" }`);
        for (const [sFile, sText] of Object.entries(oFiles)) writeFileSync(path.join(sFolder, sFile), sText);
        const oResult = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...aOptions], {
            cwd: sFolder, encoding: "utf8", env: {}, timeout: 10_000
        });
        if (oResult.error) throw oResult.error;
        const aRows = oResult.stdout.matchAll(/^# (.+?) *\| *([\d.]+) \| *([\d.]+) \| *([\d.]+) \|/gm);
        const aFiles = Array.from(aRows, ([, sFile, ...aPercent]) => [sFile, aPercent.map(Number)]);
        return { ...Object.fromEntries(aFiles), ExitCode: oResult.status };
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
const COVERAGE = "--experimental-test-coverage";

// Lines, Branches, Functions: Each Number Misses Something Else
const oProject = {
    "label.js": `export const getLabel = (bPaid) => (bPaid ? "paid" : "open");`,
    "price.js": `
        export function getPrice(iSum) {
            if (iSum >= 100) {
                return iSum * 0.9;
            }
            return iSum;
        }
    `,
    "date.js": `
        export const getYear = () => 2026;
        export const getMonth = () => 12;
    `,
    "refund.js": `export const getRefund = () => { throw new Error("not finished"); };`,
    "shop.test.js": `
        import { test } from "node:test";
        import { getYear } from "./date.js";
        import { getLabel } from "./label.js";
        import { getPrice } from "./price.js";
        test("runs a little of each file", () => {
            getLabel(true);
            getPrice(1);
            getYear();
        });
    `
};
const oReport = runCoverage(oProject, COVERAGE);
oReport["label.js"];  // => [100, 66.67, 100] (one line, but "open" never happened)
oReport["price.js"];  // => [75, 66.67, 100] (the discount never ran)
oReport["date.js"];   // => [100, 100, 50] (nobody calls getMonth)

// Trap: A File That No Test Imports Is Not in the Report
// NOTE: --test-coverage-include only filters the files that were loaded, so it does not help. From Node.js 24.23 on,
//       --test-coverage-include-all adds the others with 0 % of the lines.
oReport["refund.js"];                                                             // => undefined
runCoverage(oProject, COVERAGE, "--test-coverage-include=**/*.js")["refund.js"];  // => undefined

// Trap: A Pattern That Fits No Loaded File Gives 100 %
runCoverage(oProject, COVERAGE, "--test-coverage-include=refund.js");
// => { "all files": [100, 100, 100], ExitCode: 0 }

// Threshold: Below It, the Exit Code Is 1
runCoverage(oProject, COVERAGE, "--test-coverage-functions=90").ExitCode;  // => 1

// Trap: A Threshold w/out the Coverage Flag Does Nothing
runCoverage(oProject, "--test-coverage-functions=90");  // => { ExitCode: 0 }

// Trap: A Comment Takes Code Out of the Report, Also Code with an Error
// NOTE: Without the comment price.js has 66.67 % of the branches, see above. "disable" without a later "enable"
//       leaves out the rest of the file.
runCoverage({
    ...oProject,
    "price.js": `
        export function getPrice(iSum) {
            /* node:coverage ignore next 3 */
            if (iSum >= 100) {
                return iSum * 9;
            }
            return iSum;
        }
    `
}, COVERAGE)["price.js"];  // => [100, 100, 100]

// Trap: 100 % Everywhere, and No Test Can Fail
const sTotal = `
    export function getTotal(iSum) {
        if (iSum < 0) throw new RangeError("below 0");
        if (iSum >= 100) return iSum * 0.9;
        return iSum + 5;
    }
`;
runCoverage({
    "total.js": sTotal,
    "total.test.js": `
        import { test } from "node:test";
        import { getTotal } from "./total.js";
        test("calls everything", () => {
            getTotal(200);
            getTotal(50);
            try { getTotal(-1); } catch {}
        });
    `
}, COVERAGE)["total.js"];  // => [100, 100, 100]

// Test the Tests: Change the Code on Purpose, One Change at a Time, and List What No Test Notices
const oChanges = {
    "border of the discount": [">= 100", "> 100"],
    "border of the error": ["< 0", "<= 0"],
    "sign of the shipping": ["+ 5", "- 5"],
    "check removed": [`if (iSum < 0) throw new RangeError("below 0");`, ""]
};
async function findUnnoticed(runChecks) {
    const aUnnoticed = [];
    for (const [sName, [sOld, sNew]] of Object.entries(oChanges)) {
        assert.ok(sTotal.includes(sOld), sName);  // otherwise nothing is changed, and the list is wrong
        const { getTotal } = await import(`data:text/javascript,${encodeURIComponent(sTotal.replace(sOld, sNew))}`);
        try {
            runChecks(getTotal);
            aUnnoticed.push(sName);
        } catch {
            // a test has noticed the change
        }
    }
    return aUnnoticed;
}

// Without Assertions: Nothing Is Noticed
await findUnnoticed((getTotal) => {
    getTotal(200);
    getTotal(50);
    try { getTotal(-1); } catch { /* as in the test above */ }
});  // => ["border of the discount", "border of the error", "sign of the shipping", "check removed"]

// With Assertions, Still 100 % Coverage: Both Borders Are Open
const checkMiddle = (getTotal) => {
    assert.equal(getTotal(200), 180);
    assert.equal(getTotal(50), 55);
    assert.throws(() => getTotal(-1), RangeError);
};
await findUnnoticed(checkMiddle);  // => ["border of the discount", "border of the error"]

// With the Borders: Every Change Is Noticed
await findUnnoticed((getTotal) => {
    checkMiddle(getTotal);
    assert.equal(getTotal(100), 90);
    assert.equal(getTotal(0), 5);
});  // => []
