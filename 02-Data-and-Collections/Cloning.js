// Assignment: No Copy, a Second Name for the Same Object
const oOrder = { ID: 1, Address: { City: "Rome" } };
const oSame = oOrder;
oSame === oOrder;  // => true

// Shallow Copy: A New Object, the Nested Ones Are Shared
const oShallow = { ...oOrder };
oShallow === oOrder;                  // => false
oShallow.Address === oOrder.Address;  // => true
oShallow.ID = 2;
oOrder.ID;            // => 1
oShallow.Address.City = "Oslo";
oOrder.Address.City;  // => Oslo (changed in both)

// More Shallow Copies
const aItems = [{ ID: 1 }];
[[...aItems], aItems.slice(), Array.from(aItems)].every((aCopy) => aCopy[0] === aItems[0]);  // => true
const oMap = new Map([["A", aItems]]);
new Map(oMap).get("A") === aItems;  // => true

// Object.assign: Writes into an Object That Exists
// NOTE: It assigns, so a setter of the target runs. Spread defines new properties.
const oLog = [];
const oTarget = { set Name(sName) { oLog.push(sName); } };
Object.assign(oTarget, { Name: "John" });
oLog;                                   // => ["John"]
({ ...oTarget, Name: "Anna" }).Name;    // => Anna
oLog;                                   // => ["John"]

// Trap: Spread of a Class Instance Gives a Plain Object
class Money {
    constructor(fValue, sCurrency) {
        this.Value = fValue;
        this.Currency = sCurrency;
    }
    get Text() { return `${this.Value} ${this.Currency}`; }
}
const oMoney = new Money(5, "EUR");
({ ...oMoney }) instanceof Money;  // => false
({ ...oMoney }).Text;              // => undefined (the getter belongs to the prototype)

// JSON: Works for Plain Data and Loses the Rest w/out an Error
const oMixed = {
    Text: undefined,
    Value: NaN,
    Date: new Date(0),
    Tags: new Set(["a"]),
    Pattern: /a/g,
    run() {}
};
JSON.parse(JSON.stringify(oMixed));
// => { Value: null, Date: "1970-01-01T00:00:00.000Z", Tags: {}, Pattern: {} }

// JSON: A Cycle or a BigInt Ends in an Error
function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}
const oCycle = {};
oCycle.Self = oCycle;
getErrorName(() => JSON.stringify(oCycle));  // => TypeError
getErrorName(() => JSON.stringify(1n));      // => TypeError

// structuredClone: Keeps Date, Map, Set, undefined, NaN, BigInt, Cycles and Shared Objects
const oDeep = structuredClone({ Date: new Date(0), Tags: new Set(["a"]), Text: undefined, Value: NaN, Big: 1n });
oDeep.Date.getTime();  // => 0
oDeep.Tags.has("a");   // => true
"Text" in oDeep;       // => true
oDeep.Value;           // => NaN
oDeep.Big;             // => 1n
const oCycleCopy = structuredClone(oCycle);
oCycleCopy.Self === oCycleCopy;  // => true
const [oFirst, oSecond] = structuredClone([oOrder, oOrder]);
oFirst === oSecond;              // => true (one object before, one object after)
// NOTE: A deep copy written by hand, w/ cycles, is in ./Recursion.js in 03.

// Trap: structuredClone Loses the Class, Getters, freeze and Symbol Keys w/out an Error
const oMoneyClone = structuredClone(oMoney);
oMoneyClone instanceof Money;  // => false
oMoneyClone;                   // => { Value: 5, Currency: "EUR" }
Object.getOwnPropertyDescriptor(structuredClone({ get Name() { return "John"; } }), "Name").value;  // => John
Object.isFrozen(structuredClone(Object.freeze({ ID: 1 })));                // => false
Object.getOwnPropertySymbols(structuredClone({ [Symbol("ID")]: 1 })).length;  // => 0

// Trap: Functions, Symbols as Values, Proxies and WeakMaps End in an Error
[
    { run() {} },
    { Type: Symbol("open") },
    new Proxy({}, {}),
    new WeakMap()
].map((xValue) => getErrorName(() => structuredClone(xValue)));
// => ["DataCloneError", "DataCloneError", "DataCloneError", "DataCloneError"]

// Error: Name of a Built-In Error, Message and Cause Stay, Own Class and Fields Do Not
class NotFoundError extends Error {
    name = "NotFoundError";
    Code = 404;
}
const oErrorClone = structuredClone(new NotFoundError("No user", { cause: "ID 9" }));
oErrorClone.name;     // => Error
oErrorClone.message;  // => No user
oErrorClone.Code;     // => undefined
oErrorClone.cause;    // => ID 9 (the specification leaves this open, Node.js keeps it)
structuredClone(new RangeError("Too long")).name;  // => RangeError

// Answer: A Class Knows How to Copy Itself
class Cart {
    #aItems;
    constructor(aItems) {
        this.#aItems = structuredClone(aItems);  // plain data inside, so the class is not lost
    }
    add(oItem) { return new Cart([...this.#aItems, oItem]); }
    copy() { return new Cart(this.#aItems); }
    get Count() { return this.#aItems.length; }
}
const oCart = new Cart([{ ID: 1 }]);
const oCartCopy = oCart.copy();
oCartCopy instanceof Cart;           // => true
[oCart.add({ ID: 2 }).Count, oCart.Count];  // => [2, 1]

// Nested Update: Copy Only the Path to the Change, Share the Rest
const oState = {
    User: { Name: "John", Address: { City: "Rome", Zip: "00100" } },
    Items: [{ ID: 1, Count: 1 }, { ID: 2, Count: 5 }]
};
const oMoved = {
    ...oState,
    User: { ...oState.User, Address: { ...oState.User.Address, City: "Oslo" } }
};
oMoved.User.Address;            // => { City: "Oslo", Zip: "00100" }
oState.User.Address.City;       // => Rome
oMoved.Items === oState.Items;  // => true (not copied, because nothing in it has changed)

// Nested Update in a List
const oCounted = { ...oState, Items: oState.Items.map((oItem) => (oItem.ID === 2 ? { ...oItem, Count: 6 } : oItem)) };
oCounted.Items[1].Count;                 // => 6
oState.Items[1].Count;                   // => 5
oCounted.Items[0] === oState.Items[0];   // => true
oCounted.User === oState.User;           // => true

// Why It Helps: "Has It Changed?" Is One Comparison
const hasChanged = (sPart, oOld, oNew) => oOld[sPart] !== oNew[sPart];
hasChanged("User", oState, oMoved);                    // => true
hasChanged("Items", oState, oMoved);                   // => false
hasChanged("Items", oState, structuredClone(oState));  // => true (a full copy looks changed everywhere)

// Trap: A Spread at the Top Only, and the Old State Changes Too
const oWrong = { ...oState };
oWrong.User.Name = "Anna";
oState.User.Name;  // => Anna

// No Copy Needed: The Function Only Reads
const getTotal = (aList) => aList.reduce((iSum, oItem) => iSum + oItem.Count, 0);
getTotal(oState.Items);  // => 6

// No Copy Needed: The Object Is New and Nobody Else Has It
function getIndex(aList) {
    const oIndex = {};
    for (const oItem of aList) {
        oIndex[oItem.ID] = oItem.Count;  // changes only its own object
    }
    return oIndex;
}
getIndex(oState.Items);  // => { 1: 1, 2: 5 }

// Transfer: Move the Bytes Instead of Copying Them, see ./SharedMemory.js in 04
const oBuffer = new ArrayBuffer(8);
structuredClone(oBuffer, { transfer: [oBuffer] }).byteLength;  // => 8
oBuffer.byteLength;                                            // => 0
