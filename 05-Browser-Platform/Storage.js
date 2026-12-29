// NOTE: Every script of the page can read localStorage, sessionStorage, IndexedDB and these cookies. Do not store a
// session or a token there: ./TokenStorage.md in 07-Security.

// Attributes
const sUserID = "123";
const oPerson = {
    Name: "John",
    Age: 30,
    City: "İstanbul"
};

// Send Data
const JSONData = JSON.stringify(oPerson); // => {"Name":"John","Age":30,"City":"İstanbul"}

// Display Data as Object
JSON.parse(JSONData); // => { Name: "John", Age: 30, City: "İstanbul" }

// Local Storage
// Store Data
localStorage.setItem("Data", JSONData);

// Retrieve Data
localStorage.getItem("Data"); // => {"Name":"John","Age":30,"City":"İstanbul"}

// Delete Data
localStorage.removeItem("Data");
localStorage.getItem("Data"); // => null

// Storage Is Full
// NOTE: The limit is about 5 MB per origin. setItem() throws, and the old value stays.
try {
    localStorage.setItem("Data", "x".repeat(6_000_000));
} catch (oError) {
    console.log(oError.name); // => QuotaExceededError
}

// Session Storage
// Store Data
sessionStorage.setItem("UID", sUserID);

// Retrieve Data
sessionStorage.getItem("UID"); // => "123"

// Cookie
// Store Data
// NOTE: A ";" ends the value, so encode it. Max-Age is in seconds; without it, the cookie ends with the browser
// session.
// NOTE: Secure needs HTTPS. Chrome 159, Edge 159 and Firefox 162 also accept it on http://127.0.0.1 and
// http://localhost. On another http address they ignore the whole cookie, and your code gets no error.
// NOTE: JavaScript cannot set HttpOnly. Only the server can, and a session cookie needs it: ./TokenStorage.md in
// 07-Security.
const setCookie = (sName, sValue, iSeconds) => {
    document.cookie = `${sName}=${encodeURIComponent(sValue)}; Path=/; Max-Age=${iSeconds}; Secure; SameSite=Lax`;
};

// Retrieve Data
// NOTE: document.cookie returns all cookies in one text, without their attributes.
const getCookie = (sName) => {
    const sCookie = document.cookie.split("; ").find((sPart) => sPart.startsWith(`${sName}=`));

    return sCookie === undefined ? null : decodeURIComponent(sCookie.slice(sName.length + 1));
};

setCookie("Note", "Tea; no sugar", 3600);
getCookie("Note"); // => Tea; no sugar

// Trap: A Value w/out Encoding Is Cut at the ";"
document.cookie = "Cut=Tea; no sugar; Path=/; Secure; SameSite=Lax";
getCookie("Cut"); // => Tea

// Delete Data
setCookie("Note", "", 0);
setCookie("Cut", "", 0);
getCookie("Note"); // => null

// Indexed DB
// NOTE: These are the first steps with events. Promises, upgrades, indexes and errors: ./IndexedDB.js.
let oDB;
const oDBRequest = indexedDB.open("StorageDummy", 1);

oDBRequest.onsuccess = oEvent => {
    oDB = oEvent.target.result;

    // Add Item to IndexedDB
    addProduct(oProduct);

    // Get Item From Indexed DB
    getProduct("PII"); // => { ID: "PII", Title: "A Second Product", Price: 122.99 }
};
oDBRequest.onerror = () => console.log(oDBRequest.error);

// NOTE: Runs only when the database is new or its version number is higher, not on every visit.
oDBRequest.onupgradeneeded = oEvent => {
    oDB = oEvent.target.result;

    const oStore = oDB.createObjectStore("Products", { keyPath: "ID" });

    oStore.transaction.oncomplete = () => {
        const oProductsStore = getProductsStore("readwrite");
        oProductsStore.add({ ID: "PI", Title: "A First Product", Price: 12.99 });
    };
};

// Reach Indexed DB
// NOTE: oDB is empty until onsuccess fires, and a top-level `return` is a SyntaxError - open the store in a function
// that onsuccess uses
// NOTE: "readwrite" only for changes. Such transactions on the same store wait for each other, "readonly" ones run side
// by side.
const getProductsStore = (sMode) => {
    const oTransaction = oDB.transaction("Products", sMode);

    oTransaction.onabort = () => console.log(oTransaction.error);

    return oTransaction.objectStore("Products");
};

// NOTE: put() writes a new product or replaces the old one. add() fails with a ConstraintError if the ID exists, for
// example on the second visit of the page, and that cancels the whole transaction.
const oProduct = { ID: "PII", Title: "A Second Product", Price: 122.99 };
const addProduct = (oProduct) => {
    getProductsStore("readwrite").put(oProduct);
};
const getProduct = (sID) => {
    const oRequest = getProductsStore("readonly").get(sID);

    oRequest.onsuccess = () => console.log(oRequest.result);
};
