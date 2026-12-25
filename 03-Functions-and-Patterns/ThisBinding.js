// NOTE: This file has no import, so Node.js runs it as CommonJS, where a function is strict only with "use strict".
// The body of a class is always strict.

// Rule 1: new, this Is the New Object
function Product(sName) {
    this.Name = sName;
}
new Product("Pen").Name;  // => Pen

// Rule 2: call, apply and bind, this Is the First Argument
function getLabel(sPrefix) {
    return `${sPrefix} ${this.Name}`;
}
const oPen = { Name: "Pen" };

getLabel.call(oPen, "Blue");    // => Blue Pen
getLabel.apply(oPen, ["Red"]);  // => Red Pen
getLabel.bind(oPen)("Green");   // => Green Pen

// Rule 3: A Call w/ a Dot, this Is the Object before the Dot
const oBook = { Name: "Book", getLabel };
const oShop = { Name: "Shop", Item: oBook };

oBook.getLabel("Old");       // => Old Book
oShop.Item.getLabel("New");  // => New Book (only the last object counts)

// Rule 4: A Plain Call, undefined in Strict Code, Otherwise the Global Object
function getThisStrict() {
    "use strict";
    return this;
}
function getThisSloppy() {
    return this;
}
getThisStrict();                 // => undefined
getThisSloppy() === globalThis;  // => true

// Order of the Rules: new before bind, bind before the Dot
const BoundProduct = Product.bind(oPen);
const oShelf = { Name: "Shelf", getLabel: getLabel.bind(oPen) };

new BoundProduct("Cup").Name;  // => Cup (new ignores the bound object)
oPen.Name;                     // => Pen (not changed)
oShelf.getLabel("Blue");       // => Blue Pen (the dot does not win)

// Inherited Method: this Is the Object of the Call, Not the Owner of the Method
const oSpecialBook = Object.create(oBook);
oSpecialBook.Name = "Special Book";
oSpecialBook.getLabel("A");  // => A Special Book

// Trap: The Method Leaves Its Object, and this Is Lost
class Cart {
    Items = [];
    add(sName) {
        this.Items.push(sName);
        return this.Items.length;
    }
}
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return oError.name;
    }
}
const oCart = new Cart();
const { add } = oCart;

oCart.add("Pen");                         // => 1
getError(() => add("Book"));              // => TypeError
getError(() => ["Book"].forEach(oCart.add));  // => TypeError (a callback is a plain call)

// Answers: An Arrow Function, bind, or the Second Argument of forEach
["Book"].forEach((sName) => oCart.add(sName));
["Cup"].forEach(oCart.add.bind(oCart));
["Bag"].forEach(oCart.add, oCart);
oCart.Items.join(", ");  // => Pen, Book, Cup, Bag

// Trap: A Regular Function inside a Method Has Its Own this
const oOrder = {
    Discount: 2,
    Prices: [10, 20],
    getWrong() {
        return this.Prices.map(function (iPrice) { return iPrice - this.Discount; });
    },
    getRight() {
        return this.Prices.map((iPrice) => iPrice - this.Discount);
    }
};
oOrder.getWrong();  // => [NaN, NaN]
oOrder.getRight();  // => [8, 18]

// bind: Works Only Once, Later Arguments Are Added
const getPenLabel = getLabel.bind(oPen);
getPenLabel.bind(oBook)("Blue");  // => Blue Pen
getPenLabel.bind(oBook, "Red")();  // => Red Pen

// Trap: Each bind Gives a New Function, So the Listener Is Not Removed
const oTarget = new EventTarget();
let iCalls = 0;
const oCounter = { count() { iCalls += 1; } };

oTarget.addEventListener("save", oCounter.count.bind(oCounter));
oTarget.removeEventListener("save", oCounter.count.bind(oCounter));
oTarget.dispatchEvent(new Event("save"));
iCalls;  // => 1 (the listener is still there)

// handleEvent: The Listener Is an Object, So this Is Not Lost
const oClickCounter = { Count: 0, handleEvent() { this.Count += 1; } };
oTarget.addEventListener("click", oClickCounter);
oTarget.dispatchEvent(new Event("click"));
oTarget.removeEventListener("click", oClickCounter);
oTarget.dispatchEvent(new Event("click"));
oClickCounter.Count;  // => 1

// Arrow Function: No this of Its Own, call Cannot Change It
function createReader() {
    return () => this.Name;
}
const readName = createReader.call(oPen);
readName();             // => Pen
readName.call(oBook);   // => Pen

// Trap: An Arrow Function as a Method Looks at the Code Around the Object
const oWrong = { Name: "Pen", getName: () => this.Name };
oWrong.getName();  // => undefined

// Arrow Function as a Class Field: Never Loses this, but Every Object Gets Its Own Function
class Button {
    Clicks = 0;
    click = () => { this.Clicks += 1; return this.Clicks; };
    reset() { this.Clicks = 0; }
}
const oFirst = new Button();
const oSecond = new Button();
const { click } = oFirst;

click();                            // => 1
oFirst.click === oSecond.click;     // => false
oFirst.reset === oSecond.reset;     // => true
Object.hasOwn(oFirst, "click");     // => true
"click" in Button.prototype;        // => false

// Trap: A Method of the Child Class Does Not Replace the Field
// NOTE: The field belongs to the object, the method only to the prototype. The object is asked first.
class LoudButton extends Button {
    click() { return "Click!"; }
}
new LoudButton().click();  // => 1

// Bound Once: A Getter Creates the Function When Someone Needs It
class Timer {
    #stop;
    Stopped = false;
    get stop() {
        this.#stop ??= () => { this.Stopped = true; return this.Stopped; };
        return this.#stop;
    }
}
const oTimer = new Timer();
const { stop } = oTimer;
stop();                       // => true
oTimer.stop === oTimer.stop;  // => true (can be removed as a listener)

// Callback: The Caller Decides, in Node.js a Timer Passes Itself
const oTimeout = setTimeout(function () {
    console.log(this === oTimeout);  // => true
}, 1);

// Top Level: module.exports in CommonJS, undefined in a Module
this === module.exports;                                                     // => true
import("data:text/javascript,export default typeof this").then((oModule) => oModule.default);  // => undefined
