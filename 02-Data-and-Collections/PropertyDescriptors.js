// Descriptor: Every Property Has More Than a Value
const oUser = { Name: "John" };
Object.getOwnPropertyDescriptor(oUser, "Name");
// => { value: "John", writable: true, enumerable: true, configurable: true }

// Define: What You Leave Out Is false
const oItem = {};
Object.defineProperty(oItem, "ID", { value: 1 });
Object.getOwnPropertyDescriptor(oItem, "ID");
// => { value: 1, writable: false, enumerable: false, configurable: false }

// Enumerable: A Hidden Property Is There, but Lists and Copies Skip It
oItem.ID;                           // => 1
Object.keys(oItem);                 // => []
JSON.stringify(oItem);              // => {}
"ID" in { ...oItem };               // => false
Object.getOwnPropertyNames(oItem);  // => ["ID"]

// Define Again: An Existing Property Keeps What You Leave Out
Object.defineProperty(oUser, "Name", { writable: false });
Object.getOwnPropertyDescriptor(oUser, "Name");
// => { value: "John", writable: false, enumerable: true, configurable: true }

// Trap: A Write That Fails Is Silent, Only Strict Code Gets an Error
// NOTE: Modules and classes are always strict. This file is CommonJS, so it is not.
function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}
oUser.Name = "Anna";
oUser.Name;                                                   // => John
getErrorName(() => { oUser.Name = "Anna"; });                 // => no error
getErrorName(() => { "use strict"; oUser.Name = "Anna"; });  // => TypeError

// Configurable: false Closes the Property for Good
// NOTE: Object.defineProperty always throws, also in code that is not strict.
getErrorName(() => Object.defineProperty(oItem, "ID", { value: 2 }));          // => TypeError
getErrorName(() => Object.defineProperty(oItem, "ID", { enumerable: true }));  // => TypeError
getErrorName(() => { "use strict"; delete oItem.ID; });                       // => TypeError

// Accessor: A Getter and a Setter Instead of a Value
const oCircle = { Radius: 2 };
Object.defineProperty(oCircle, "Diameter", {
    get() { return this.Radius * 2; },
    set(fValue) { this.Radius = fValue / 2; },
    enumerable: true
});
oCircle.Diameter;       // => 4
oCircle.Diameter = 10;
oCircle.Radius;         // => 5
getErrorName(() => Object.defineProperty({}, "A", { value: 1, get() { return 1; } }));  // => TypeError (either or)

// Assign: Calls the Setter That Is There
// Define: Replaces the Property
const oLog = [];
const createTarget = () => ({ set Name(sName) { oLog.push(sName); } });

const oAssigned = createTarget();
oAssigned.Name = "John";
oLog;            // => ["John"]
oAssigned.Name;  // => undefined (there is no getter)

const oDefined = createTarget();
Object.defineProperty(oDefined, "Name", { value: "Anna" });
oLog;           // => ["John"] (not called)
oDefined.Name;  // => Anna

// Trap: A Read-Only Property of the Prototype Also Blocks the Child
const oDefaults = Object.freeze({ Currency: "EUR" });
const oPrice = Object.create(oDefaults);
oPrice.Currency = "USD";
oPrice.Currency;  // => EUR

// Answer: Define Creates an Own Property
// NOTE: The same trap can hit an own "toString" after Object.freeze(Object.prototype).
// See ../07-Security/PrototypePollution.md.
Object.defineProperty(oPrice, "Currency", { value: "USD", writable: true, enumerable: true, configurable: true });
oPrice.Currency;  // => USD

// Three Levels: Each One Forbids More
const tryAll = (oObject) => {
    oObject.New = 1;     // add
    delete oObject.Old;  // delete
    oObject.Name = "B";  // change
    return oObject;
};
tryAll(Object.preventExtensions({ Name: "A", Old: 1 }));  // => { Name: "B" }
tryAll(Object.seal({ Name: "A", Old: 1 }));               // => { Name: "B", Old: 1 }
tryAll(Object.freeze({ Name: "A", Old: 1 }));             // => { Name: "A", Old: 1 }

// Check: isExtensible, isSealed, isFrozen
const oConfig = Object.freeze({ Port: 80, Options: { Debug: false } });
Object.isExtensible(oConfig);                         // => false
Object.isSealed(oConfig);                             // => true
Object.isFrozen(oConfig);                             // => true
Object.isFrozen(Object.seal({ Port: 80 }));          // => false
Object.isFrozen(Object.preventExtensions({}));       // => true (nothing in it that could change)

// Trap: freeze Changes the Object Itself and Gives It Back, It Is Not a Copy
const oSource = { Port: 80 };
Object.freeze(oSource) === oSource;  // => true

// Trap: Frozen Only at the Top
oConfig.Options.Debug = true;
oConfig.Options.Debug;  // => true

// Deep Freeze: Children First, w/ a Way out of Cycles
// NOTE: Only for your own plain data. An object of a library may need to change itself. A typed array w/ elements
// ends in a TypeError, as w/ Object.freeze itself.
function freezeDeep(oObject, oSeen = new WeakSet()) {
    if (typeof oObject !== "object" || oObject === null || oSeen.has(oObject)) {
        return oObject;
    }
    oSeen.add(oObject);
    for (const xKey of Reflect.ownKeys(oObject)) {
        const oDescriptor = Object.getOwnPropertyDescriptor(oObject, xKey);
        freezeDeep(oDescriptor.value, oSeen);  // undefined for a getter, so the getter does not run
    }
    return Object.freeze(oObject);
}
const oSettings = freezeDeep({ Options: { Debug: false }, Ports: [80, 443] });
oSettings.Options.Debug = true;
oSettings.Options.Debug;                     // => false
getErrorName(() => oSettings.Ports.push(1));  // => TypeError (array methods always throw)

// Trap: What freeze Does Not Stop
const oMap = Object.freeze(new Map());
oMap.set("Key", 1);
oMap.size;  // => 1 (the content of a Map is no property)

class Counter {
    #iCount = 0;
    add() { return ++this.#iCount; }
}
Object.freeze(new Counter()).add();  // => 1 (a private member is no property either)

const oCircleFrozen = Object.freeze({ Data: { Size: 1 }, set Size(iSize) { this.Data.Size = iSize; } });
oCircleFrozen.Size = 5;
oCircleFrozen.Data.Size;                             // => 5 (the setter still runs)
getErrorName(() => Object.freeze(new Uint8Array(1)));  // => TypeError (not possible for typed arrays w/ elements)

// Order: Integer Keys First, Then Text in the Order of Creation, Symbols Last
const oMixed = { b: 1, [Symbol("id")]: 1, 10: 1, a: 1, 2: 1, "01": 1 };
Object.keys(oMixed);                                        // => ["2", "10", "b", "a", "01"]
Reflect.ownKeys(oMixed).map((xKey) => typeof xKey).at(-1);  // => symbol

// Trap: Numbers as Keys Lose Your Order
const aRanking = [["30", "John"], ["7", "Anna"]];
Object.values(Object.fromEntries(aRanking));  // => ["Anna", "John"]
[...new Map(aRanking).values()];              // => ["John", "Anna"]

// Object.create(null): An Object That Inherits Nothing
const oWords = Object.create(null);
"constructor" in {};      // => true
"constructor" in oWords;  // => false
oWords.constructor = 1;
Object.keys(oWords);      // => ["constructor"]

// Trap: It Has No Methods, So Conversion to Text Fails
getErrorName(() => String(oWords));  // => TypeError
JSON.stringify(oWords);             // => {"constructor":1}

// Copy w/ Getters: Spread Calls Them, Descriptors Keep Them
const oPerson = {
    First: "John",
    Last: "Doe",
    get Full() { return `${this.First} ${this.Last}`; }
};
const oSpread = { ...oPerson };
oSpread.First = "Anna";
oSpread.Full;  // => John Doe (the value from the moment of the copy)

const oCopy = Object.create(Object.getPrototypeOf(oPerson), Object.getOwnPropertyDescriptors(oPerson));
oCopy.First = "Anna";
oCopy.Full;  // => Anna Doe
