// Import JS Module to HTML
// <script src="./Module.js" defer type="module"></script>

// Import JS Module to JS Files
// NOTE: this file imports itself, so the examples run as one file - in a project, import from another file.
// An imported name cannot be declared again, so the exports below use other local names and `as`.
import { Module } from "./Module.js";
import { Module as Mod } from "./Module.js";
import * as Modl from "./Module.js";
import Item, { doSomething } from "./Module.js";

// Export JS Function
function doSomethingX() { }
export { doSomethingX as doSomething };

// Export JS Class
class ModuleX {
    constructor(sName) {
        this.Name = sName;
    }
}
export { ModuleX as Module };

// Export JS Class as Default
export default class { }

// Import JS Function using dynamic import
import("./Module.js").then(oModule => {
    const oMod = new oModule.Module("X");
});

// Create a Global Value
globalThis.DEFAULT_VALUE = "JDOE";

// Reach a Global Value
globalThis.DEFAULT_VALUE; // => Return Global Value