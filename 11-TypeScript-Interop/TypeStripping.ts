import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import os from "node:os";
import path from "node:path";

// Types Are Only for the Editor and tsc: Node.js Removes Them and Runs the Rest
type Order = { ID: number; Customer?: string };
const getLabel = (oOrder: Order): string => `${oOrder.ID}: ${oOrder.Customer ?? "unknown"}`;
getLabel({ ID: 7, Customer: "Anna" });  // => 7: Anna

// Trap: Node.js Does Not Check Anything
// NOTE: The comment w/ TS2322 names the error that tsc reports for the next line. Node.js runs the line.
// @ts-expect-error TS2322 (a text is not a number)
const iCount: number = "3";
iCount + 1;  // => 31

// What Is Removed: Spaces Take the Place, So Line and Column of an Error Stay Right
// NOTE: The function is a release candidate (stability 1.2). Here it only shows what Node.js does when it loads a file.
stripTypeScriptTypes("const i: number = 1;");                            // => const i         = 1;
stripTypeScriptTypes("const a = x as number;").trimEnd();                // => const a = x          ;
stripTypeScriptTypes("interface Order { ID: number }").trim() === "";    // => true
stripTypeScriptTypes("class A { private s = 1; }").replace(/ +/g, " ");  // => class A { s = 1; }

// Trap: "private" of TypeScript Is Gone, Too
class Account {
    private iBalance = 100;
    #iSecret = 1;
    getSum() { return this.iBalance + this.#iSecret; }
}
Object.keys(new Account());  // => ["iBalance"] (use # for a field that is really private)

// Not Possible: Syntax That Needs New Code
const getCode = (sCode: string): string => {
    try {
        stripTypeScriptTypes(sCode);
        return "ok";
    } catch (oError) {
        return oError instanceof Error && "code" in oError ? String(oError.code) : "other error";
    }
};
getCode("enum Status { Open }");                              // => ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX
getCode("class Cart { constructor(private s: string) {} }");  // => ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX
getCode("namespace Shop { export const i = 1; }");            // => ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX
getCode("const i = <number>x;");                              // => ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX
getCode("namespace Shop { export type ID = number; }");       // => ok (only types inside)

// Instead of enum: An Object and a Type w/ the Same Name
const Status = { Open: "open", Paid: "paid" } as const;
type Status = (typeof Status)[keyof typeof Status];
const isDone = (sStatus: Status): boolean => sStatus === Status.Paid;
isDone("paid");  // => true
// @ts-expect-error TS2345 (no such status)
isDone("payed");  // => false

// Instead of a Parameter Property: A Field and an Assignment
class Cart {
    readonly Customer: string;
    constructor(sCustomer: string) {
        this.Customer = sCustomer;
    }
}
new Cart("Anna").Customer;  // => Anna

// Helper: Run Files in a Folder of Their Own, Return What They Print or the Code of the Error
function runFiles(oFiles: Record<string, string>, ...aOptions: string[]): string {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        for (const [sFile, sText] of Object.entries({ "package.json": `{ "type": "module" }`, ...oFiles })) {
            mkdirSync(path.dirname(path.join(sFolder, sFile)), { recursive: true });
            writeFileSync(path.join(sFolder, sFile), sText);
        }
        const oResult = spawnSync(process.execPath, [...aOptions, "start.ts"], {
            cwd: sFolder, encoding: "utf8", env: {}, timeout: 10_000
        });
        if (oResult.error) throw oResult.error;
        const sError = /\bERR_[A-Z_]+|SyntaxError: .*/.exec(oResult.stderr)?.[0] ?? "other error";
        return oResult.status === 0 ? oResult.stdout.trim() : sError;
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
const sPrice = `export type Price = number; export const getPrice = (): Price => 5;`;

// Import: The Name of the File w/ .ts, as It Is on the Disk
const run = (sStart: string) => runFiles({ "price.ts": sPrice, "start.ts": sStart });
run(`import { getPrice } from "./price.ts"; console.log(getPrice());`);  // => 5
run(`import { getPrice } from "./price"; console.log(getPrice());`);     // => ERR_MODULE_NOT_FOUND
run(`import { getPrice } from "./price.js"; console.log(getPrice());`);  // => ERR_MODULE_NOT_FOUND

// Trap: A Type Imported w/out "type"
// NOTE: Node.js sees one file at a time and cannot know that Price is only a type.
run(`import { getPrice, Price } from "./price.ts"; const i: Price = getPrice(); console.log(i);`);
// => SyntaxError: The requested module './price.ts' does not provide an export named 'Price'
run(`import { getPrice, type Price } from "./price.ts"; const i: Price = getPrice(); console.log(i);`);  // => 5

// Trap: Node.js Does Not Read tsconfig.json, So Its Short Paths Do Not Work
// NOTE: "imports" in package.json works in both. The names begin with #: see PackageJSON.md in 10-Modules-and-Tooling.
const sImport = (sFrom: string) => `import { getPrice } from "${sFrom}"; console.log(getPrice());`;
runFiles({
    "tsconfig.json": `{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }`,
    "price.ts": sPrice,
    "start.ts": sImport("@/price.ts")
});  // => ERR_MODULE_NOT_FOUND
runFiles({
    "package.json": `{ "type": "module", "imports": { "#price": "./price.ts" } }`,
    "price.ts": sPrice,
    "start.ts": sImport("#price")
});  // => 5

// Trap: A Package w/ .ts Files Does Not Run
runFiles({
    "node_modules/price/package.json": `{ "name": "price", "type": "module", "exports": "./price.ts" }`,
    "node_modules/price/price.ts": sPrice,
    "start.ts": sImport("price")
});  // => ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING
