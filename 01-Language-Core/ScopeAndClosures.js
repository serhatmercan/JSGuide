// NOTE: This file has no import, so Node.js runs it as CommonJS, where code is strict only with "use strict".

// Helper: The Name of the Error
function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Block Scope: An Inner Name Hides the Outer One
const sPlace = "outside";
const aPlaces = [];
{
    const sPlace = "inside";
    aPlaces.push(sPlace);
}
aPlaces.push(sPlace);  // => aPlaces = ["inside", "outside"]

// Function Scope: var Ignores the Block
function getTotal() {
    if (true) {
        var iTotal = 5;
    }
    return iTotal;
}
getTotal();  // => 5

// Module Scope: The Top of a File Is Not Global
// NOTE: The same is true for a file w/ import or export.
var sFileText = "only here";
Object.hasOwn(globalThis, "sFileText");  // => false

// Global Scope: The Top of a Classic Script, as in <script src="shop.js"></script>
// NOTE: vm runs a text as such a script. var becomes a property of globalThis, const and let do not.
// All later scripts see both names.
const { runInThisContext: runScript } = process.getBuiltinModule("node:vm");
runScript('var sShopText = "from var"; const sShopName = "from const";');

Object.hasOwn(globalThis, "sShopText");  // => true
Object.hasOwn(globalThis, "sShopName");  // => false
runScript("sShopName");                  // => from const

// Hoisting: A Function Is Ready, a var Exists but Is Empty
function showHoisting() {
    const aBefore = [getReady(), sLabel];
    var sLabel = "set later";
    function getReady() {
        return "ready";
    }
    return [...aBefore, sLabel];
}
showHoisting();  // => ["ready", undefined, "set later"]

// Trap: A Function in a Variable Is Not Ready
getErrorName(() => {
    getLate();
    var getLate = () => "late";
});  // => TypeError (getLate is still undefined)

// Temporal Dead Zone: let, const and class Cannot Be Used before Their Line
getErrorName(() => {
    sLate;
    const sLate = "late";
});  // => ReferenceError

getErrorName(() => {
    new Late();
    class Late {}
});  // => ReferenceError

// Temporal Dead Zone: typeof Does Not Help
getErrorName(() => {
    typeof sLate;
    let sLate = "late";
});                     // => ReferenceError
typeof sNeverDeclared;  // => undefined (a text, and no error)

// Trap: The Inner Name Hides the Outer One from the Start of the Block
const iPrice = 10;
getErrorName(() => {
    const iPrice = iPrice * 2;
});  // => ReferenceError

// Time, Not Place: The Function Stands above the Line but Runs after It
const getGreeting = () => sGreeting;
const sGreeting = "Hello";
getGreeting();  // => Hello

// Trap: Default Parameters Are Filled from Left to Right
const getRange = (iStart = iEnd, iEnd = 10) => [iStart, iEnd];
getRange(1);                     // => [1, 10]
getErrorName(() => getRange());  // => ReferenceError

// Default Parameters: They Do Not See the Body
const sUnit = "kg";
function getUnit(readUnit = () => sUnit) {
    const sUnit = "g";
    return [readUnit(), sUnit];
}
getUnit();  // => ["kg", "g"]

// Closure: It Shares the Variable, Not the Value
let iRate = 2;
const getCost = () => 10 * iRate;

getCost();  // => 20
iRate = 3;
getCost();  // => 30

// Closure: Functions of One Call Share a Variable, Each Call Creates a New One
function createAccount() {
    let iBalance = 0;
    return {
        add: (iAmount) => { iBalance += iAmount; },
        getBalance: () => iBalance,
        Balance: iBalance
    };
}
const oFirst = createAccount();
const oSecond = createAccount();
oFirst.add(50);

oFirst.getBalance();   // => 50
oSecond.getBalance();  // => 0

// Trap: A Property Is a Copy of the Value at That Time
oFirst.Balance;  // => 0

// Trap: var in a Loop Is One Variable for All Turns
const aWithVar = [];
for (var i = 0; i < 3; i++) {
    aWithVar.push(() => i);
}
aWithVar.map((read) => read());  // => [3, 3, 3]

// let in a Loop: A New Variable for Each Turn
const aWithLet = [];
for (let j = 0; j < 3; j++) {
    aWithLet.push(() => j);
}
aWithLet.map((read) => read());  // => [0, 1, 2]

// Trap: let above the Loop Is One Variable Again
const aWithOuterLet = [];
let k;
for (k = 0; k < 3; k++) {
    aWithOuterLet.push(() => k);
}
aWithOuterLet.map((read) => read());  // => [3, 3, 3]

// Legacy: A Function Call per Turn Makes the Copy That let Makes Today
const aWithCall = [];
for (var m = 0; m < 3; m++) {
    (function (iCopy) {
        aWithCall.push(function () { return iCopy; });
    })(m);
}
aWithCall.map((read) => read());  // => [0, 1, 2]

// Trap: A Spelling Mistake Creates a Global Variable, w/out Strict Mode
function countLoose() {
    iCuont = 1;
}
countLoose();
globalThis.iCuont;         // => 1
delete globalThis.iCuont;  // => true

// Strict Mode: The Same Mistake Is an Error
function countStrict() {
    "use strict";
    iCuont = 1;
}
getErrorName(countStrict);  // => ReferenceError

// Function in a Block: Visible Outside w/out Strict Mode, after the Block Has Run
function getTypesLoose() {
    const sBefore = typeof getInner;
    {
        function getInner() {}
    }
    return [sBefore, typeof getInner];
}
getTypesLoose();  // => ["undefined", "function"]

function getTypeStrict() {
    "use strict";
    {
        function getInner() {}
    }
    return typeof getInner;
}
getTypeStrict();  // => undefined (a text)

// Strict Mode: The Body of a Class Always Has It
class Check {
    static isStrict() {
        return (function () { return this === undefined; })();
    }
}
Check.isStrict();  // => true

// Trap: "use strict" Counts Only as the First Statement
function isStrictTooLate() {
    const iFirst = 1;
    "use strict";
    return (function () { return this === undefined; })();
}
isStrictTooLate();  // => false

// Strict Mode: Some Old Syntax Does Not Even Start
// NOTE: new Function() reads its text as code that is not strict, also inside a module.
getErrorName(() => new Function("return 010;"));                // => no error (octal, 8)
getErrorName(() => new Function('"use strict"; return 010;'));  // => SyntaxError
getErrorName(() => new Function("a", "a", '"use strict";'));    // => SyntaxError
getErrorName(() => new Function("a = 1", '"use strict";'));     // => SyntaxError (not w/ a default parameter)
