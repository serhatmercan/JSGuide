// Load a Module in HTML
// NOTE: No defer is needed: a module waits until the page has been parsed. Only w/ async does it run earlier.
// <script type="module" src="./Module.js"></script>

// Import from Another File
// NOTE: This file imports itself, so the examples run as one file - in a project, import from another file.
// An imported name cannot be declared again, so the exports below use other local names and `as`.
import { Module } from "./Module.js";
import { Module as Mod } from "./Module.js";
import * as Modl from "./Module.js";
import Item, { doSomething } from "./Module.js";

// Export a Function
function doSomethingX() {
    return "done";
}
export { doSomethingX as doSomething };

// Export a Class
class ModuleX {
    constructor(sName) {
        this.Name = sName;
    }
}
export { ModuleX as Module };

// Export a Class as Default
export default class ItemX { }

// Use the Imported Names
doSomething();             // => "done"
new Module("Order").Name;  // => "Order"
Mod === Module;            // => true
Modl.Module === Module;    // => true
Item.name;                 // => "ItemX"
Object.keys(Modl);         // => ["Module", "default", "doSomething"]

// Import on Demand: import() Returns a Promise
import("./Module.js").then(
    (oModule) => new oModule.Module("Cart").Name,
    (oError) => oError.message
);  // => "Cart"

// Create and Read a Global Value
// NOTE: It stays for all files of the program, and nobody sees where it comes from. Better: export it.
globalThis.DEFAULT_VALUE = "JDOE";
globalThis.DEFAULT_VALUE;  // => "JDOE"

// More: ./ESModules.js
