// VERSION-DEPENDENT: multiple import maps, Baseline newly available (2026-12-08)

// The Map: What Stands Behind a Name? It Must Come before the First Module That Needs It
// NOTE: It is an inline script, so a Content Security Policy needs a nonce or a hash for it, see
//       ContentSecurityPolicy.md in 07-Security.
/*
<script type="importmap">
{
    "imports": {
        "price": "/lib/price-2.js",
        "tax": "/lib/tax-1.js",
        "shop/": "/lib/shop/",
        "shop/cart.js": "/lib/new-cart.js"
    },
    "scopes": {
        "/old/": { "price": "/lib/price-1.js" }
    },
    "integrity": {
        "/lib/checked.js": "sha384-mC9ta1BSbjyIL7Eo1BmvN2bW6T0G77um9fePoduR25ahlJQh5uQJbGaL1XnAfqjj",
        "/lib/changed.js": "sha384-bGloLWqaH5Kj1qJhfFTjKj93FU1Wd7AgQfwjSOsybPbbbBpAP2cXIbehEL3ff38z"
    }
}
</script>
*/

// The Files on the Server: Address and Text
/*
/lib/price-1.js      export default "price 1";
/lib/price-2.js      export default "price 2";
/lib/tax-1.js        export default "tax 1";
/lib/tax-2.js        export default "tax 2";
/lib/new-cart.js     export default "new cart";
/lib/shop/cart.js    export default "old cart";
/lib/shop/list.js    export default "list";
/lib/checked.js      export default "checked";
/lib/changed.js      export default "changed by somebody";
/lib/where.js        export default import.meta.resolve("price");
/lib/plain.js        export default "plain";
/lib/news.js         export default "news";
/lib/common.js       module.exports = "common";
/lib/typed.js        export default "typed" as string;
/lib/text.txt        export default "text";
/chain/a.js          import "./b.js"; export default "chain";
/chain/b.js          import "./c.js";
/chain/c.js          export const iUsed = 1; export const iNeverUsed = 2;
/new/report.js       export { default } from "price";
/old/report.js       export { default } from "price";
*/

// Helper: Load a Module and Return Its Default Export or the Name of the Error
const load = (sName) => import(sName).then((oModule) => oModule.default, (oError) => oError.name);

// Feature Check
HTMLScriptElement.supports("importmap");  // => true

// Bare Name
load("price");  // => "price 2"

// Folder: A Name That Ends with "/" Stands for All Files Below
// NOTE: Both sides need the "/". The longest name that fits wins, not the first one.
load("shop/list.js");  // => "list"
load("shop/cart.js");  // => "new cart"

// Trap: The Folder Is Not the Package Itself
load("shop");  // => "TypeError"

// Scopes: Two Versions Side by Side
// NOTE: The address of the importing file decides. Both files below have the same text.
load("/new/report.js");  // => "price 2"
load("/old/report.js");  // => "price 1"

// Trap: The Same Error for a Missing Name, a Missing File and a Wrong Content Type
// NOTE: Only the message and the network view of the browser tell them apart.
load("nothing");          // => "TypeError"
load("/lib/missing.js");  // => "TypeError"
load("/lib/text.txt");    // => "TypeError" (sent as text/plain)

// integrity: The Browser Runs the File Only If the Hash Fits
// NOTE: So files from import() can be checked, too. In Chrome and Edge 127, Safari 18 and Firefox 138; an older browser
//       ignores the hashes and runs the file. More: SupplyChain.md in 07-Security
load("/lib/checked.js");  // => "checked"
load("/lib/changed.js");  // => "TypeError"

// import.meta.resolve() Uses the Map, but Loads Nothing
load("/lib/where.js").then((sAddress) => new URL(sAddress).pathname);  // => "/lib/price-2.js"

// A Second Map Adds Names; for a Name That Exists the First Map Wins
// NOTE: Browsers without this feature ignore the second map.
function addMap(oImports) {
    const oScript = document.createElement("script");
    oScript.type = "importmap";
    oScript.textContent = JSON.stringify({ imports: oImports });
    document.head.append(oScript);
}
async function addNews() {
    const sBefore = await load("news");
    addMap({ news: "/lib/news.js", tax: "/lib/tax-2.js" });
    return [sBefore, await load("news"), await load("tax")];
}
addNews();  // => ["TypeError", "news", "tax 1"]

// Trap: A Map That Comes Too Late Changes Nothing for a Module That Is Already Loaded
async function replaceTooLate() {
    await load("/lib/plain.js");
    addMap({ "/lib/plain.js": "/lib/news.js" });
    return load("/lib/plain.js");
}
replaceTooLate();  // => "plain"

// Without a Build: Up to Where?
// NOTE: One request per file, and one round trip per level, because the browser sees an import only after loading the
//       file. modulepreload helps, see ResourceLoading.md in 08-Performance-and-Memory. Nothing is removed: iNeverUsed
//       is loaded, too.
async function countRequests() {
    await load("/chain/a.js");
    return performance.getEntriesByType("resource").filter(({ name: sName }) => sName.includes("/chain/")).length;
}
countRequests();  // => 3

// Not without a Build: CommonJS Packages and TypeScript
load("/lib/common.js");  // => "ReferenceError" (module is not defined)
load("/lib/typed.js");   // => "SyntaxError"
