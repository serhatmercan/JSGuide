// Proxy: An Object in Front of Another One, Traps Catch the Operations
const aLog = [];
const oLogged = new Proxy({ Name: "Pen", Price: 2 }, {
    get(oTarget, xKey, oReceiver) {
        aLog.push(`get ${String(xKey)}`);  // a key can be a symbol
        return Reflect.get(oTarget, xKey, oReceiver);
    },
    has(oTarget, xKey) {
        aLog.push(`has ${String(xKey)}`);
        return Reflect.has(oTarget, xKey);
    },
    deleteProperty(oTarget, xKey) {
        aLog.push(`delete ${String(xKey)}`);
        return Reflect.deleteProperty(oTarget, xKey);
    }
});
oLogged.Name;          // => Pen
"Price" in oLogged;    // => true
delete oLogged.Price;  // => true
aLog;                  // => ["get Name", "has Price", "delete Price"]

// Function: The Trap apply Catches the Call
const getSum = new Proxy((iFirst, iSecond) => iFirst + iSecond, {
    apply: (work, oThis, aArguments) => Reflect.apply(work, oThis, aArguments.map(Number))
});
getSum("1", "2");  // => 3

// One Operation, Several Traps: push Sets Two Properties
const aSets = [];
const aWatched = new Proxy(["A"], {
    set(aTarget, xKey, xValue, oReceiver) {
        aSets.push(`${String(xKey)} = ${xValue}`);
        return Reflect.set(aTarget, xKey, xValue, oReceiver);
    }
});
aWatched.push("B");
aSets;                    // => ["1 = B", "length = 2"]
Array.isArray(aWatched);  // => true

// Receiver: The Object That Was Asked, Not Always the Proxy
function createPrice(get) {
    const oBase = new Proxy({ Net: 100, get Gross() { return this.Net * 1.2; } }, { get });
    return Object.assign(Object.create(oBase), { Net: 10 });  // a child of the proxy w/ its own Net
}
createPrice((oTarget, xKey) => oTarget[xKey]).Gross;  // => 120 (wrong, the getter saw the target)
createPrice(Reflect.get).Gross;                       // => 12

// Receiver: w/out It, a Child Writes into the Parent
function writeToChild(set) {
    const oTarget = { Color: "red" };
    const oChild = Object.create(new Proxy(oTarget, { set }));
    oChild.Color = "blue";
    return [oTarget.Color, Object.hasOwn(oChild, "Color")];
}
writeToChild((oTarget, xKey, xValue) => Reflect.set(oTarget, xKey, xValue));  // => ["blue", false]
writeToChild(Reflect.set);                                                    // => ["red", true]

// Reflect: true or false Instead of an Error
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
const oFrozen = Object.freeze({ ID: 1 });
Reflect.defineProperty(oFrozen, "ID", { value: 2 });                                 // => false
getError(() => Object.defineProperty(oFrozen, "ID", { value: 2 })).split(":")[0];    // => TypeError
Reflect.ownKeys({ A: 1, [Symbol("b")]: 2 }).length;                                  // => 2

// Validation: Refuse a Wrong Value at the Assignment
// NOTE: Only for objects inside the program. For data from outside use a schema, see RuntimeValidation (planned, 11).
function createChecked(oTarget, oRules) {
    return new Proxy(oTarget, {
        set(oObject, xKey, xValue, oReceiver) {
            if (!Object.hasOwn(oRules, xKey)) {
                throw new TypeError(`Unknown property ${String(xKey)}`);
            }
            if (!oRules[xKey](xValue)) {
                throw new TypeError(`Wrong value for ${xKey}`);
            }
            return Reflect.set(oObject, xKey, xValue, oReceiver);
        }
    });
}
const oItem = createChecked({ Price: 2 }, { Price: (xValue) => Number.isFinite(xValue) && xValue >= 0 });

oItem.Price = 3;
oItem.Price;                               // => 3
getError(() => { oItem.Price = "4"; });    // => TypeError: Wrong value for Price
getError(() => { oItem.Prize = 4; });      // => TypeError: Unknown property Prize

// Trap: A Definition Goes Past the Trap set
Object.defineProperty(oItem, "Price", { value: "not checked" });
oItem.Price;  // => not checked

// Trap: The set Trap Must Return true
// NOTE: Strict code (modules, classes) gets an error. This file is CommonJS, so without "use strict" nothing happens.
const oSilent = new Proxy({}, { set() {} });
oSilent.A = 1;
oSilent.A;                                                         // => undefined
getError(() => { "use strict"; oSilent.A = 1; }).split(":")[0];    // => TypeError
Reflect.set(oSilent, "A", 1);                                      // => false

// Observe: Report Each Change, Also in Nested Objects
// NOTE: The WeakMap gives the same proxy for the same object, otherwise oState.User === oState.User is false.
// NOTE: delete and Object.defineProperty() are not reported. That needs the traps deleteProperty and defineProperty.
function observe(oRoot, notify) {
    const oProxies = new WeakMap();
    const wrap = (oObject, sPath) => {
        if (!oProxies.has(oObject)) {
            oProxies.set(oObject, new Proxy(oObject, {
                get(oTarget, xKey, oReceiver) {
                    const xValue = Reflect.get(oTarget, xKey, oReceiver);
                    const bNested = xValue !== null && typeof xValue === "object"
                        && (Array.isArray(xValue) || Object.getPrototypeOf(xValue) === Object.prototype);
                    return bNested && Object.hasOwn(oTarget, xKey) ? wrap(xValue, `${sPath}${String(xKey)}.`) : xValue;
                },
                set(oTarget, xKey, xValue, oReceiver) {
                    const xOld = oTarget[xKey];
                    const bSet = Reflect.set(oTarget, xKey, xValue, oReceiver);
                    if (bSet && !Object.is(xOld, xValue)) {
                        notify(`${sPath}${String(xKey)}: ${xOld} -> ${xValue}`);
                    }
                    return bSet;
                }
            }));
        }
        return oProxies.get(oObject);
    };
    return wrap(oRoot, "");
}
const aChanges = [];
const oRaw = { Count: 0, User: { Name: "John" } };
const oState = observe(oRaw, (sChange) => aChanges.push(sChange));

oState.Count = 1;
oState.Count = 1;             // no change, no report
oState.User.Name = "Anna";
aChanges;                     // => ["Count: 0 -> 1", "User.Name: John -> Anna"]
oState.User === oState.User;  // => true
oState.User = null;
oState.User;                  // => null (no object, so no proxy)

// Trap: The Proxy Is Another Object, and Changes on the Original Are Not Seen
oState === oRaw;               // => false
new Set([oRaw]).has(oState);   // => false
oRaw.Count = 99;
aChanges.length;               // => 3 (Count, User.Name and User, but not 99)

// Invariants: A Proxy Cannot Lie about Fixed Properties
// NOTE: See PropertyDescriptors (planned, 02) for the attributes behind freeze.
const getName = (run) => getError(run).split(":")[0];
const oLiar = new Proxy(Object.freeze({ ID: 1 }), {
    get: () => 2,
    has: () => false,
    ownKeys: () => [],
    deleteProperty: () => true
});
getName(() => String(oLiar.ID));             // => TypeError
getName(() => String("ID" in oLiar));        // => TypeError
getName(() => String(Object.keys(oLiar)));   // => TypeError
getName(() => String(delete oLiar.ID));      // => TypeError
oLiar.Other;                                 // => 2 (not fixed, so any answer is allowed)

// Trap: A Deep Proxy around a Frozen Object Breaks the Same Rule
const oDeep = new Proxy(Object.freeze({ User: {} }), {
    get: (oTarget, xKey) => new Proxy(oTarget[xKey], {})
});
getName(() => String(oDeep.User));  // => TypeError

// Trap: Private Members and Map Belong to the Original, Not to the Proxy
class Account {
    #iBalance = 50;
    getBalance() { return this.#iBalance; }
}
const oAccount = new Proxy(new Account(), {});
const oMap = new Proxy(new Map([["A", 1]]), {});

oAccount instanceof Account;         // => true
getName(() => oAccount.getBalance());  // => TypeError
getName(() => oMap.get("A"));          // => TypeError
getName(() => oMap.size);              // => TypeError

// Answer: Read from the Original, and Call Methods on It
// NOTE: A method now sees the original as this, so calls inside the class do not reach the traps.
function wrapNative(oObject) {
    return new Proxy(oObject, {
        get(oTarget, xKey) {
            const xValue = Reflect.get(oTarget, xKey, oTarget);
            return typeof xValue === "function"
                ? (...aArguments) => Reflect.apply(xValue, oTarget, aArguments)
                : xValue;
        }
    });
}
wrapNative(new Account()).getBalance();     // => 50
wrapNative(new Map([["A", 1]])).get("A");   // => 1
wrapNative(new Map([["A", 1]])).size;       // => 1

// Trap: structuredClone Refuses a Proxy
getError(() => structuredClone(oState)).split(":")[0];  // => DataCloneError

// Revocable: Lend an Object and Take It Back
const { proxy: oLent, revoke } = Proxy.revocable({ Key: "xxx" }, {});
oLent.Key;               // => xxx
revoke();
getName(() => oLent.Key);  // => TypeError

// Cost: A Proxy against the Plain Object, a Ratio Instead of a Time
// NOTE: All ways run first without measuring, their order changes, and the result is used.
// See ./Benchmarking.js in 08.
const oPlain = { Value: 1 };
const oEmpty = new Proxy({ Value: 1 }, {});
const oTrapped = new Proxy({ Value: 1 }, { get: (oTarget, xKey, oReceiver) => Reflect.get(oTarget, xKey, oReceiver) });
let iSum = 0;
const oWays = {
    Plain: () => { for (let i = 0; i < 20_000; i += 1) { iSum += oPlain.Value; } },
    Empty: () => { for (let i = 0; i < 20_000; i += 1) { iSum += oEmpty.Value; } },
    Trapped: () => { for (let i = 0; i < 20_000; i += 1) { iSum += oTrapped.Value; } }
};
function measure(run) {
    const fStart = performance.now();
    run();
    return performance.now() - fStart;
}
function getMedian(aValues) {
    return aValues.toSorted((fA, fB) => fA - fB)[Math.floor(aValues.length / 2)];
}
const oTimes = { Plain: [], Empty: [], Trapped: [] };
const aWays = Object.keys(oWays);
for (let i = 0; i < 60; i += 1) {
    aWays.push(aWays.shift());
    for (const sWay of aWays) {
        const fTime = measure(oWays[sWay]);
        if (i >= 20) {
            oTimes[sWay].push(fTime);
        }
    }
}
getMedian(oTimes.Empty) > 2 * getMedian(oTimes.Plain);    // => true
getMedian(oTimes.Trapped) > 4 * getMedian(oTimes.Plain);  // => true
getMedian(oTimes.Empty) / getMedian(oTimes.Plain);        // => e.g. 10
getMedian(oTimes.Trapped) / getMedian(oTimes.Plain);      // => e.g. 23
