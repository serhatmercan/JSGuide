// Factory: One Place Decides Which Object Is Built
class PdfExport {
    write(sText) { return `pdf(${sText})`; }
}
class CsvExport {
    write(sText) { return `csv(${sText})`; }
}
class ExportFactory {
    static #oClasses = new Map([["pdf", PdfExport], ["csv", CsvExport]]);
    static create(sType) {
        const Export = ExportFactory.#oClasses.get(sType);
        if (!Export) {
            throw new RangeError(`Unknown type ${sType}`);
        }
        return new Export();
    }
}
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
ExportFactory.create("pdf").write("A");        // => pdf(A)
getError(() => ExportFactory.create("xls"));   // => RangeError: Unknown type xls

// Factory, Plain: A Function That Returns an Object
// NOTE: Enough when nobody needs instanceof, and when the objects have no private data of a class.
const createExport = (sType) => ({ write: (sText) => `${sType}(${sText})` });
createExport("pdf").write("A");  // => pdf(A)

// Trap: A Normal Object as the Table Also Finds Inherited Names
const oTable = { pdf: PdfExport };
typeof oTable["constructor"];                       // => function (nobody has added it)
Object.hasOwn(oTable, "constructor");               // => false
typeof new Map([["pdf", PdfExport]]).get("constructor");  // => undefined

// Strategy: The Same Task, Several Ways, Chosen from Outside
class PercentDiscount {
    #iPercent;
    constructor(iPercent) { this.#iPercent = iPercent; }
    apply(iPrice) { return iPrice - (iPrice * this.#iPercent) / 100; }
}
class Cart {
    #oDiscount;
    constructor(oDiscount) { this.#oDiscount = oDiscount; }
    getTotal(iPrice) { return this.#oDiscount.apply(iPrice); }
}
new Cart(new PercentDiscount(10)).getTotal(200);  // => 180

// Strategy, Plain: A Function as a Parameter
// NOTE: Enough when the way is one operation. toSorted, filter and map work like this.
const getTotal = (iPrice, applyDiscount = (i) => i) => applyDiscount(iPrice);
const percent = (iPercent) => (iPrice) => iPrice - (iPrice * iPercent) / 100;

getTotal(200, percent(10));  // => 180
getTotal(200);               // => 200

// Observer: The Sender Does Not Know Who Listens
// NOTE: In a real program use EventEmitter or EventTarget, see ./EventEmitter.js in 06.
class Stock {
    #aListeners = new Set();
    #iAmount = 0;
    subscribe(notify) {
        this.#aListeners.add(notify);
        return () => this.#aListeners.delete(notify);  // the way out belongs to the way in
    }
    setAmount(iAmount) {
        this.#iAmount = iAmount;
        for (const notify of [...this.#aListeners]) {  // a copy: a listener added meanwhile waits
            notify(this.#iAmount);
        }
    }
}
const aSeen = [];
const oStock = new Stock();
const unsubscribe = oStock.subscribe((iAmount) => aSeen.push(iAmount));

oStock.setAmount(5);
unsubscribe();  // => true
oStock.setAmount(9);
aSeen;          // => [5]

// Trap: One Listener w/ an Error Stops All Others
const oFragile = new Stock();
const aReached = [];
oFragile.subscribe(() => { throw new Error("Broken listener"); });
oFragile.subscribe((iAmount) => aReached.push(iAmount));
getError(() => oFragile.setAmount(1));  // => Error: Broken listener
aReached;                               // => []

// Observer, Plain: A Callback
// NOTE: Enough for exactly one receiver. The caller also sees the return value and the error.
function importRows(aRows, onRow) {
    aRows.forEach((sRow) => onRow(sRow));
    return aRows.length;
}
const aRowsSeen = [];
importRows(["A", "B"], (sRow) => aRowsSeen.push(sRow));  // => 2
aRowsSeen;                                               // => ["A", "B"]

// State: The Object Behaves According to Its State, One Class per State
class DraftState {
    submit(oOrder) { oOrder.setState(new SentState()); }
    get Name() { return "draft"; }
}
class SentState {
    submit() { throw new Error("Already sent"); }
    get Name() { return "sent"; }
}
class Order {
    #oState = new DraftState();
    setState(oState) { this.#oState = oState; }
    submit() { this.#oState.submit(this); }
    get Status() { return this.#oState.Name; }
}
const oOrder = new Order();
oOrder.submit();
oOrder.Status;                    // => sent
getError(() => oOrder.submit());  // => Error: Already sent

// State, Plain: A Table of Allowed Steps
// NOTE: Enough when the states differ only in where they lead. The table can be read, tested and drawn.
const oSteps = {
    draft: { submit: "sent" },
    sent: { pay: "paid", cancel: "cancelled" },
    paid: {},
    cancelled: {}
};
function getNextState(sState, sStep) {
    if (!Object.hasOwn(oSteps, sState)) {
        throw new RangeError(`Unknown state ${sState}`);
    }
    const oAllowed = oSteps[sState];
    if (!Object.hasOwn(oAllowed, sStep)) {
        throw new Error(`${sStep} is not allowed in ${sState}`);
    }
    return oAllowed[sStep];
}
getNextState("draft", "submit");               // => sent
["submit", "pay"].reduce(getNextState, "draft");  // => paid
getError(() => getNextState("paid", "cancel"));  // => Error: cancel is not allowed in paid
getError(() => getNextState("constructor", "name"));  // => RangeError: Unknown state constructor

// Trap: Several Flags Allow States That Do Not Exist
const oFlags = { Loading: true, Failed: true };  // both at once?
oFlags.Loading && oFlags.Failed;                 // => true
const oRequest = { State: "failed", Error: "Timeout" };  // one field, one state
oRequest.State;                                  // => failed

// Dependency Injection: The Object Gets Its Helpers, It Does Not Create Them
class InvoiceService {
    #oStore;
    #getNow;
    constructor({ Store: oStore, getNow = () => new Date() }) {
        this.#oStore = oStore;
        this.#getNow = getNow;
    }
    create(sCustomer) {
        const oInvoice = { Customer: sCustomer, Date: this.#getNow().toISOString().slice(0, 10) };
        this.#oStore.save(oInvoice);
        return oInvoice;
    }
}
const aSaved = [];
const oService = new InvoiceService({
    Store: { save: (oInvoice) => aSaved.push(oInvoice) },
    getNow: () => new Date("2026-01-31T12:00:00Z")
});
oService.create("John");  // => { Customer: "John", Date: "2026-01-31" }
aSaved.length;            // => 1

// Dependency Injection, Plain: A Parameter w/ a Default
// NOTE: Enough for one or two helpers. The caller of every day does not see them.
const isExpired = (sDate, getNow = Date.now) => getNow() > Date.parse(sDate);
isExpired("2026-01-01", () => Date.parse("2026-01-02"));  // => true
isExpired("2026-01-01", () => Date.parse("2025-12-31"));  // => false

// Command: An Action as an Object, So It Can Be Kept and Undone
class History {
    #aDone = [];
    #aUndone = [];
    run(oCommand) {
        oCommand.execute();
        this.#aDone.push(oCommand);  // after execute: a failed command is not in the list
        this.#aUndone = [];          // a new action ends the old future
    }
    undo() { return this.#move(this.#aDone, this.#aUndone, "undo"); }
    redo() { return this.#move(this.#aUndone, this.#aDone, "execute"); }
    #move(aFrom, aTo, sMethod) {
        const oCommand = aFrom.at(-1);
        if (!oCommand) {
            return false;
        }
        oCommand[sMethod]();
        aTo.push(aFrom.pop());
        return true;
    }
}
function createRename(oTarget, sName) {
    let sOld;
    return {
        execute() {
            sOld = oTarget.Name;  // read now, not when the command is created
            oTarget.Name = sName;
        },
        undo() { oTarget.Name = sOld; }
    };
}
const oFile = { Name: "a.txt" };
const oHistory = new History();

oHistory.run(createRename(oFile, "b.txt"));
oHistory.run(createRename(oFile, "c.txt"));
oHistory.undo();  // => true
oFile.Name;       // => b.txt
oHistory.redo();  // => true
oFile.Name;       // => c.txt
oHistory.undo();
oHistory.run(createRename(oFile, "d.txt"));
oHistory.redo();  // => false (c.txt is no longer the future)

// Command, Plain: Keep the Old States
// NOTE: Enough for small data that is never changed in place. Each entry holds only what is new.
const aStates = [{ Name: "a.txt", Size: 1 }];
aStates.push({ ...aStates.at(-1), Name: "b.txt" });
aStates.at(-1).Name;  // => b.txt
aStates.pop();
aStates.at(-1).Name;  // => a.txt

// Command, Plain: A Function Is Enough w/out undo
const aJobs = [() => "mail", () => "print"];
aJobs.map((run) => run());  // => ["mail", "print"]
