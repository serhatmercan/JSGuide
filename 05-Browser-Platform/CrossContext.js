// Server: Two Pages on Two Ports. Another Port Is Another Origin
// NOTE: This file runs in the page of the shop, http://127.0.0.1:8080/. The second page is http://127.0.0.1:8081/:
/*
<script>
    const SHOP_ORIGIN = "http://127.0.0.1:8080";
    const oPrices = new Map([["P1", 2.5], ["P2", 4]]);  // with an object, the ID "toString" would find a function

    window.addEventListener("message", (oEvent) => {
        if (oEvent.origin !== SHOP_ORIGIN || oEvent.source !== window.parent) return;
        const [oPort] = oEvent.ports;
        if (oPort) {
            oPort.onmessage = ({ data: sID }) => oPort.postMessage(oPrices.get(sID) ?? null);
        } else if (oEvent.data?.Type === "askPrice") {
            const oAnswer = { Type: "price", ID: oEvent.data.ID, Price: oPrices.get(oEvent.data.ID) };
            oEvent.source.postMessage(oAnswer, oEvent.origin);
        }
    });
    new BroadcastChannel("shop").postMessage("hello from another origin");
</script>
*/
const PRICE_ORIGIN = "http://127.0.0.1:8081";
const wait = (iMilliseconds) => new Promise((resolve) => setTimeout(resolve, iMilliseconds));

// Broadcast: Every Tab, Frame and Worker of the Same Origin, but Not the Sender Itself
// NOTE: The page of the other origin sends to the same name, and nothing arrives here. Use it for "logged out" or "data
// has changed", and still check the data: other scripts of your origin can send, too.
const aBroadcasts = [];
const oThisTab = new BroadcastChannel("shop");
const oOtherTab = new BroadcastChannel("shop");  // plays the second tab

oThisTab.addEventListener("message", (oEvent) => aBroadcasts.push(`this tab: ${oEvent.data}`));
oOtherTab.addEventListener("message", (oEvent) => aBroadcasts.push(`other tab: ${oEvent.data}`));

// Frame: Load the Other Page
// NOTE: Who may embed whom: ./Framing.md in 07-Security.
const oFrame = document.createElement("iframe");
const oLoaded = new Promise((resolve) => oFrame.addEventListener("load", resolve, { once: true }));
oFrame.src = PRICE_ORIGIN;
document.body.append(oFrame);

async function sayLoggedOut() {
    await oLoaded;
    oThisTab.postMessage("logged out");
    await wait(500);
    oThisTab.close();  // an open channel keeps its listeners
    oOtherTab.close();
    return aBroadcasts;
}
sayLoggedOut();  // => ["other tab: logged out"]

// Receive: Check the Origin, the Source and the Shape, in This Order
// NOTE: Any page that has a reference to your window can send to it. The origin says which website it is, the source
// which window. A trusted website can still have a hole, so look at the data as you do in a server.
const isFromPrices = (oEvent) => oEvent.origin === PRICE_ORIGIN && oEvent.source === oFrame.contentWindow;

function isPrice(xData) {
    return typeof xData === "object" && xData !== null
        && xData.Type === "price" && typeof xData.ID === "string" && Number.isFinite(xData.Price);
}
isPrice({ Type: "price", ID: "P1", Price: 2.5 });     // => true
isPrice({ Type: "price", ID: "P1", Price: "<b>1" });  // => false
isPrice(null);                                        // => false

// Send: An Exact Target Origin, Never "*" for Data
// NOTE: The window can show another page by now. With "*" that page would get the message.
async function askPrice(sID, sTargetOrigin = PRICE_ORIGIN) {
    await oLoaded;
    const oController = new AbortController();
    const oAnswer = new Promise((resolve) => {
        window.addEventListener("message", (oEvent) => {
            if (isFromPrices(oEvent) && isPrice(oEvent.data) && oEvent.data.ID === sID) resolve(oEvent.data.Price);
        }, { signal: oController.signal });
    });
    oFrame.contentWindow.postMessage({ Type: "askPrice", ID: sID }, sTargetOrigin);
    const fPrice = await Promise.race([oAnswer, wait(1500)]);
    oController.abort();
    return fPrice ?? "no answer";
}
askPrice("P1");                                   // => 2.5
askPrice("P9");                                   // => no answer (the price is missing, so the shape is wrong)
askPrice("toString");                             // => no answer (not a price, although each object has it)
askPrice("P2", location.origin);                  // => no answer (wrong target: the browser does not deliver it)

// Trap: startsWith() and includes() Are No Check of an Origin
// NOTE: The same for "null": it is the origin of every page in a sandbox, also of a foreign one.
"http://127.0.0.1:8081.shop.example".startsWith("http://127.0.0.1:8081");  // => true

// Sender: This Window Is Not the Price Page
async function checkOwnMessage() {
    const oMessage = new Promise((resolve) => {
        window.addEventListener("message", function check(oEvent) {
            if (oEvent.data !== "test") return;
            window.removeEventListener("message", check);
            resolve(isFromPrices(oEvent));
        });
    });
    window.postMessage("test", location.origin);
    return oMessage;
}
checkOwnMessage();  // => false

// Channel: A Private Line, Checked Once When You Hand It Over
// NOTE: One port goes to the other side and is gone here. Messages through a port have no origin, so check the origin
// when a port arrives. addEventListener() needs start(), onmessage starts by itself.
async function askThroughPort(...aIDs) {
    await oLoaded;
    const { port1: oPort, port2: oTheirPort } = new MessageChannel();
    const aAnswers = [];
    oFrame.contentWindow.postMessage("prices, please", PRICE_ORIGIN, [oTheirPort]);
    const oDone = new Promise((resolve) => {
        oPort.addEventListener("message", (oEvent) => {
            aAnswers.push(oEvent.data);
            if (aAnswers.length === aIDs.length) resolve(oEvent.origin);
        });
    });
    oPort.start();
    aIDs.forEach((sID) => oPort.postMessage(sID));
    const sOrigin = await oDone;
    oPort.close();
    return { Answers: aAnswers, Origin: sOrigin };
}
askThroughPort("P1", "toString", "P2", "P9");  // => { Answers: [2.5, null, 4, null], Origin: "" }

// Lock: One After the Other, Across All Tabs of the Origin
// NOTE: It ends when the promise of the callback is settled, also after an error or when the tab is closed. Inside one
// page a mutex is enough: ./ConcurrencyLimits.js in 04-Async-and-Concurrency.
async function useLock(sMode) {
    const aSteps = [];
    const work = (sName, iMilliseconds) => navigator.locks.request("orders", { mode: sMode }, async () => {
        aSteps.push(`${sName} starts`);
        await wait(iMilliseconds);
        aSteps.push(`${sName} ends`);
    });
    await Promise.all([work("A", 100), work("B", 10)]);
    return aSteps;
}

// Lock: exclusive for Writing, shared for Reading
async function compareModes() {
    return [await useLock("exclusive"), await useLock("shared")];
}
compareModes();
// => Result
/*
[
    ["A starts", "A ends", "B starts", "B ends"],
    ["A starts", "B starts", "B ends", "A ends"]
]
*/

// Lock: Do Not Wait, or Wait Only for a Time
// NOTE: The signal ends only the waiting. Once you have the lock, it does nothing. ifAvailable and signal do not go
// together.
async function askForBusyLock(oOptions) {
    const oBusy = Promise.withResolvers();
    const oHolder = navigator.locks.request("printer", () => oBusy.promise);
    const sAnswer = await navigator.locks
        .request("printer", oOptions, (oLock) => (oLock ? "printing" : "busy, try later"))
        .catch((oError) => oError.name);
    oBusy.resolve();
    await oHolder;
    return sAnswer;
}
async function compareWaiting() {
    return [
        await askForBusyLock({ ifAvailable: true }),
        await askForBusyLock({ signal: AbortSignal.timeout(100) })
    ];
}
compareWaiting();  // => ["busy, try later", "TimeoutError"]

// Trap: Two Locks in Different Order Wait for Each Other Forever
// NOTE: The time limit is here only to end the example. The browser does not notice a deadlock.
function takeBoth(sFirst, sSecond, iLimit) {
    return navigator.locks.request(sFirst, async () => {
        await wait(50);
        return navigator.locks.request(sSecond, { signal: AbortSignal.timeout(iLimit) }, () => "done");
    }).catch((oError) => oError.name);
}

// Lock: A Fixed Order Avoids It
const takeSorted = (sOne, sOther, iLimit) => takeBoth(...[sOne, sOther].sort(), iLimit);

async function compareOrders() {
    return [
        await Promise.all([takeBoth("stock", "invoice", 200), takeBoth("invoice", "stock", 1000)]),
        await Promise.all([takeSorted("stock", "invoice", 200), takeSorted("invoice", "stock", 1000)])
    ];
}
compareOrders();  // => [["TimeoutError", "done"], ["done", "done"]]
