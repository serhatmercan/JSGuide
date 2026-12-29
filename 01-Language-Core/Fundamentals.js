// Fundamentals: Core JavaScript concepts not tied to a single data type or API.

// =====================
// Scope
// =====================
// More: ./ScopeAndClosures.js
// NOTE: Only a classic script of a page has global scope at its top. There, other scripts see the name too.
const sFileName = "John"; // Module scope - accessible everywhere in this file, not in other files

function showScope() {
    const sLocalName = "Doe"; // Function scope - only accessible inside showScope
    console.log(sFileName, sLocalName);
}

showScope(); // => John Doe

if (true) {
    let sBlockName = "Block"; // Block scope - only accessible inside this { } block
    console.log(sBlockName); // => Block
}

// =====================
// Hoisting
// =====================
// More: ./ScopeAndClosures.js
console.log(sVarValue); // => undefined (declaration is hoisted, value is not)
var sVarValue = "Hoisted";

// console.log(sLetValue); // => ReferenceError: Cannot access before initialization (Temporal Dead Zone)
let sLetValue = "Not Hoisted The Same Way";

hoistedFunction(); // => I am hoisted! (function declarations are fully hoisted)

function hoistedFunction() {
    console.log("I am hoisted!");
}

// =====================
// Closures
// =====================
// More: ./ScopeAndClosures.js, ./HigherOrderFunctions.js in 03-Functions-and-Patterns
function createCounter() {
    let iCount = 0; // Captured by the returned function below

    return function increment() {
        iCount++;
        return iCount;
    };
}

const count = createCounter();
count(); // => 1
count(); // => 2

// =====================
// this
// =====================
// More: ./ThisBinding.js in 03-Functions-and-Patterns, ./CommonJS.cjs in 10-Modules-and-Tooling
// NOTE: This file is CommonJS, so the outer `this` is module.exports, an object w/out Name. In a module the
// outer `this` is undefined, and sayHelloArrow() ends in a TypeError.
const oPerson = {
    Name: "John",
    sayHello() {
        return `Hello, ${this.Name}`; // `this` refers to oPerson here
    },
    sayHelloArrow: () => {
        return `Hello, ${this.Name}`; // Arrow functions have no own `this` - inherits from surrounding scope
    }
};

oPerson.sayHello();      // => "Hello, John"
oPerson.sayHelloArrow(); // => "Hello, undefined" (no `Name` on the outer `this`)

// =====================
// Prototype Chain
// =====================
// More: ./Prototypes.js in 03-Functions-and-Patterns
function Car(sName) {
    this.Name = sName;
}

Car.prototype.present = function () {
    return `I have an ${this.Name}`;
};

const oCar = new Car("Opel");
oCar.present();                          // => "I have an Opel"
Object.getPrototypeOf(oCar) === Car.prototype; // => true

// =====================
// Equality & Type Coercion
// =====================
// More: ./Coercion.js
0 == "0";   // => true  (loose equality coerces types)
0 === "0";  // => false (strict equality, no coercion)
null == undefined;  // => true
null === undefined; // => false
NaN === NaN; // => false
Object.is(NaN, NaN); // => true

// =====================
// Shallow Copy vs Deep Copy
// =====================
// More: ./Cloning.js in 02-Data-and-Collections
const oOriginal = { ID: 1, Address: { City: "İstanbul" } };

const oShallowCopy = { ...oOriginal };
oShallowCopy.Address.City = "Ankara"; // Also changes oOriginal.Address.City - nested objects are shared
oOriginal.Address.City;               // => Ankara

const oDeepCopy = JSON.parse(JSON.stringify(oOriginal)); // Deep copy - safe for JSON-serializable data only
oDeepCopy.Address.City = "Izmir";
oOriginal.Address.City; // => Ankara (not changed)

// =====================
// Event Loop (Microtasks vs Macrotasks)
// =====================
// More: ./EventLoop.js in 04-Async-and-Concurrency
// NOTE: Microtasks (Promises) always run before the next macrotask (setTimeout).
const aOrder = [];

aOrder.push("1: Synchronous");

setTimeout(() => {
    aOrder.push("4: Macrotask");
    console.log(aOrder.join(", ")); // => 1: Synchronous, 2: Synchronous, 3: Microtask, 4: Macrotask
}, 0);

Promise.resolve().then(() => aOrder.push("3: Microtask"));

aOrder.push("2: Synchronous");

// =====================
// WeakMap & WeakSet
// =====================
// More: ./WeakReferences.js in 08-Performance-and-Memory
// Keys are objects or symbols (ES2023, but not from Symbol.for()), and an entry can be garbage-collected when no
// other reference to its key exists
const oWeakMap = new WeakMap();
const oKeyObject = {};

oWeakMap.set(oKeyObject, "Some Metadata");
oWeakMap.get(oKeyObject); // => "Some Metadata"

const oWeakSet = new WeakSet();
oWeakSet.add(oKeyObject);
oWeakSet.has(oKeyObject); // => true
