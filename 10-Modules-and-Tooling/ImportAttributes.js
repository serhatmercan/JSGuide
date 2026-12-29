// VERSION-DEPENDENT: JSON modules, ES2025, Baseline newly available (2025-04-29)

// The Attribute Says What the Importer Expects
// NOTE: The examples use data: addresses, so they need no second file and run in Node.js and in a page.
//       In a project: import oSettings from "./settings.json" with { type: "json" };
import oSettings from 'data:application/json,{"Mode":"test","Tags":["a"]}' with { type: "json" };

oSettings.Mode;  // => "test"

// Helper: Name of the Error
const getErrorName = (oPromise) => oPromise.then(() => "no error", (oError) => oError.name);

// import() Takes the Attribute as a Second Argument
const S_USER = 'data:application/json,{"Name":"Anna"}';
import(S_USER, { with: { type: "json" } }).then((oModule) => oModule.default.Name);  // => "Anna"

// The Attribute Is a Must
// NOTE: Why: a browser goes by the content type that the server sends, not by the ending of the file. Without the
//       attribute a foreign server could answer a request for data with JavaScript, and it would run.
getErrorName(import(S_USER));                                                    // => "TypeError"
getErrorName(import("data:text/javascript,run()", { with: { type: "json" } }));  // => "TypeError"

// Only a Default Export
// NOTE: import { Mode } from "./settings.json" with { type: "json" } is a SyntaxError, before any line runs.
import(S_USER, { with: { type: "json" } }).then((oModule) => Object.keys(oModule));  // => ["default"]

// Trap: One Object for the Whole Program, and Everybody Can Change It
// NOTE: Copy it before you change it, or freeze it in the one file that imports it.
async function changeShared() {
    const sStock = 'data:application/json,{"Tea":5}';
    const { default: oFirst } = await import(sStock, { with: { type: "json" } });
    const { default: oSecond } = await import(sStock, { with: { type: "json" } });
    oFirst.Tea = 0;
    return [oSecond.Tea, oFirst === oSecond];
}
changeShared();  // => [0, true]

// Not Valid JSON: SyntaxError
// NOTE: With a static import the program does not start at all.
getErrorName(import("data:application/json,{Mode:1}", { with: { type: "json" } }));  // => "SyntaxError"

// A Type That Does Not Exist
getErrorName(import(S_USER, { with: { type: "yaml" } }));  // => "TypeError"

// Old Form: assert Is a SyntaxError
// NOTE: Older articles and AI assistants may still write it. import() ignores the old word: the attribute is missing.
const sOldForm = 'import oData from "data:application/json,{}" assert { type: "json" };';
getErrorName(import(`data:text/javascript,${encodeURIComponent(sOldForm)}`));  // => "SyntaxError"
getErrorName(import(S_USER, { assert: { type: "json" } }));                     // => "TypeError"

// Against JSON.parse(): Read Again, Change Values, Handle a Missing File
// NOTE: The import loads once and keeps the object until the program ends. It has no reviver, and a missing file stops
//       a static import. So take it for data that belongs to the program, and one of these for data that changes:
//       Node.js: JSON.parse(await readFile(new URL("./settings.json", import.meta.url), "utf8"))
//       Page:    const oResponse = await fetch("/api/settings"); if (oResponse.ok) await oResponse.json();
//       fetch() can also send headers, stop after a time and read the status.
const sOrder = '{"ID":1,"Date":"2026-12-29T00:00:00.000Z"}';
const readDate = (sKey, xValue) => (sKey === "Date" ? new Date(xValue) : xValue);
JSON.parse(sOrder, readDate).Date.getUTCFullYear();  // => 2026
import(`data:application/json,${sOrder}`, { with: { type: "json" } })
    .then((oModule) => typeof oModule.default.Date);  // => "string"

// Other Types and import defer (state read on 2026-12-29)
// NOTE: CSS: import oSheet from "./card.css" with { type: "css" } gives a CSSStyleSheet for adoptedStyleSheets. In
//       Chrome and Edge 123 and Firefox 147, not in Safari and not in Node.js.
// NOTE: Text: import sText from "./note.txt" with { type: "text" }. Baseline newly available (2026-12-14).
//       Node.js 24.24 and 26.15 need --experimental-import-text.
// NOTE: import defer * as oReport from "./report.js" is no attribute: it loads the file, but runs it only when you read
//       an export. Only in Safari 27.3.

// More: ./JSON.js in 02-Data-and-Collections, ./FileSystem.js in 06-Node
