const { spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// The Wrapper: Node.js Runs a CommonJS File as a Function with Five Arguments
// NOTE: exports, require, module, __filename, __dirname. So they look global, but belong to this file.
arguments.length;            // => 5
arguments[1] === require;    // => true
exports === module.exports;  // => true
this === module.exports;     // => true
path.basename(__filename);   // => "CommonJS.cjs"
path.basename(__dirname);    // => "10-Modules-and-Tooling"
require.main === module;     // => true (this file was started directly)

// Helper: Write Files into a New Folder, Run Node.js There, and Return What It Prints and Its Error
// NOTE: Without its own package.json the folder would follow the next one above it. env: {} keeps settings such as
//       NODE_OPTIONS away from the second process.
function runFiles(oFiles, ...aArguments) {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        for (const [sFile, sText] of Object.entries({ "package.json": `{ "type": "commonjs" }`, ...oFiles })) {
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

// Trap: exports = Changes Only the Local Name
runFiles({
    "wrong.js": `exports = { iPrice: 10 };`,
    "right.js": `module.exports = { iPrice: 10 };`,
    "main.js": `console.log(require("./wrong.js").iPrice, require("./right.js").iPrice);`
});  // => undefined 10

// Copied Value: No Live Binding as in ES Modules
runFiles({
    "counter.js": `
        let iCount = 0;
        module.exports = {
            iCount,
            getCount: () => iCount,
            increase: () => { iCount += 1; }
        };
    `,
    "main.js": `
        const { iCount, getCount, increase } = require("./counter.js");
        increase();
        console.log(iCount, getCount());
    `
});  // => 0 1

// require() Tries .js, .json and index.js; import Does Not
runFiles({
    "price.js": `exports.iPrice = 10;`,
    "settings.json": `{ "Mode": "test" }`,
    "cart/index.js": `exports.sName = "cart";`,
    "main.js": `console.log(require("./price").iPrice, require("./settings").Mode, require("./cart").sName);`
});  // => 10 test cart

// Cache: The File Runs Once, and All Get the Same Object
runFiles({
    "settings.js": `
        console.log("settings.js runs");
        exports.sMode = "live";
    `,
    "main.js": `
        require("./settings.js").sMode = "test";  // changes it for all
        console.log(require("./settings.js").sMode);
    `
});  // => settings.js runs, test

// Trap: One Instance per Path, So Two Copies of a Package Have Two Classes
runFiles({
    "node_modules/money/index.js": `exports.Money = class Money { };`,
    "node_modules/cart/index.js": `
        const { Money } = require("money");
        exports.getTotal = () => new Money();
    `,
    "node_modules/cart/node_modules/money/index.js": `exports.Money = class Money { };`,
    "main.js": `
        const { Money } = require("money");
        const { getTotal } = require("cart");
        console.log(getTotal() instanceof Money);
    `
});  // => false

// Cycle: The Second File Gets Half-Finished Exports
runFiles({
    "order.js": `
        exports.sNumber = "11";
        const { sCustomer } = require("./customer.js");
        exports.sState = "open";
        exports.sCustomer = sCustomer;
    `,
    "customer.js": `
        const { sNumber, sState } = require("./order.js");
        exports.sCustomer = "customer of " + sNumber + ", " + sState;
    `,
    "main.js": `console.log(require("./order.js").sCustomer);`
});  // => customer of 11, undefined

// Trap: module.exports = after the require() of a Cycle Leaves the Other File with the Old Object
const oCycle = {
    "order.js": `
        const { getCustomer } = require("./customer.js");
        module.exports = { sState: "open", getCustomer };
    `,
    "main.js": `console.log(require("./order.js").getCustomer());`
};
runFiles({
    ...oCycle,
    "customer.js": `
        const oOrder = require("./order.js");
        exports.getCustomer = () => "customer, " + oOrder.sState;
    `
});  // => customer, undefined

// Way out: require() inside the Function, When Both Files Are Ready
runFiles({
    ...oCycle,
    "customer.js": `exports.getCustomer = () => "customer, " + require("./order.js").sState;`
});  // => customer, open

// require() of an ES Module: The Namespace, the Default Export Is under .default
runFiles({
    "price.mjs": `
        export const iPrice = 10;
        export default function getPrice() { return iPrice; }
    `,
    "main.js": `
        const oPrice = require("./price.mjs");
        console.log(typeof oPrice, oPrice.iPrice, oPrice.default());
    `
});  // => object 10 10

// "module.exports" as an Export Name: What require() Returns Instead of the Namespace
runFiles({
    "price.mjs": `
        export const iPrice = 10;
        export default function getPrice() { return iPrice; }
        export { getPrice as "module.exports" };
    `,
    "main.js": `
        const getPrice = require("./price.mjs");
        console.log(getPrice(), getPrice.iPrice);  // the other exports are gone
    `
});  // => 10 undefined

// Top-Level await in the ES Module: require() Cannot Wait, import() Can
const sSettingsFile = `export const sMode = await Promise.resolve("test");`;
runFiles({
    "settings.mjs": sSettingsFile,
    "main.js": `require("./settings.mjs");`
});  // => ERR_REQUIRE_ASYNC_MODULE
runFiles({
    "settings.mjs": sSettingsFile,
    "main.js": `import("./settings.mjs").then(({ sMode }) => console.log(sMode));`
});  // => test

// import of a CommonJS File: The Default Import Is module.exports
runFiles({
    "price.cjs": `
        exports.iPrice = 10;
        exports.increase = () => { exports.iPrice += 1; };
    `,
    "main.mjs": `
        import oPrice, { iPrice, increase } from "./price.cjs";
        increase();
        console.log(oPrice.iPrice, iPrice);  // the named import is a copy
    `
}, "main.mjs");  // => 11 10

// Trap: Named Imports Are Found by Reading the Text, Not by Running It
const oComputed = {
    "price.cjs": `
        const oFunctions = { getPrice: () => 10 };
        module.exports = Object.assign({}, oFunctions);
    `
};
runFiles({
    ...oComputed,
    "main.mjs": `
        import { getPrice } from "./price.cjs";
        console.log(getPrice());
    `
}, "main.mjs").split(".")[0];  // => SyntaxError: Named export 'getPrice' not found
runFiles({
    ...oComputed,
    "main.mjs": `
        import oPrice from "./price.cjs";
        const { getPrice } = oPrice;
        console.log(getPrice());
    `
}, "main.mjs");  // => 10

// Trap: Compiled Code with __esModule: The Default Export Is One Level Deeper
runFiles({
    "price.cjs": `
        Object.defineProperty(exports, "__esModule", { value: true });
        exports.default = () => 10;
    `,
    "main.mjs": `
        import oPrice from "./price.cjs";
        console.log(typeof oPrice, oPrice.default());
    `
}, "main.mjs");  // => object 10

// createRequire: require() inside an ES Module
runFiles({
    "settings.json": `{ "Mode": "test" }`,
    "main.mjs": `
        import { createRequire } from "node:module";
        const require = createRequire(import.meta.url);
        console.log(require("./settings.json").Mode, require.resolve("node:fs"));
    `
}, "main.mjs");  // => test node:fs

// Trap: A Package in Both Forms Is Loaded Twice
const oBothForms = {
    "node_modules/money/package.json": `{
        "name": "money",
        "exports": { "import": "./index.mjs", "require": "./index.cjs" }
    }`,
    "node_modules/money/index.cjs": `exports.Money = class Money { };`,
    "main.mjs": `
        import { createRequire } from "node:module";
        import { Money } from "money";
        const { Money: OtherMoney } = createRequire(import.meta.url)("money");
        console.log(new OtherMoney() instanceof Money);
    `
};
runFiles({
    ...oBothForms,
    "node_modules/money/index.mjs": `export class Money { }`
}, "main.mjs");  // => false

// Way out: One Form Has the Code, the Other One Only Passes It On
runFiles({
    ...oBothForms,
    "node_modules/money/index.mjs": `export { Money } from "./index.cjs";`
}, "main.mjs");  // => true
