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

// Format of a .js File: "type" Decides
// NOTE: typeof require is "function" in CommonJS and "undefined" in an ES module.
const sShowFormat = `console.log(typeof require === "function" ? "CommonJS" : "ES module");`;
runFiles({ "package.json": `{ "type": "module" }`, "main.js": sShowFormat });    // => ES module
runFiles({ "package.json": `{ "type": "commonjs" }`, "main.js": sShowFormat });  // => CommonJS

// The Endings .mjs and .cjs Win over "type"
runFiles({ "package.json": `{ "type": "commonjs" }`, "main.mjs": sShowFormat }, "main.mjs");  // => ES module
runFiles({ "package.json": `{ "type": "module" }`, "main.cjs": sShowFormat }, "main.cjs");    // => CommonJS

// The Nearest package.json Counts, Not the One of the Project
runFiles({
    "package.json": `{ "type": "module" }`,
    "old/package.json": `{ "type": "commonjs" }`,
    "old/price.js": sShowFormat,
    "main.js": `import "./old/price.js";`
});  // => CommonJS

// No "type": Node.js Looks for the Syntax of a Module
// NOTE: import() and a file without any import or export say nothing, so these run as CommonJS.
runFiles({ "package.json": `{}`, "main.js": sShowFormat });                          // => CommonJS
runFiles({ "package.json": `{}`, "main.js": `import("node:os"); ${sShowFormat}` });  // => CommonJS
runFiles({ "package.json": `{}`, "main.js": `import "node:os"; ${sShowFormat}` });   // => ES module

// Trap: Both Forms in One File
runFiles({
    "package.json": `{}`,
    "main.js": `
        import "node:fs";
        const os = require("node:os");
    `
});  // => ReferenceError: require is not defined in ES module scope, you can use import instead

// Helper: A Package "shop" in node_modules, and a File That Imports One of Its Addresses
const importFrom = (sAddress, sPackage, ...aOptions) => runFiles({
    "node_modules/shop/package.json": sPackage,
    "node_modules/shop/index.js": `export default "index";`,
    "node_modules/shop/old.cjs": `module.exports = "old";`,
    "node_modules/shop/test.js": `export default "test";`,
    "node_modules/shop/src/csv.js": `export default "csv";`,
    "node_modules/shop/src/internal/key.js": `export default "key";`,
    "main.js": `
        import sText from "${sAddress}";
        console.log(sText);
    `
}, ...aOptions, "main.js");

// main: The Entry, but Every Other File Is Open Too
const sWithMain = `{ "name": "shop", "type": "module", "main": "./index.js" }`;
importFrom("shop", sWithMain);                      // => index
importFrom("shop/src/internal/key.js", sWithMain);  // => key

// exports: Only These Addresses Exist
const sWithExports = `{
    "name": "shop",
    "type": "module",
    "main": "./test.js",
    "exports": {
        ".": "./index.js",
        "./formats/*.js": "./src/*.js",
        "./formats/internal/*": null
    }
}`;
importFrom("shop", sWithExports);                          // => index (exports wins over main)
importFrom("shop/formats/csv.js", sWithExports);           // => csv
importFrom("shop/formats/internal/key.js", sWithExports);  // => ERR_PACKAGE_PATH_NOT_EXPORTED (null closes a part)
importFrom("shop/src/csv.js", sWithExports);               // => ERR_PACKAGE_PATH_NOT_EXPORTED
importFrom("shop/package.json", sWithExports);             // => ERR_PACKAGE_PATH_NOT_EXPORTED

// Conditions: The First One That Fits Wins, So the Order Counts
importFrom("shop", `{
    "name": "shop",
    "type": "module",
    "exports": { "require": "./old.cjs", "default": "./index.js" }
}`);  // => index

// Trap: default Not in the Last Place
importFrom("shop", `{
    "name": "shop",
    "type": "module",
    "exports": { "default": "./old.cjs", "import": "./index.js" }
}`);  // => old

// Trap: No Condition Fits and default Is Missing
importFrom("shop", `{
    "name": "shop",
    "type": "module",
    "exports": { "browser": "./index.js" }
}`);  // => ERR_PACKAGE_PATH_NOT_EXPORTED

// Own Condition: --conditions Switches It On
const sWithTest = `{
    "name": "shop",
    "type": "module",
    "exports": { "test": "./test.js", "default": "./index.js" }
}`;
importFrom("shop", sWithTest);                       // => index
importFrom("shop", sWithTest, "--conditions=test");  // => test

// imports: Private Names with # Instead of "../../../"
// NOTE: They work only inside this package. Names such as "#/db.js" need Node.js 24.14 or later.
const oWithImports = {
    "package.json": `{
        "type": "module",
        "imports": {
            "#db": { "test": "./test/db.js", "default": "./src/db.js" },
            "#src/*.js": "./src/*.js"
        }
    }`,
    "src/db.js": `export default "database";`,
    "test/db.js": `export default "replacement";`,
    "src/pages/cart.js": `
        import sDatabase from "#db";
        import sName from "#src/names.js";
        console.log(sName, sDatabase);
    `,
    "src/names.js": `export default "cart";`
};
runFiles(oWithImports, "src/pages/cart.js");                       // => cart database
runFiles(oWithImports, "--conditions=test", "src/pages/cart.js");  // => cart replacement

// Self-Reference: The Package Imports Itself by Name, as Its Users Do
// NOTE: It needs exports. Without it, Node.js looks for "shop" in node_modules only.
const sOwnTest = `
    import sText from "shop";
    console.log(sText);
`;
runFiles({
    "package.json": `{ "name": "shop", "type": "module", "exports": "./index.js" }`,
    "index.js": `export default "index";`,
    "main.js": sOwnTest
});  // => index
runFiles({
    "package.json": `{ "name": "shop", "type": "module", "main": "./index.js" }`,
    "index.js": `export default "index";`,
    "main.js": sOwnTest
});  // => ERR_MODULE_NOT_FOUND

// engines Is Information for npm: Node.js Does Not Read It
runFiles({
    "package.json": `{ "type": "module", "engines": { "node": ">=99" } }`,
    "main.js": `console.log("runs");`
});  // => runs

// Scripts without npm: node --run
// NOTE: It leaves out "pretest" and "posttest". npm test runs them.
runFiles({
    "package.json": `{
        "scripts": { "pretest": "echo before", "test": "echo test" }
    }`
}, "--run", "test");  // => test
