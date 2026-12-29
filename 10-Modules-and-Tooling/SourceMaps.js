import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { SourceMap } from "node:module";
import os from "node:os";
import path from "node:path";

// The Source and the Built File
// NOTE: A build makes the code short and loses names and lines. A source map leads back from the one to the other.
const sSource = `// Returns the number of articles
function getCount(oCart) {
    return oCart.Items.length;
}
getCount({});
`;
const sBuilt = "function t(r){return r.Items.length}t({});";

// What a Map Contains: The Files, Their Text, the Names, and the Places
// NOTE: A place is [column in the built line, file, line, column, name], all counted from 0. A build tool writes this.
const aPlaces = [
    [0, 0, 1, 0], [9, 0, 1, 9, 0], [11, 0, 1, 18, 1], [14, 0, 2, 4], [21, 0, 2, 11, 1], [23, 0, 2, 17], [29, 0, 2, 23],
    [36, 0, 4, 0, 0]
];
const oMap = {
    version: 3,
    file: "app.js",
    sources: ["src/cart.js"],
    sourcesContent: [sSource],
    names: ["getCount", "oCart"],
    mappings: encodePlaces(aPlaces)
};
oMap.mappings;  // => "AACA,SAASA,EAASC,GACd,OAAOA,EAAM,MAAM,OAEvBD"

// How the Places Are Written: Only the Difference to the Place Before, in Base64 Digits of 5 Bits
// NOTE: "," separates places, ";" separates lines of the built file. The lowest bit is the sign, and the bit with the
//       value 32 says that another digit follows.
function encodePlaces(aPlaces) {
    const aLast = [0, 0, 0, 0, 0];
    return aPlaces.map((aPlace) => aPlace.map((iValue, i) => {
        const iDifference = iValue - aLast[i];
        aLast[i] = iValue;
        return encodeNumber(iDifference);
    }).join("")).join(",");
}
function encodeNumber(iValue) {
    const S_DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let iRest = iValue < 0 ? -iValue * 2 + 1 : iValue * 2;
    let sText = "";
    do {
        const iDigit = iRest % 32;
        iRest = Math.floor(iRest / 32);
        sText += S_DIGITS[iRest > 0 ? iDigit + 32 : iDigit];
    } while (iRest > 0);
    return sText;
}
[0, 1, -1, 16].map(encodeNumber);  // => ["A", "C", "D", "gB"]

// Find a Place: findEntry() Counts from 0, findOrigin() from 1 as in a Stack
const oSourceMap = new SourceMap(oMap);
const { originalSource, originalLine, originalColumn } = oSourceMap.findEntry(0, 29);
[originalSource, originalLine, originalColumn];  // => ["src/cart.js", 2, 23]
const { fileName, lineNumber, columnNumber } = oSourceMap.findOrigin(1, 30);
[fileName, lineNumber, columnNumber];            // => ["src/cart.js", 3, 24]
sSource.split("\n")[lineNumber - 1].trim();      // => "return oCart.Items.length;"

// Helper: Write the Built File with Its Map, Run Node.js, and Return What It Prints
function runBuilt(sMain, aArguments, sEnd = "\n//# sourceMappingURL=app.js.map") {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        const oFiles = {
            "package.json": `{ "type": "module" }`,
            "app.js": sBuilt + sEnd,
            "app.js.map": JSON.stringify(oMap),
            "main.js": sMain
        };
        for (const [sFile, sText] of Object.entries(oFiles)) writeFileSync(path.join(sFolder, sFile), sText);
        const oResult = spawnSync(process.execPath, [...aArguments, "main.js"], {
            cwd: sFolder, encoding: "utf8", env: {}, timeout: 10_000
        });
        if (oResult.error) throw oResult.error;
        return oResult.stdout.trim() || oResult.stderr;
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}

// The Stack Names the Source: --enable-source-maps
// NOTE: The error comes from getCount({}): there are no Items. The flag costs time when a program reads many stacks.
const sPrintStack = `
    const oError = await import("./app.js").catch((oError) => oError);
    const [, sFunction, sPlace] = /at (\\w+) .*[\\\\/]([\\w.]+:\\d+:\\d+)/.exec(oError.stack);
    console.log(sFunction, sPlace);
`;
runBuilt(sPrintStack, []);                        // => t app.js:1:30
runBuilt(sPrintStack, ["--enable-source-maps"]);  // => getCount cart.js:3:24

// Without the Last Comment the Map Is Not Found
// NOTE: Build tools call this a hidden map. Give it only to the people and the error service that need it.
runBuilt(sPrintStack, ["--enable-source-maps"], "");  // => t app.js:1:30

// findSourceMap(): The Map of a File That Is Loaded
// NOTE: Only with the flag, or after setSourceMapsSupport(true) for files that are loaded later.
const sFindMap = `
    import { findSourceMap } from "node:module";
    import { fileURLToPath } from "node:url";
    await import("./app.js").catch(() => {});
    console.log(findSourceMap(fileURLToPath(import.meta.resolve("./app.js")))?.payload.names.join(" "));
`;
runBuilt(sFindMap, ["--enable-source-maps"]);  // => getCount oCart
runBuilt(sFindMap, []);                        // => undefined

// Trap: Everybody Who Gets the Map Gets the Source
// NOTE: With comments. So decide it: no map on the public server, a map behind a login, or a map for everybody.
//       What must stay secret does not belong into code for the browser at all, with or without a map.
oMap.sourcesContent[0].split("\n")[0];  // => "// Returns the number of articles"

// Without sourcesContent: The Places Stay, and So Do the Names of Files, Functions and Variables
const { sourcesContent, ...oShortMap } = oMap;
new SourceMap(oShortMap).findOrigin(1, 30).lineNumber;  // => 3
[...oShortMap.sources, ...oShortMap.names];             // => ["src/cart.js", "getCount", "oCart"]
