import { runInNewContext } from "node:vm";

// Lookup: The Object First, Then Its Prototype, Then the Next One
const oAnimal = { Legs: 4, describe() { return `${this.Name}: ${this.Legs}`; } };
const oBird = Object.create(oAnimal);
oBird.Name = "Bird";

oBird.Legs;                                                       // => 4 (found on oAnimal)
oBird.Wings;                                                      // => undefined (not found anywhere)
Object.getPrototypeOf(oBird) === oAnimal;                         // => true
Object.getPrototypeOf(oAnimal) === Object.prototype;              // => true
Object.getPrototypeOf(Object.prototype);                          // => null

// Shadowing: Writing Creates an Own Property, the Prototype Stays as It Is
oBird.Legs = 2;
oBird.describe();             // => Bird: 2
oAnimal.Legs;                 // => 4
delete oBird.Legs;
oBird.Legs;                   // => 4 (the inherited value is visible again)

// Own or Inherited: hasOwn and Object.keys Ask Only the Object, in and for...in the Whole Chain
Object.hasOwn(oBird, "Legs");  // => false
"Legs" in oBird;               // => true
Object.keys(oBird);            // => ["Name"]
for (const sKey in oBird) {
    console.log(sKey);         // => Name, Legs, describe
}

// Trap: An Array on the Prototype Belongs to All Objects
// NOTE: push() reads the array and changes it. Nothing is assigned, so no own property is created.
const oBasePlayer = { Points: 0, Games: [] };
const oAnna = Object.create(oBasePlayer);
const oJohn = Object.create(oBasePlayer);
oAnna.Points += 1;
oAnna.Games.push("Chess");

oJohn.Points;  // => 0
oJohn.Games;   // => ["Chess"]

// Trap: A Read-Only Property on the Prototype Stops the Assignment, Too
const oFrozen = Object.freeze({ Currency: "EUR" });
const oPrice = Object.create(oFrozen);
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return oError.name;
    }
}
getError(() => { oPrice.Currency = "USD"; });  // => TypeError (without strict mode it is silent)
Object.defineProperty(oPrice, "Currency", { value: "USD" }).Currency;  // => USD (defining does not ask the chain)

// Setter on the Prototype: It Runs Instead of Creating a Property
const oTemperature = { set Celsius(fValue) { this.Kelvin = fValue + 273; } };
const oRoom = Object.create(oTemperature);
oRoom.Celsius = 20;
Object.keys(oRoom);  // => ["Kelvin"]

// w/out Prototype: Nothing Is Inherited, Good for a Table w/ Free Keys
const oTable = Object.create(null);
"toString" in oTable;          // => false
"toString" in {};              // => true
({ __proto__: null }) instanceof Object;  // => false (the same w/ a literal)

// Constructor Function: new Connects the Object w/ the Property "prototype"
function OldCar(sName) {
    this.Name = sName;
}
OldCar.prototype.present = function () { return `I have a ${this.Name}`; };
const oOldCar = new OldCar("Opel");

Object.getPrototypeOf(oOldCar) === OldCar.prototype;       // => true
Object.getPrototypeOf(OldCar) === Function.prototype;      // => true (the chain of the function itself)
oOldCar.constructor === OldCar;                            // => true (inherited)

// Class: The Same Chain, but w/ More Rules
class Car {
    constructor(sName) { this.Name = sName; }
    present() { return `I have a ${this.Name}`; }
    static create(sName) { return new this(sName); }
}
class Taxi extends Car {
    present() { return `${super.present()}, a taxi`; }
}
typeof Car;                                               // => function
Object.hasOwn(Car.prototype, "present");                  // => true
Object.keys(Car.prototype);                               // => [] (methods are not enumerable)
Object.keys(OldCar.prototype);                            // => ["present"]
getError(() => Car("Opel"));                              // => TypeError (a class needs new)
Object.getPrototypeOf(Taxi.prototype) === Car.prototype;  // => true
Object.getPrototypeOf(Taxi) === Car;                      // => true (static members are inherited, too)
Taxi.create("Ford").present();                            // => I have a Ford, a taxi

// super: Starts above the Object Where the Method Was Written, Not above this
const oOther = { Name: "Bus", present: Taxi.prototype.present };
oOther.present();  // => I have a Bus, a taxi

// Trap: A New Object as "prototype" Reaches Only Later Objects
const oBefore = new OldCar("Fiat");
OldCar.prototype = { present: () => "new" };
const oAfter = new OldCar("Fiat");

oBefore.present();               // => I have a Fiat
oAfter.present();                // => new
oBefore instanceof OldCar;       // => false
oAfter.constructor === OldCar;   // => false (the new object has no own "constructor")

// instanceof: Looks for the Property "prototype" in the Chain, Not for the Origin
const oFake = Object.create(Car.prototype);
oFake instanceof Car;  // => true (the constructor never ran)
oFake.Name;            // => undefined

// Trap: An Object from Another Realm (a Frame, a vm Context) Has Other Prototypes
const aForeign = runInNewContext("[1, 2]");
aForeign instanceof Array;  // => false
Array.isArray(aForeign);    // => true

// Change the Prototype: Only of a Normal Object, and Never in a Circle
const oParent = {};
const oChild = Object.create(oParent);
getError(() => Object.setPrototypeOf(oParent, oChild));            // => TypeError
getError(() => Object.setPrototypeOf(Object.freeze({}), oParent));  // => TypeError
Object.setPrototypeOf(oParent, oAnimal) === oParent;               // => true
oChild.Legs;                                                       // => 4

// Cost: setPrototypeOf against Object.create, a Ratio Instead of a Time
// NOTE: Both ways run first without measuring, their order changes, and the result is used.
// See ./Benchmarking.js in 08.
const oMethods = { getValue() { return this.Value; } };
const oWays = {
    Create: (i) => { const oItem = Object.create(oMethods); oItem.Value = i; return oItem; },
    Change: (i) => Object.setPrototypeOf({ Value: i }, oMethods)
};
let iSum = 0;
function measure(sWay) {
    const fStart = performance.now();
    for (let i = 0; i < 20_000; i += 1) {
        iSum += oWays[sWay](i).getValue();
    }
    return performance.now() - fStart;
}
function getMedian(aValues) {
    return aValues.toSorted((fA, fB) => fA - fB)[Math.floor(aValues.length / 2)];
}
const oTimes = { Create: [], Change: [] };
for (let i = 0; i < 30; i += 1) {
    for (const sWay of i % 2 ? ["Create", "Change"] : ["Change", "Create"]) {
        const fTime = measure(sWay);
        if (i >= 10) {
            oTimes[sWay].push(fTime);
        }
    }
}
getMedian(oTimes.Change) > 2 * getMedian(oTimes.Create);  // => true
getMedian(oTimes.Change) / getMedian(oTimes.Create);      // => e.g. 6
