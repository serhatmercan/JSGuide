import { EventEmitter, on } from "node:events";
import { setInterval as every, setTimeout as wait } from "node:timers/promises";

// For Await: One Value After the Other
async function* countTo(iEnd) {
    try {
        for (let i = 1; i <= iEnd; i++) {
            await wait(1);
            yield i;
        }
    } finally {
        console.log("closed");
    }
}

async function printAll() {
    for await (const iValue of countTo(3)) {
        console.log(iValue);
    }
}
printAll();  // => 1, 2, 3, closed

// For Await: Pages of a Service, Loaded Only When Needed
const aPages = [{ Items: ["A", "B"], Next: 1 }, { Items: ["C", "D"], Next: 2 }, { Items: ["E"], Next: null }];
async function* readItems() {
    let iPage = 0;
    while (iPage !== null) {
        console.log(`load page ${iPage}`);
        const oPage = await wait(1, aPages[iPage]);
        yield* oPage.Items;
        iPage = oPage.Next;
    }
}

async function findItem(sName) {
    for await (const sItem of readItems()) {
        if (sItem === sName) {
            return console.log(`found ${sItem}`);
        }
    }
}
findItem("C");  // => load page 0, load page 1, found C

// Cleanup: break Runs finally in the Generator
async function takeFirst() {
    for await (const iValue of countTo(3)) {
        console.log(iValue);
        break;
    }
    console.log("after the loop");
}
takeFirst();  // => 1, closed, after the loop

// Cleanup: An Error in the Loop Body Waits for finally, Too
async function failInBody() {
    try {
        for await (const iValue of countTo(3)) {
            throw new Error(`failed at ${iValue}`);
        }
    } catch (oError) {
        console.log(oError.message);
    }
}
failInBody();  // => closed, failed at 1

// Cleanup: next() by Hand Closes Nothing, Call return() Yourself
async function readByHand(bClose) {
    const oNumbers = countTo(3);
    const { value: iValue } = await oNumbers.next();
    if (bClose) {
        await oNumbers.return();
    }
    console.log(`read ${iValue}`);
}
readByHand(false);  // => read 1
readByHand(true);   // => closed, read 1

// Cleanup: A Generator That Never Started Has Nothing to Clean Up
async function closeBeforeStart() {
    const oNumbers = countTo(3);
    await oNumbers.return();
    return oNumbers.next();
}
closeBeforeStart();  // => { value: undefined, done: true } (and no "closed")

// Generator: next() Calls Wait in a Queue, They Never Run Together
async function* loadSlowly() {
    for (const sName of ["A", "B"]) {
        console.log(`start ${sName}`);
        await wait(5);
        console.log(`end ${sName}`);
        yield sName;
    }
}

async function requestTwo() {
    const oNames = loadSlowly();
    await Promise.all([oNames.next(), oNames.next()]);
}
requestTwo();  // => start A, end A, start B, end B

// Generator: return() Cannot Interrupt an await, a Signal Can
async function* listen(oSignal) {
    try {
        yield await wait(100, "message", { signal: oSignal });
    } catch (oError) {
        yield oError.name;
    }
}

async function stopListening() {
    const oController = new AbortController();
    const oMessages = listen(oController.signal);
    const oNext = oMessages.next();
    const oClosed = oMessages.return().then(() => "closed");
    const sBefore = await Promise.race([oClosed, wait(10, "return() is waiting")]);
    oController.abort();
    return [sBefore, (await oNext).value, await oClosed];
}
stopListening();  // => ["return() is waiting", "AbortError", "closed"]

// Pipeline: Small Generators, One break Closes All of Them
async function* map(oSource, change) {
    for await (const xValue of oSource) {
        yield change(xValue);
    }
}

async function* take(oSource, iCount) {
    if (iCount <= 0) {
        return;
    }
    let iTaken = 0;
    for await (const xValue of oSource) {
        yield xValue;
        if (++iTaken === iCount) {
            return;
        }
    }
}
Array.fromAsync(take(map(countTo(100), i => i * i), 3));  // => [1, 4, 9]

// Own Iterable: Symbol.asyncIterator, a New Iterator per Loop
class Countdown {
    constructor(iStart) {
        this.Start = iStart;
    }

    async* [Symbol.asyncIterator]() {
        for (let i = this.Start; i > 0; i--) {
            yield await wait(1, i);
        }
    }
}

async function readTwice(oIterable) {
    return [await Array.fromAsync(oIterable), await Array.fromAsync(oIterable)];
}
readTwice(new Countdown(2));               // => [[2, 1], [2, 1]]
readTwice(map(new Countdown(2), i => i));  // => [[2, 1], []] (a generator object works only once)

// From Async: One Value After the Other, Promise.all Starts All
async function measurePeak(collect) {
    let iRunning = 0;
    let iPeak = 0;
    await collect([1, 2, 3], async () => {
        iPeak = Math.max(iPeak, ++iRunning);
        await wait(1);
        iRunning--;
    });
    return iPeak;
}
measurePeak((aItems, work) => Array.fromAsync(aItems, work));    // => 1
measurePeak((aItems, work) => Promise.all(aItems.map(work)));  // => 3

// Interval: Values From a Timer, break Stops It
async function tick(iCount) {
    let iTicks = 0;
    for await (const sText of every(1, "tick")) {
        console.log(sText);
        if (++iTicks === iCount) {
            break;
        }
    }
}
tick(3);  // => tick, tick, tick

// Events: Each Value Is the Array of Arguments, "close" Ends the Loop
function sendOrders(oShop) {
    oShop.emit("order", 1);
    oShop.emit("order", 2);
    oShop.emit("closed");
}

async function readOrders() {
    const oShop = new EventEmitter();
    const oOrders = on(oShop, "order", { close: ["closed"] });  // listens from here on
    sendOrders(oShop);

    const aOrders = [];
    for await (const [iOrder] of oOrders) {
        await wait(5);  // events that arrive now are kept in memory
        aOrders.push(iOrder);
    }
    return { Orders: aOrders, Listeners: oShop.listenerCount("order") };
}
readOrders();  // => { Orders: [1, 2], Listeners: 0 }

// Events: "error" Rejects the Loop
async function readUntilError() {
    const oShop = new EventEmitter();
    setTimeout(() => oShop.emit("error", new Error("shop is down")), 1);
    for await (const [iOrder] of on(oShop, "order")) {
        console.log(iOrder);
    }
}
readUntilError().catch(oError => oError.message);  // => shop is down
