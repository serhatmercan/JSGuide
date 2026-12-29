import { spawnSync } from "node:child_process";

// Helper: Runs a Function in a Second Process, Where collect() Starts the Garbage Collection
// NOTE: gc() exists only with --expose-gc. Without it, nobody knows when an object is freed, or if at all.
async function collect() {
    for (let i = 0; i < 2; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        gc();
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
}

function runWithGC(work, aHelpers = []) {
    const sSource = `${[collect, ...aHelpers].join("\n")}\n(${work})();`;
    const oResult = spawnSync(process.execPath, ["--expose-gc", "--eval", sSource], { encoding: "utf8" });
    if (oResult.status !== 0) {
        throw new Error(oResult.stderr);
    }
    return oResult.stdout.trim().split("\n").join(", ");
}

// WeakMap: Extra Data for an Object That Someone Else Owns
const oTotals = new WeakMap();
let iCalculations = 0;

function getTotal(oOrder) {
    if (!oTotals.has(oOrder)) {
        iCalculations += 1;
        oTotals.set(oOrder, oOrder.Items.reduce((iSum, iPrice) => iSum + iPrice, 0));
    }
    return oTotals.get(oOrder);
}
const oOrder = { ID: 1, Items: [10, 20] };

getTotal(oOrder);     // => 30
getTotal(oOrder);     // => 30
iCalculations;        // => 1
Object.keys(oOrder);  // => ["ID", "Items"] (the order itself did not change)

// Trap: The Key Is the Object, Not Its Content
oOrder.Items.push(5);
getTotal(oOrder);                      // => 30 (old result)
getTotal({ ID: 1, Items: [10, 20] });  // => 30 (equal, but another object)
iCalculations;                         // => 2

// Trap: No Size and No List, Because the Result Would Depend on the Garbage Collection
oTotals.size;          // => undefined
typeof oTotals.keys;   // => undefined

// WeakSet: Remember Objects That Were Handled
const oHandled = new WeakSet();

function handleOnce(oEvent) {
    if (oHandled.has(oEvent)) {
        return "skipped";
    }
    oHandled.add(oEvent);
    return "handled";
}
const oClick = { Type: "click" };

handleOnce(oClick);  // => handled
handleOnce(oClick);  // => skipped

// Map or WeakMap: Who Keeps the Key Alive
runWithGC(async () => {
    const oStrong = new Map();
    const oWeak = new WeakMap();
    const addKeys = () => {
        const oFirst = {};
        const oSecond = {};
        oStrong.set(oFirst, "data");
        oWeak.set(oSecond, "data");
        return [new WeakRef(oFirst), new WeakRef(oSecond)];
    };
    const [oFirstRef, oSecondRef] = addKeys();
    await collect();
    console.log(`Map ${oFirstRef.deref() !== undefined}`);
    console.log(`WeakMap ${oSecondRef.deref() !== undefined}`);
});  // => Map true, WeakMap false

// WeakMap: A Value That Points to Its Key Does Not Hold It
runWithGC(async () => {
    const oWeak = new WeakMap();
    const addKey = () => {
        const oKey = {};
        oWeak.set(oKey, { Owner: oKey });
        return new WeakRef(oKey);
    };
    const oRef = addKey();
    await collect();
    console.log(oRef.deref());
});  // => undefined

// WeakRef: The Object Stays until the Current Job Is Over
// NOTE: Read deref() once into a variable and check it. A second call after an await may give undefined.
runWithGC(async () => {
    const oRef = new WeakRef({ Name: "Tom" });
    gc();
    console.log(oRef.deref()?.Name);
    await collect();
    console.log(oRef.deref()?.Name);
});  // => Tom, undefined

// Weak Cache: Shares an Object as Long as Someone Uses It
function createWeakCache(load) {
    const oRefs = new Map();
    const oRegistry = new FinalizationRegistry((sKey) => {
        if (oRefs.get(sKey)?.deref() === undefined) {  // the key may have a new object by now
            oRefs.delete(sKey);
        }
    });
    return {
        get(sKey) {
            const oFound = oRefs.get(sKey)?.deref();
            if (oFound !== undefined) {
                return oFound;
            }
            const oLoaded = load(sKey);
            oRefs.set(sKey, new WeakRef(oLoaded));
            oRegistry.register(oLoaded, sKey);
            return oLoaded;
        },
        getSize: () => oRefs.size
    };
}
const oProducts = createWeakCache((sKey) => ({ Key: sKey }));
const oFirstUser = oProducts.get("A");

oProducts.get("A") === oFirstUser;  // => true

// Trap: A Weak Cache Forgets, Even When Memory Is Free
runWithGC(async () => {
    let iLoads = 0;
    const oCache = createWeakCache((sKey) => {
        iLoads += 1;
        return { Key: sKey };
    });
    oCache.get("A");
    oCache.get("A");
    console.log(`${iLoads} load`);
    await collect();
    console.log(`${oCache.getSize()} entries`);
    oCache.get("A");
    console.log(`${iLoads} loads`);
}, [createWeakCache]);  // => 1 load, 0 entries, 2 loads

// FinalizationRegistry: Never Called Synchronously
runWithGC(async () => {
    const oRegistry = new FinalizationRegistry((sName) => console.log(`${sName} freed`));
    const addObject = () => oRegistry.register({}, "object");
    addObject();
    await new Promise((resolve) => setTimeout(resolve, 20));
    gc();
    console.log("after gc");
    await collect();
});  // => after gc, object freed

// Trap: A Program That Ends Calls No Callback
runWithGC(() => {
    const oRegistry = new FinalizationRegistry(() => console.log("file closed"));
    oRegistry.register({}, "file");
    console.log("end");
});  // => end

// Trap: The Held Value Must Not Lead to the Object
runWithGC(async () => {
    const oRegistry = new FinalizationRegistry(() => console.log("freed"));
    const addObject = () => {
        const oFile = { Name: "a.txt" };
        oRegistry.register(oFile, { File: oFile });  // holds oFile forever
        return new WeakRef(oFile);
    };
    const oRef = addObject();
    await collect();
    console.log(oRef.deref()?.Name);
});  // => a.txt

// Clean-Up That Must Happen: finally, Not the Garbage Collection
const aSteps = [];

function openFile(sName) {
    aSteps.push(`open ${sName}`);
    return { Name: sName, close: () => aSteps.push(`close ${sName}`) };
}

function withFile(sName, work) {
    const oFile = openFile(sName);
    try {
        return work(oFile);
    } finally {
        oFile.close();
    }
}
withFile("a.txt", (oFile) => oFile.Name.length);  // => 5
aSteps.join(", ");                                // => open a.txt, close a.txt

// Texts and Numbers: Not Allowed, Because They Have No Identity
// NOTE: A symbol has one and is allowed since ES2023, but not Symbol.for(): everybody can get that one again.
function getWeakError(xValue) {
    try {
        new WeakRef(xValue);
        return "none";
    } catch (oError) {
        return oError.name;
    }
}
getWeakError({});                // => none
getWeakError("text");            // => TypeError
getWeakError(Symbol("ID"));      // => none
getWeakError(Symbol.for("ID"));  // => TypeError
