// NOTE: Every script of the origin can read this database, and it stays after the browser is closed. Do not store a
// token or a session: ./TokenStorage.md in 07-Security. The first steps with events are in ./Storage.js.

// Helper: A Promise for One Request
const waitForRequest = (oRequest) => new Promise((resolve, reject) => {
    oRequest.onsuccess = () => resolve(oRequest.result);
    oRequest.onerror = () => reject(oRequest.error);
});

// Helper: A Promise for the Whole Transaction
// NOTE: "abort" also comes after an error that nobody handled. oTransaction.error is null if the code called abort().
const waitForTransaction = (oTransaction) => new Promise((resolve, reject) => {
    oTransaction.oncomplete = () => resolve("complete");
    oTransaction.onabort = () => reject(oTransaction.error ?? new DOMException("Cancelled by the code", "AbortError"));
});

// OPEN AND UPGRADE

// Upgrade: One Step per Version, from Any Old Version
// NOTE: A user may come back after a year and skip versions. So never change a step that was delivered, add a new one.
// Wait only for requests of this transaction here, not for fetch() or a timer.
const aSteps = [
    (oDB) => {  // version 1
        oDB.createObjectStore("Orders", { keyPath: "ID" });
    },
    (oDB, oTransaction) => {  // version 2
        const oOrders = oTransaction.objectStore("Orders");
        oOrders.createIndex("ByCustomer", "Customer");
        oOrders.createIndex("ByCustomerAndDate", ["Customer", "Date"]);
        oDB.createObjectStore("Customers", { keyPath: "ID" }).createIndex("ByMail", "Mail", { unique: true });
    },
    (oDB, oTransaction) => {  // version 3: also changes the data that is there
        oTransaction.objectStore("Orders").openCursor().onsuccess = (oEvent) => {
            const oCursor = oEvent.target.result;
            if (oCursor === null) return;
            oCursor.update({ State: "open", ...oCursor.value });
            oCursor.continue();
        };
    }
];

// Open: What the User Must See Is Handed Over as Functions
// NOTE: "blocked" is not an error. The request goes on as soon as the other tab closes its connection.
function openDatabase(sName, iVersion = aSteps.length, { onBlocked, onOutdated } = {}) {
    const oRequest = indexedDB.open(sName, iVersion);
    oRequest.onupgradeneeded = (oEvent) => {
        for (const step of aSteps.slice(oEvent.oldVersion, iVersion)) step(oRequest.result, oRequest.transaction);
    };
    oRequest.onblocked = () => onBlocked?.();
    return waitForRequest(oRequest).then((oDB) => {
        oDB.onversionchange = () => {  // another tab wants to upgrade or delete the database
            oDB.close();
            onOutdated?.();
        };
        return oDB;
    });
}
const deleteDatabase = (sName) => waitForRequest(indexedDB.deleteDatabase(sName));

// A User of Version 1 Comes Back: The Steps 2 and 3 Run, and the Old Order Gets Its New Field
async function upgradeOldUser() {
    await deleteDatabase("ShopOld");
    const oOld = await openDatabase("ShopOld", 1);
    const oWrite = oOld.transaction("Orders", "readwrite");
    oWrite.objectStore("Orders").add({ ID: 1, Customer: "Anna", Date: "2026-01-05" });
    await waitForTransaction(oWrite);
    oOld.close();

    const oNew = await openDatabase("ShopOld");
    const oOrder = await waitForRequest(oNew.transaction("Orders").objectStore("Orders").get(1));
    const aResult = [oNew.version, [...oNew.objectStoreNames].join(" "), oOrder.State];
    oNew.close();
    await deleteDatabase("ShopOld");
    return aResult;
}
upgradeOldUser();  // => [3, "Customers Orders", "open"]

// Trap: An Older Page Cannot Open a Newer Database
async function openWithOlderVersion() {
    const oDB = await openDatabase("ShopNewer", 2);
    oDB.close();
    const sError = await openDatabase("ShopNewer", 1).catch((oError) => oError.name);
    await deleteDatabase("ShopNewer");
    return sError;  // show "Please reload the page"
}
openWithOlderVersion();  // => VersionError

// Second Tab: The Old Tab Closes Its Connection, and the Upgrade Goes On
// NOTE: The two connections stand for two tabs. In both tabs the event is the same.
async function upgradeWithSecondTab(bOldTabCloses) {
    const aLog = [];
    const sName = `ShopTabs${bOldTabCloses}`;
    const oOldTab = await openDatabase(sName, 1, { onOutdated: () => aLog.push("old tab: please reload") });
    if (!bOldTabCloses) oOldTab.onversionchange = null;  // a page that forgot the listener

    const oNewTab = await openDatabase(sName, 2, {
        onBlocked: () => {
            aLog.push("new tab: please close the other tabs");
            oOldTab.close();  // stands for the user, who closes the old tab
        }
    });
    aLog.push(`new tab: version ${oNewTab.version}`);
    oNewTab.close();
    await deleteDatabase(sName);
    return aLog.join(", ");
}
upgradeWithSecondTab(true);   // => old tab: please reload, new tab: version 2
upgradeWithSecondTab(false);  // => new tab: please close the other tabs, new tab: version 2

// Trap: Using a Connection after close()
async function useClosedDatabase() {
    const oDB = await openDatabase("ShopClosed");
    oDB.close();
    try {
        oDB.transaction("Orders");
    } catch (oError) {
        await deleteDatabase("ShopClosed");
        return oError.name;  // open the database again
    }
}
useClosedDatabase();  // => InvalidStateError

// TRANSACTIONS

// The Examples Below Share One Database w/ a Few Records
const oReady = (async () => {
    await deleteDatabase("Shop");
    const oDB = await openDatabase("Shop");
    const oTransaction = oDB.transaction(["Orders", "Customers"], "readwrite");
    const oOrders = oTransaction.objectStore("Orders");
    oOrders.add({ ID: 1, Customer: "Anna", Date: "2026-01-05", Total: 20 });
    oOrders.add({ ID: 2, Customer: "John", Date: "2026-02-10", Total: 35 });
    oOrders.add({ ID: 3, Customer: "Anna", Date: "2026-03-15", Total: 50 });
    oOrders.add({ ID: 4, Customer: "Anna", Date: "2026-04-20", Total: 80 });
    oOrders.add({ ID: 5, Date: "2026-05-25", Total: 10 });  // no customer
    oTransaction.objectStore("Customers").add({ ID: 1, Name: "Anna", Mail: "anna@shop.example" });
    await waitForTransaction(oTransaction);
    return oDB;
})();

// Helper: Reads One Order in a Transaction of Its Own
const getOrder = async (iID) => waitForRequest((await oReady).transaction("Orders").objectStore("Orders").get(iID));

// Saved Means "complete", Not "success"
// NOTE: "success" says that the request worked inside the transaction. Until "complete" everything can still be taken
// back. So show "Saved" only after waitForTransaction().
async function abortAfterSuccess() {
    const oTransaction = (await oReady).transaction("Orders", "readwrite");
    const oEnd = waitForTransaction(oTransaction).catch((oError) => oError.name);
    const iKey = await waitForRequest(oTransaction.objectStore("Orders").add({ ID: 10 }));
    oTransaction.abort();
    return [`success ${iKey}`, await oEnd, await getOrder(10)];
}
abortAfterSuccess();  // => ["success 10", "AbortError", undefined]

// Trap: The Transaction Ends While You Wait for Something Else
// NOTE: It lives as long as it has requests. During an await of fetch() or a timer it has none, so it is completed.
const loadPrice = () => new Promise((resolve) => setTimeout(resolve, 20, 99));  // stands for fetch()

async function waitInsideTransaction() {
    const oOrders = (await oReady).transaction("Orders", "readwrite").objectStore("Orders");
    const oOrder = await waitForRequest(oOrders.get(2));  // fine: a request of this transaction
    oOrder.Total = await loadPrice();                     // the transaction ends here
    try {
        oOrders.put(oOrder);
    } catch (oError) {
        return oError.name;
    }
}
waitInsideTransaction();  // => TransactionInactiveError

// Order: First Load, Then Open the Transaction, Read and Write in It
async function waitBeforeTransaction() {
    const oDB = await oReady;
    const iTotal = await loadPrice();
    const oTransaction = oDB.transaction("Orders", "readwrite");
    const oEnd = waitForTransaction(oTransaction);  // listen before the first await
    const oOrders = oTransaction.objectStore("Orders");
    const oOrder = await waitForRequest(oOrders.get(2));
    oOrders.put({ ...oOrder, Total: iTotal });
    await oEnd;
    return (await getOrder(2)).Total;
}
waitBeforeTransaction();  // => 99

// Mode and Scope: Only the Stores That You Name, and Only Reading Unless You Say So
const getError = async (work) => {
    try {
        work(await oReady);
        return "none";
    } catch (oError) {
        return oError.name;
    }
};
getError((oDB) => oDB.transaction("Orders").objectStore("Orders").put({ ID: 1 }));  // => ReadOnlyError
getError((oDB) => oDB.transaction("Orders").objectStore("Customers"));              // => NotFoundError

// Mode: Writers of One Store Wait for Each Other, Readers Run Side by Side
// NOTE: So name only the stores that you need, and take "readwrite" only for changes.
async function showOrder(sMode) {
    const oDB = await oReady;
    const aLog = [];
    const work = async (sName) => {
        const oTransaction = oDB.transaction("Customers", sMode);
        const oCustomers = oTransaction.objectStore("Customers");
        await waitForRequest(oCustomers.count());
        aLog.push(`${sName} starts`);
        for (let i = 0; i < 20; i += 1) await waitForRequest(oCustomers.count());
        aLog.push(`${sName} ends`);
    };
    await Promise.all([work("A"), work("B")]);
    return aLog.join(", ");
}
showOrder("readwrite");  // => A starts, A ends, B starts, B ends
showOrder("readonly");   // => A starts, B starts, A ends, B ends

// Error: One Request That Fails Cancels Everything
async function addTwo(bHandle) {
    const oTransaction = (await oReady).transaction("Orders", "readwrite");
    const oEnd = waitForTransaction(oTransaction).catch((oError) => oError.name);
    const oOrders = oTransaction.objectStore("Orders");
    oOrders.put({ ID: 20 });
    const oRequest = oOrders.add({ ID: 1 });  // exists already
    if (bHandle) {
        oRequest.onerror = (oEvent) => oEvent.preventDefault();  // now the transaction goes on
    }
    return [await oEnd, await getOrder(20)];
}
addTwo(false).then((aFirst) => addTwo(true).then((aSecond) => [aFirst, aSecond]));
// => [["ConstraintError", undefined], ["complete", { ID: 20 }]]

// Trap: A Rejected Promise Does Not Handle the Error
// NOTE: catch() on the promise of the request comes without preventDefault(), so the transaction is cancelled anyway.
async function catchOnly() {
    const oTransaction = (await oReady).transaction("Customers", "readwrite");
    const oEnd = waitForTransaction(oTransaction).catch((oError) => `transaction ${oError.name}`);
    const oCustomers = oTransaction.objectStore("Customers");
    const sRequest = await waitForRequest(oCustomers.add({ ID: 2, Mail: "anna@shop.example" }))  // unique index
        .catch((oError) => `request ${oError.name}`);
    return [sRequest, await oEnd];
}
catchOnly();  // => ["request ConstraintError", "transaction ConstraintError"]

// Durability: "strict" Waits until the Data Is on the Disk
// NOTE: This is a wish, and slower. Take "strict" for data that exists nowhere else, "relaxed" for a cache.
async function saveStrict() {
    const oTransaction = (await oReady).transaction("Customers", "readwrite", { durability: "strict" });
    oTransaction.objectStore("Customers").put({ ID: 3, Name: "John", Mail: "john@shop.example" });
    return [oTransaction.durability, await waitForTransaction(oTransaction)];
}
saveStrict();  // => ["strict", "complete"]

// SEARCH

const searchIndex = async (sIndex, search) => {
    const oIndex = (await oReady).transaction("Orders").objectStore("Orders").index(sIndex);
    return waitForRequest(search(oIndex));
};
const getIDs = (aOrders) => aOrders.map((oOrder) => oOrder.ID);

// Index: One Value
searchIndex("ByCustomer", (oIndex) => oIndex.getAll("Anna")).then(getIDs);  // => [1, 3, 4]

// Index: Only the Keys, w/out Loading the Records
// NOTE: getAll() reads complete records, even if you need one field. With large records that costs time and memory.
searchIndex("ByCustomer", (oIndex) => oIndex.getAllKeys("Anna"));  // => [1, 3, 4]

// Trap: A Record w/out the Field Is Not in the Index
searchIndex("ByCustomer", (oIndex) => oIndex.count());  // => 4 (order 5 has no customer)

// Compound Key: Equal in the First Part, a Range in the Second
const oSpring = IDBKeyRange.bound(["Anna", "2026-03-01"], ["Anna", "2026-06-01"], false, true);  // without the end
searchIndex("ByCustomerAndDate", (oIndex) => oIndex.getAll(oSpring)).then(getIDs);  // => [3, 4]

// Text That Starts w/ "An"
const oStart = IDBKeyRange.bound("An", "An\uffff");
searchIndex("ByCustomer", (oIndex) => oIndex.count(oStart));  // => 3

// Pages: getAll w/ a Limit, Then Go On after the Last Key
// NOTE: getAll() without a limit loads the whole store into memory. If two records have the same key at the border of a
// page, the second one is lost: then make the ID the last part of the index.
async function readPages(iSize) {
    const aPages = [];
    let oRange;  // empty: from the start
    for (;;) {
        const aPage = await searchIndex("ByCustomerAndDate", (oIndex) => oIndex.getAll(oRange, iSize));
        if (aPage.length > 0) aPages.push(getIDs(aPage));
        if (aPage.length < iSize) return aPages;
        const { Customer: sCustomer, Date: sDate } = aPage.at(-1);
        oRange = IDBKeyRange.lowerBound([sCustomer, sDate], true);  // true: without this key
    }
}
readPages(2);  // => [[1, 3], [4, 2]]
readPages(3);  // => [[1, 3, 4], [2]]

// Cursor: One Record at a Time, Backwards, or w/ a Change
// NOTE: Each step is a request of its own. Use a cursor if you stop early or change data, and getAll() otherwise.
async function findNewestOrder(iLimit) {
    const oIndex = (await oReady).transaction("Orders").objectStore("Orders").index("ByCustomerAndDate");
    return new Promise((resolve, reject) => {
        const oRange = IDBKeyRange.bound(["Anna"], ["Anna", []]);  // every date: [] is after every text
        const oRequest = oIndex.openCursor(oRange, "prev");
        oRequest.onerror = () => reject(oRequest.error);
        oRequest.onsuccess = () => {
            const oCursor = oRequest.result;
            if (oCursor === null || oCursor.value.Total <= iLimit) {
                resolve(oCursor?.value.ID ?? null);
                return;
            }
            oCursor.continue();
        };
    });
}
findNewestOrder(60);  // => 3 (the newest order of Anna that is not above 60)

// KEYS AND VALUES

// Key: Number, Text, Date, Binary Data or an Array of Them
const isKey = (xValue) => {
    try {
        indexedDB.cmp(xValue, 1);
        return true;
    } catch {
        return false;
    }
};
[1, "A", new Date(0), new Uint8Array(2), ["A", 1]].map(isKey);  // => [true, true, true, true, true]
[true, null, undefined, NaN, {}].map(isKey);                    // => [false, false, false, false, false]

// Order: Number, Date, Text, Binary Data, Array
[["A"], "10", "9", 10, 9, "a", "B"].sort((x1, x2) => indexedDB.cmp(x1, x2));  // => [9, 10, "10", "9", "B", "a", ["A"]]

// Value: What structuredClone Can Copy (./Cloning.md in 02-Data-and-Collections)
class Product {
    Name = "Tea";
}
async function storeAndRead(xValue) {
    const oTransaction = (await oReady).transaction("Customers", "readwrite");
    const oCustomers = oTransaction.objectStore("Customers");
    const oEnd = waitForTransaction(oTransaction).catch(() => {});
    try {
        oCustomers.put({ ID: 9, Mail: "test@shop.example", Data: xValue });
        const { Data: xData } = await waitForRequest(oCustomers.get(9));
        return xData.constructor.name;
    } catch (oError) {
        return oError.name;
    } finally {
        oTransaction.abort();
        await oEnd;
    }
}
storeAndRead(new Map([["A", 1]]));                                // => Map
storeAndRead(new File(["Tea"], "a.txt", { type: "text/plain" })); // => File
storeAndRead(new Product());                                      // => Object (the class is lost)
storeAndRead(() => {});                                           // => DataCloneError

// QUOTA

// Room: Estimated, Not Exact
async function showRoom() {
    const { usage: iUsage, quota: iQuota } = await navigator.storage.estimate();
    return `${Math.round(iUsage / 2 ** 20)} MB of ${Math.round(iQuota / 2 ** 30)} GB`;
}
showRoom();  // => e.g. 0 MB of 10 GB

// Persistent: The Browser Deletes It Only If the User Wants It
// NOTE: Firefox asks the user, Chrome and Edge decide alone. So call it after a click that explains why, and accept a
// no. Without it the browser may delete all data of the origin when the disk is full.
const askToKeep = async () => await navigator.storage.persisted() || navigator.storage.persist();
navigator.storage.persisted();  // => false

// Storage Is Full: The Transaction Is Cancelled, and the Error Is in Its "abort" Event
// NOTE: Chrome and Edge 159 report it only at the end, after "success" of the request. Firefox 162 reports it at the
// request. waitForTransaction() sees both.
async function save(oOrder) {
    try {
        const oTransaction = (await oReady).transaction("Orders", "readwrite");
        const oEnd = waitForTransaction(oTransaction);
        oTransaction.objectStore("Orders").put(oOrder);
        await oEnd;
        return "Saved";
    } catch (oError) {
        if (oError.name === "QuotaExceededError") return "No room. Please delete old orders.";
        throw oError;
    }
}
save({ ID: 30, Total: 5 });  // => Saved
