// Attributes
const sUserID = "123";
const oPerson = {
    Name: "Serhat",
    Age: 28,
    City: "İstanbul"
};

// Send Data
const JSONData = JSON.stringify(oPerson); // => {"Name":"Serhat","Age":28,"City":"İstanbul"}

// Display Data as Object
JSON.parse(JSONData);

// Local Storage
// Store Data 
localStorage.setItem("Data", JSONData);

// Retrieve Data
localStorage.getItem("Data");

// Delete Data
localStorage.removeItem("Data");

// Session Storage
// Store Data
sessionStorage.setItem("UID", sUserID);

// Retrieve Data
sessionStorage.getItem("UID"); // => "123"

// Cookie
// Store Data
document.cookie = `UserID=${sUserID}; path=/;`;

// Retrieve Data
document.cookie;

// Indexed DB
let oDB;
const oDBRequest = indexedDB.open("StorageDummy", 1);

oDBRequest.onsuccess = oEvent => {
    oDB = oEvent?.target?.result;

    // Add Item to IndexedDB
    addProduct(oProduct);

    // Get Item From Indexed DB
    getProduct("PII"); // => { ID: "PII", Title: "A Second Product", Price: 122.99 }
};
oDBRequest.onerror = () => console.log("Error!");

oDBRequest.onupgradeneeded = oEvent => {
    oDB = oEvent?.target?.result;

    const oStore = oDB?.createObjectStore("Products", { keyPath: "ID" });

    // NOTE: `?.` cannot be used as an assignment target (SyntaxError) - guard then assign
    if (oStore?.transaction) {
        oStore.transaction.oncomplete = () => {
            const oProductsStore = oDB?.transaction("Products", "readwrite").objectStore("Products");
            oProductsStore?.add({ ID: "PI", Title: "A First Product", Price: 12.99 });
        };
    }
};

// Reach Indexed DB
// NOTE: oDB is empty until onsuccess fires, and a top-level `return` is a SyntaxError - open the store in a function that onsuccess uses
const getProductsStore = () => oDB?.transaction("Products", "readwrite").objectStore("Products");

const oProduct = { ID: "PII", Title: "A Second Product", Price: 122.99 };
const addProduct = (oProduct) => {
    getProductsStore()?.add(oProduct);
};
const getProduct = (sID) => {
    const oRequest = getProductsStore()?.get(sID);
    // NOTE: `?.` cannot be used as an assignment target (SyntaxError) - guard then assign
    if (oRequest) oRequest.onsuccess = () => console.log(oRequest.result);
};