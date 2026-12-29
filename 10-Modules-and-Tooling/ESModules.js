// VERSION-DEPENDENT: top-level await, ES2022, Baseline newly available (2026-09-14); import.meta.main, Node.js 24.2+

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Helper: Write Files into a New Folder, Run Node.js There, and Return What It Prints and Its Error
// NOTE: Without its own package.json the folder would follow the next one above it. env: {} keeps settings such as
//       NODE_OPTIONS away from the second process.
function runFiles(oFiles, ...aArguments) {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        for (const [sFile, sText] of Object.entries({ "package.json": `{ "type": "module" }`, ...oFiles })) {
            mkdirSync(path.dirname(path.join(sFolder, sFile)), { recursive: true });
            writeFileSync(path.join(sFolder, sFile), sText);
        }
        const oResult = spawnSync(process.execPath, aArguments.length ? aArguments : ["main.js"], {
            cwd: sFolder, encoding: "utf8", env: {}, timeout: 10_000
        });
        if (oResult.error) throw oResult.error;
        const aError = /^\w*Error(?: \[(\w+)\])?: .*$/m.exec(oResult.stderr);
        const sError = oResult.status === 0 ? "" : aError?.[1] ?? aError?.[0] ?? `exit code ${oResult.status}`;
        return [...oResult.stdout.split(/\r?\n/), sError].filter(Boolean).join(", ");
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}

// Live Binding: An Import Is a View of the Variable, Not a Copy
const sCounterFile = `
    export let iCount = 0;
    export const increase = () => { iCount += 1; };
`;
runFiles({
    "counter.js": sCounterFile,
    "main.js": `
        import * as oCounter from "./counter.js";
        import { iCount, increase } from "./counter.js";
        const { iCount: iCopy } = oCounter;  // this is a copy
        increase();
        console.log(iCount, iCopy);
    `
});  // => 1 0

// Only the File That Exports a Variable Can Assign It
runFiles({
    "counter.js": sCounterFile,
    "main.js": `
        import { iCount } from "./counter.js";
        iCount = 5;
    `
});  // => TypeError: Assignment to constant variable.

// Trap: export default Takes the Value of This Moment
runFiles({
    "price.js": `
        let iPrice = 10;
        export default iPrice;
        export { iPrice as iLivePrice };
        iPrice = 20;
    `,
    "main.js": `
        import iPrice, { iLivePrice } from "./price.js";
        console.log(iPrice, iLivePrice);
    `
});  // => 10 20

// Default Export: The Importer Chooses the Name, So a Wrong One Is Not Noticed
runFiles({
    "tax.js": `export default (iNet) => iNet * 0.2;`,
    "main.js": `
        import addTax from "./tax.js";
        console.log(addTax(100));
    `
});  // => 20

// A Missing Named Export Is Found Before Any Code Runs
runFiles({
    "price.js": `
        console.log("price.js runs");
        export const getPrice = () => 10;
    `,
    "main.js": `
        console.log("main.js runs");
        import { getPrise } from "./price.js";
    `
});  // => SyntaxError: The requested module './price.js' does not provide an export named 'getPrise'

// Order: Imports First, from Top to Bottom, Each File Once
runFiles({
    "price.js": `console.log("price");`,
    "cart.js": `import "./price.js"; console.log("cart");`,
    "page.js": `import "./price.js"; console.log("page");`,
    "main.js": `
        console.log("main");
        import "./cart.js";
        import "./page.js";
    `
});  // => price, cart, page, main

// Trap: A Line above the Import Runs Too Late
runFiles({
    "settings.js": `export const sMode = globalThis.MODE ?? "not set";`,
    "main.js": `
        globalThis.MODE = "test";
        import { sMode } from "./settings.js";
        console.log(sMode);
    `
});  // => not set

// A Function Instead of Work at Import: The Caller Decides When
runFiles({
    "settings.js": `export const readSettings = () => ({ Mode: globalThis.MODE ?? "not set" });`,
    "main.js": `
        import { readSettings } from "./settings.js";
        globalThis.MODE = "test";
        console.log(readSettings().Mode);
    `
});  // => test

// Cycle with const: The Other File Has Not Run Yet
runFiles({
    "main.js": `import "./order.js";`,
    "order.js": `
        import { sCustomer } from "./customer.js";
        export const sOrder = "order 11";
    `,
    "customer.js": `
        import { sOrder } from "./order.js";
        export const sCustomer = "customer of " + sOrder;
    `
});  // => ReferenceError: Cannot access 'sOrder' before initialization

// Cycle with Functions: Works, Because Function Declarations Are Ready Before Any Code Runs
// NOTE: It works only as long as getOrder() itself needs no const of its file.
runFiles({
    "main.js": `import "./order.js";`,
    "order.js": `
        import { sCustomer } from "./customer.js";
        export function getOrder() { return "order 11"; }
        console.log(sCustomer);
    `,
    "customer.js": `
        import { getOrder } from "./order.js";
        export const sCustomer = "customer of " + getOrder();
    `
});  // => customer of order 11

// Way out of a Cycle: What Both Files Need Moves into a Third One
runFiles({
    "main.js": `import "./order.js";`,
    "ids.js": `export const sOrder = "order 11";`,
    "order.js": `
        import { sCustomer } from "./customer.js";
        export { sOrder } from "./ids.js";
        console.log(sCustomer);
    `,
    "customer.js": `
        import { sOrder } from "./ids.js";
        export const sCustomer = "customer of " + sOrder;
    `
});  // => customer of order 11

// One Instance per Address: "?v=2" Is Another Address
runFiles({
    "money.js": `
        export class Money { }
        console.log("money.js runs");
    `,
    "main.js": `
        import { Money } from "./money.js";
        import { Money as SameMoney } from "./lib/../money.js";
        import { Money as OtherMoney } from "./money.js?v=2";
        console.log(SameMoney === Money, new OtherMoney() instanceof Money);
    `
});  // => money.js runs, money.js runs, true false

// The Ending Belongs to the Address: Nobody Tries ".js" or "index.js"
runFiles({
    "price.js": `export const iPrice = 10;`,
    "main.js": `import { iPrice } from "./price";`
});  // => ERR_MODULE_NOT_FOUND

// Barrel File: One Address for Many Files
// NOTE: export * leaves out the default export. And one name loads all files: here money.js runs for nothing.
runFiles({
    "money.js": `console.log("money.js runs"); export const iMoney = 1;`,
    "price.js": `console.log("price.js runs"); export const iPrice = 10; export default "price";`,
    "index.js": `
        export * from "./money.js";
        export * from "./price.js";
    `,
    "main.js": `
        import { iPrice } from "./index.js";
        console.log(Object.keys(await import("./index.js")).join(" "));
    `
});  // => money.js runs, price.js runs, iMoney iPrice

// Trap: The Same Name in Two Files of a Barrel Disappears without a Word
const oConflict = {
    "net.js": `export const format = () => "net"; export const iNet = 1;`,
    "gross.js": `export const format = () => "gross";`,
    "index.js": `
        export * from "./net.js";
        export * from "./gross.js";
    `
};
runFiles({
    ...oConflict,
    "main.js": `
        import * as oPrices from "./index.js";
        console.log(Object.keys(oPrices));
    `
});  // => [ 'iNet' ]
runFiles({
    ...oConflict,
    "main.js": `import { format } from "./index.js";`
});  // => SyntaxError: The requested module './index.js' contains conflicting star exports for name 'format'

// import() Can Fail: Try Again Later
runFiles({
    "main.js": `
        import { writeFileSync } from "node:fs";
        const load = () => import("./report.js").then(({ sReport }) => sReport, (oError) => oError.code);

        console.log(await load());
        writeFileSync("report.js", "export const sReport = 'report';");
        console.log(await load());
    `
});  // => ERR_MODULE_NOT_FOUND, report

// Trap: A Module That Has Thrown Never Runs Again
runFiles({
    "report.js": `
        console.log("report.js runs");
        throw new Error("no connection");
    `,
    "main.js": `
        const load = () => import("./report.js").catch((oError) => oError);
        console.log(await load() === await load());
    `
});  // => report.js runs, true

// A Name from Outside: Choose from a List, Never Build the Address
// NOTE: import() runs what it loads. More: ./Injection.md in 07-Security
runFiles({
    "csv.js": `export const write = () => "a;b";`,
    "json.js": `export const write = () => '["a","b"]';`,
    "main.js": `
        const mFormats = new Map([
            ["csv", () => import("./csv.js")],
            ["json", () => import("./json.js")]
        ]);
        async function writeReport(sFormat) {
            const load = mFormats.get(sFormat);
            if (!load) return "unknown format";
            return (await load()).write();
        }
        console.log(await writeReport("csv"));
        console.log(await writeReport("../../secret"));
    `
});  // => a;b, unknown format

// import.meta: Where Am I?
// NOTE: In a page only url and resolve() exist.
const oMeta = import.meta;
path.basename(oMeta.filename);                                              // => "ESModules.js"
path.basename(oMeta.dirname);                                               // => "10-Modules-and-Tooling"
oMeta.url.startsWith("file:///");                                           // => true
new URL("./Module.js", oMeta.url).href === oMeta.resolve("./Module.js");    // => true
oMeta.resolve("node:fs");                                                   // => "node:fs"

// import.meta.main: Started Directly or Imported?
runFiles({
    "tool.js": `
        export const run = () => "tool";
        console.log("tool.js", import.meta.main);
    `,
    "main.js": `
        import "./tool.js";
        console.log("main.js", import.meta.main);
    `
});  // => tool.js false, main.js true

// Top-Level await: The Importer Waits, the Sibling Does Not
runFiles({
    "settings.js": `
        import { setTimeout as wait } from "node:timers/promises";
        console.log("settings start");
        await wait(20);
        console.log("settings ready");
    `,
    "log.js": `console.log("log");`,
    "main.js": `
        import "./settings.js";
        import "./log.js";
        console.log("main");
    `
});  // => settings start, log, settings ready, main

// Top-Level await That Fails: No Importer Runs
runFiles({
    "settings.js": `export const oSettings = await Promise.reject(new Error("no settings"));`,
    "main.js": `
        import { oSettings } from "./settings.js";
        console.log("never");
    `
});  // => Error: no settings

// Optional Module: A Second Choice Only When the Module Is Missing
// NOTE: Every other error is thrown again, otherwise a broken module looks like a missing one. The same code also comes
//       when packer.js is there, but a file that it imports is not. Only the message names the missing file.
const sChooseFile = `
    async function loadPacker() {
        try {
            return await import("./packer.js");
        } catch (oError) {
            if (oError.code !== "ERR_MODULE_NOT_FOUND") throw oError;
            return import("node:zlib");
        }
    }
    const { gzipSync } = await loadPacker();
    console.log(typeof gzipSync);
`;
runFiles({ "main.js": sChooseFile });  // => function
runFiles({
    "packer.js": `throw new Error("packer.js is broken");`,
    "main.js": sChooseFile
});  // => Error: packer.js is broken

// Trap: Two Files That Wait for Each Other Never Finish
// NOTE: main.js waits for plugin.js, and plugin.js imports main.js. No error, only a warning and exit code 13.
runFiles({
    "main.js": `
        export const sName = "main";
        await import("./plugin.js");
        console.log("never");
    `,
    "plugin.js": `
        import { sName } from "./main.js";
        console.log(sName);
    `
});  // => exit code 13
