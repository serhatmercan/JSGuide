// Private Members: Only the Code inside the Class Reaches Them
class Account {
    #iBalance = 0;
    #aLog = [];

    get Balance() { return this.#iBalance; }

    deposit(iAmount) {
        this.#check(iAmount);
        this.#iBalance += iAmount;
        this.#aLog.push(iAmount);
        return this;
    }
    isRicherThan(oOther) {
        return this.#iBalance > oOther.#iBalance;  // private means "this class", not "this object"
    }
    #check(iAmount) {
        if (!(iAmount > 0)) {
            throw new RangeError("The amount must be positive");
        }
    }
    static isAccount(xValue) {
        return typeof xValue === "object" && xValue !== null && #iBalance in xValue;
    }
}
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
const oAccount = new Account().deposit(50);

oAccount.Balance;                              // => 50
oAccount.isRicherThan(new Account());          // => true
getError(() => oAccount.deposit(-1));          // => RangeError: The amount must be positive
oAccount["#iBalance"];                         // => undefined (a private name is not a text)
Object.keys(oAccount);                         // => []
JSON.stringify(oAccount);                      // => {}
getError(() => new Function("o", "o.#iBalance")).split(":")[0];  // => SyntaxError (found before the code runs)

// NOTE: Before private members, a WeakMap kept such data outside the object, see ./WeakReferences.js in 08.

// Brand Check: #name in Object Proves That the Class Built It, instanceof Does Not
const oFake = Object.create(Account.prototype);

oFake instanceof Account;            // => true
Account.isAccount(oFake);            // => false
Account.isAccount(oAccount);         // => true
getError(() => oFake.Balance).split(":")[0];  // => TypeError

// Trap: A Copy Has No Private Members
const oCopy = structuredClone(oAccount);
oCopy instanceof Account;            // => false
Object.keys({ ...oAccount });        // => []

// Static Block: Prepare Static Members Once, w/ try and Private Access
let readLog;
class Settings {
    static Values;
    #sSecret = "xxx";

    static {
        try {
            this.Values = JSON.parse("{ broken");
        } catch {
            this.Values = { Language: "en" };
        }
        readLog = (oSettings) => oSettings.#sSecret.length;  // a function outside gets access
    }
}
Settings.Values.Language;  // => en
readLog(new Settings());   // => 3

// Trap: A Private Static Member through a Child Class
// NOTE: this is the child class here, and the private member exists only on the parent class.
class Counter {
    static #iCount = 0;
    static addWrong() { return this.#iCount += 1; }
    static addRight() { return Counter.#iCount += 1; }
}
class ChildCounter extends Counter {}

Counter.addWrong();                                       // => 1
getError(() => ChildCounter.addWrong()).split(":")[0];    // => TypeError
ChildCounter.addRight();                                  // => 2

// Order: Parent Fields, Parent Constructor, Child Fields, Child Constructor
const aSteps = [];
const addStep = (sStep) => { aSteps.push(sStep); return sStep; };
class Parent {
    ParentField = addStep("parent field");
    constructor() { addStep("parent constructor"); }
}
class Child extends Parent {
    ChildField = addStep("child field");
    constructor() {
        super();
        addStep("child constructor");
    }
}
new Child();
aSteps;  // => ["parent field", "parent constructor", "child field", "child constructor"]

// Trap: The Parent Constructor Calls a Method of the Child, but the Child Has No Fields Yet
class View {
    constructor() { this.init(); }
    init() {}
}
class ListView extends View {
    Rows = [];
    Title;
    init() {
        this.SeenRows = this.Rows;
        this.Title = "Orders";
    }
}
const oView = new ListView();
oView.SeenRows;  // => undefined (init ran before the fields)
oView.Title;     // => undefined (the field without a value came later and removed "Orders")

// Answer: Build First, Then Start
class SafeView {
    static create(...aArguments) {
        const oNew = new this(...aArguments);
        oNew.init();
        return oNew;
    }
    init() {}
}
class SafeListView extends SafeView {
    Rows = [];
    init() { this.Rows.push("first row"); }
}
SafeListView.create().Rows;  // => ["first row"]

// Trap: A Field Is Defined, Not Assigned, So an Inherited Setter Does Not Run
class Base {
    set Size(iSize) { this.Stored = iSize * 10; }
}
class WithField extends Base { Size = 1; }
class WithAssignment extends Base {
    constructor() {
        super();
        this.Size = 1;
    }
}
new WithField().Stored;       // => undefined
new WithAssignment().Stored;  // => 10

// extends Error: The Name Must Be Set
class PlainError extends Error {}
class OrderError extends Error {
    static { this.prototype.name = "OrderError"; }
    constructor(sMessage, { OrderID: sOrderID, ...oOptions } = {}) {
        super(sMessage, oOptions);
        this.OrderID = sOrderID;
    }
}
const oError = new OrderError("Not saved", { OrderID: "4711", cause: new Error("Timeout") });

String(new PlainError("Not saved"));  // => Error: Not saved
String(oError);                       // => OrderError: Not saved
oError.cause.message;                 // => Timeout
oError instanceof OrderError && oError instanceof Error;  // => true
Object.keys(oError);                  // => ["OrderID"] (the name on the prototype is not listed)

// extends Array: Old Methods Give the Child Class, New Ones a Plain Array
class List extends Array {
    get Last() { return this.at(-1); }
}
const oList = List.of(3, 1, 2);

oList.Last;                                // => 2
oList.map((i) => i * 2) instanceof List;   // => true
oList.toSorted() instanceof List;          // => false

// Trap: map Calls the Constructor of the Child w/ a Length
class NamedList extends Array {
    constructor(sName, ...aItems) {
        super(...aItems);
        this.Name = sName;
    }
}
new NamedList("Orders", "A", "B").map((sItem) => sItem).Name;  // => 2 (the length became the name)

// Trap: The Constructor of Map Calls the Method set of the Child
class ReadOnlyMap extends Map {
    set() { throw new TypeError("Read only"); }
}
getError(() => new ReadOnlyMap([["a", 1]]));  // => TypeError: Read only

// Composition: The Object Has a Map, and Shows Only What It Wants to Show
class PriceList {
    #oPrices;
    constructor(aEntries) { this.#oPrices = new Map(aEntries); }
    getPrice(sName) { return this.#oPrices.get(sName) ?? 0; }
}
const oPriceList = new PriceList([["Pen", 2]]);

oPriceList.getPrice("Pen");  // => 2
"set" in oPriceList;         // => false

// Mixin: A Function That Takes a Class and Returns a Child of It
const withTags = (Parent) => class extends Parent {
    #oTags = new Set();
    addTag(sTag) { this.#oTags.add(sTag); return this; }
    get Tags() { return [...this.#oTags]; }
};
const withDescription = (Parent) => class extends Parent {
    describe() { return `${this.Name} (${this.Tags.join(", ")})`; }
};
class Article { constructor(sName) { this.Name = sName; } }
class TaggedArticle extends withDescription(withTags(Article)) {}

new TaggedArticle("Pen").addTag("blue").addTag("new").describe();  // => Pen (blue, new)

// Abstract Class: new.target Is the Class after new
class Shape {
    constructor() {
        if (new.target === Shape) {
            throw new TypeError("Shape is abstract");
        }
    }
}
class Circle extends Shape {}
getError(() => new Shape());      // => TypeError: Shape is abstract
new Circle() instanceof Shape;    // => true
