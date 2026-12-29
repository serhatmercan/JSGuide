// VERSION-DEPENDENT: Navigation API, Baseline newly available (2026-01-13)
// VERSION-DEPENDENT: URLPattern, Baseline newly available (2025-09-15)

// NOTE: The page must also work after a reload and from a bookmark. So the server answers every route of this file, for
// example /products/7, with the same HTML page, and the script shows the right view at the start.

// URL

// URL: The Parts of an Address
const oURL = new URL("https://shop.example:8443/products/tea?color=red&color=green#reviews");
[oURL.origin, oURL.pathname, oURL.search, oURL.hash];
// => ["https://shop.example:8443", "/products/tea", "?color=red&color=green", "#reviews"]

// Relative Address: The Part after the Last "/" of the Base Is Replaced
new URL("milk", "https://shop.example/products/tea").href;     // => https://shop.example/products/milk
new URL("milk", "https://shop.example/products/tea/").href;    // => https://shop.example/products/tea/milk
new URL("/cart", "https://shop.example/products/tea").href;    // => https://shop.example/cart
new URL("?page=2", "https://shop.example/products").href;      // => https://shop.example/products?page=2

// Trap: An Address from Outside Can Ignore the Base
// NOTE: Compare the origin before you go there: ./UrlValidation.js in 07-Security.
new URL("//other.example/login", "https://shop.example").origin;  // => https://other.example

// Check w/out an Exception
[URL.canParse("/cart"), URL.canParse("/cart", "https://shop.example")];  // => [false, true]

// SEARCH PARAMETERS

// Several Values: get Gives the First, set Replaces All, append Adds One
const oParameters = oURL.searchParams;
[oParameters.get("color"), oParameters.getAll("color")];  // => ["red", ["red", "green"]]
oParameters.append("color", "blue");
oURL.search;  // => ?color=red&color=green&color=blue (the address changes, too)
oParameters.set("color", "black");
oURL.search;  // => ?color=black
oParameters.get("size");  // => null

// Encoding: Never Join Texts by Hand
const oSearch = new URLSearchParams({ Text: "Tea & milk", Sum: "1+1" });
oSearch.toString();   // => Text=Tea+%26+milk&Sum=1%2B1
oSearch.get("Text");  // => Tea & milk

// Trap: "+" Means a Space Here, but Not in a Path
new URLSearchParams("Sum=1+1").get("Sum");         // => 1 1
new URL("https://shop.example/1+1").pathname;      // => /1+1
encodeURIComponent("Tea & milk");                  // => Tea%20%26%20milk (for one part of a path)

// HISTORY API

// Helper: The Examples of This File Share One History, So They Run One after the Other
let oLastExample = Promise.resolve();
const runNext = (example) => {
    oLastExample = oLastExample.then(example);
    return oLastExample;
};
const goBack = () => new Promise((resolve) => {
    addEventListener("popstate", () => setTimeout(resolve), { once: true });
    history.back();
});

// pushState: Changes the Address, Loads Nothing and Fires No "popstate"
// NOTE: "popstate" comes for back and forward. After pushState() call the function that shows the view yourself.
async function showHistory() {
    const aLog = [];
    const logState = (oEvent) => aLog.push(`popstate ${oEvent.state.View}`);
    addEventListener("popstate", logState);
    history.replaceState({ View: "list" }, "", "/old/list");    // no new entry, for example for a filter
    history.pushState({ View: "detail" }, "", "/old/detail");   // a new entry
    aLog.push(`pushed ${location.pathname}`);
    await goBack();
    aLog.push(`now ${location.pathname}`);
    removeEventListener("popstate", logState);
    return aLog;
}
runNext(showHistory);  // => ["pushed /old/detail", "popstate list", "now /old/list"]

// State: A Copy, as w/ structuredClone
// NOTE: It stays after a reload, and browsers may keep it on the disk. The size can be limited: Firefox 162 refused 17
// million letters, Chrome and Edge 159 took 64 million (own test). Keep an ID in it, not the data.
runNext(() => {
    const oFilter = { Color: "red" };
    history.replaceState(oFilter, "");
    oFilter.Color = "green";
    return history.state.Color;
});  // => red

const getHistoryError = (xState, sURL) => {
    try {
        history.replaceState(xState, "", sURL);
        return "none";
    } catch (oError) {
        return oError.name;
    }
};
runNext(() => getHistoryError({ onClose: () => {} }));               // => DataCloneError
runNext(() => getHistoryError(null, "https://other.example/cart"));  // => SecurityError

// Hash: A Link to "#reviews" Fires "hashchange", pushState Does Not
runNext(async () => {
    let iChanges = 0;
    const count = () => { iChanges += 1; };
    addEventListener("hashchange", count);
    history.pushState(null, "", "#photos");
    await new Promise((resolve) => {
        addEventListener("hashchange", resolve, { once: true });
        location.hash = "reviews";
    });
    removeEventListener("hashchange", count);
    return [location.hash, iChanges];
});  // => ["#reviews", 1]

// Scroll Position: "auto" Brings It Back, "manual" Leaves It to You
// NOTE: The browser scrolls before your data has arrived, and then the page may be too short. In that case store the
// position yourself, or use intercept() below: it waits for the handler.
async function returnToList(sRestoration) {
    const oHigh = document.createElement("div");
    oHigh.style.height = "5000px";
    document.body.append(oHigh);
    history.scrollRestoration = sRestoration;
    scrollTo(0, 1000);
    history.pushState(null, "", "/old/detail");
    scrollTo(0, 0);
    await goBack();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const iPosition = scrollY;
    history.scrollRestoration = "auto";
    oHigh.remove();
    return iPosition;
}
runNext(() => returnToList("auto"));    // => 1000
runNext(() => returnToList("manual"));  // => 0

// Link: What a Router w/ a Click Listener Must Leave to the Browser
// NOTE: A link stays a real <a href>: the user can open it in a new tab, copy it, and reach it with the keyboard. The
// Navigation API below does these checks for you.
function isPlainClick(oEvent, oLink) {
    return !oEvent.defaultPrevented
        && oEvent.button === 0                                                               // not the middle button
        && !oEvent.ctrlKey && !oEvent.metaKey && !oEvent.shiftKey && !oEvent.altKey          // not a new tab
        && (oLink.target === "" || oLink.target === "_self")
        && !oLink.hasAttribute("download")
        && oLink.origin === location.origin;
}
function checkClick(oClick, oAttributes = {}) {
    const oLink = Object.assign(document.createElement("a"), { href: "/products/7", ...oAttributes });
    return isPlainClick(new MouseEvent("click", oClick), oLink);
}
[checkClick({}), checkClick({ ctrlKey: true }), checkClick({ button: 1 })];     // => [true, false, false]
[checkClick({}, { target: "_blank" }), checkClick({}, { download: "a.txt" })];  // => [false, false]
checkClick({}, { href: "https://other.example/" });                             // => false

// URLPATTERN

// Groups: ":ID" Takes One Part of the Path, a Pattern in Brackets Limits It
const oProductPattern = new URLPattern({ pathname: "/products/:ID(\\d+)" });
oProductPattern.exec("https://shop.example/products/7?color=red").pathname.groups.ID;  // => "7" (text)
oProductPattern.test("https://shop.example/products/new");                             // => false
oProductPattern.test({ pathname: "/products/7/" });                                    // => false (the last "/" counts)

// Optional Part and the Rest of a Path
new URLPattern({ pathname: "/products{/}?" }).test({ pathname: "/products/" });               // => true
new URLPattern({ pathname: "/files/*" }).exec({ pathname: "/files/a/b" }).pathname.groups[0];  // => a/b

// Route Table: The First Match Wins, So the Special Route Comes First
const aRoutes = [
    { Pattern: new URLPattern({ pathname: "/products/new" }), getTitle: () => "New product" },
    { Pattern: new URLPattern({ pathname: "/products/:ID(\\d+)" }), getTitle: ({ ID: sID }) => `Product ${sID}` },
    { Pattern: new URLPattern({ pathname: "/products{/}?" }), getTitle: () => "Products" }
];
function findView(sURL) {
    for (const { Pattern: oPattern, getTitle } of aRoutes) {
        const oMatch = oPattern.exec(sURL);
        if (oMatch !== null) return { Title: getTitle(oMatch.pathname.groups) };
    }
    return null;  // unknown: let the browser ask the server
}
findView("https://shop.example/products/7");    // => { Title: "Product 7" }
findView("https://shop.example/products/new");  // => { Title: "New product" }
findView("https://shop.example/about");         // => null

// NAVIGATION API

// After a Change of the View: Title, Focus and a Message
// NOTE: With a new page the browser does this for the user. Here your code has to do it. With the focus on the heading,
// a screen reader reads it, and the Tab key goes on from there. The message is for changes that leave the focus alone.
const oView = document.createElement("main");
oView.innerHTML = `<h1 tabindex="-1"></h1><p role="status"></p>`;
document.body.append(oView);
const [oHeading, oStatus] = oView.children;

function fillView({ Title: sTitle }) {
    document.title = `${sTitle} - Shop`;
    oHeading.textContent = sTitle;
    oStatus.textContent = "";
}
function changeView(oFound) {
    fillView(oFound);
    oHeading.focus();
}

// Event "navigate": One Listener for Links, Forms, Back, Forward and pushState
// NOTE: canIntercept is false for another origin. A click that opens a new tab does not fire the event here.
const loadView = async (oFound, oSignal) => {  // stands for fetch(sURL, { signal: oSignal })
    await new Promise((resolve) => setTimeout(resolve, 20));
    oSignal.throwIfAborted();
    return oFound;
};
function routeInPage(oEvent) {
    if (!oEvent.canIntercept || oEvent.hashChange || oEvent.downloadRequest !== null) return;
    if (oEvent.formData !== null || oEvent.navigationType === "reload") return;  // the browser sends it to the server
    const oFound = findView(oEvent.destination.url);
    if (oFound === null) return;
    oEvent.intercept({
        async handler() {
            changeView(await loadView(oFound, oEvent.signal));
        }
    });
}
navigation.addEventListener("navigate", routeInPage);
navigation.addEventListener("navigateerror", ({ error: oError }) => {
    if (oError.name !== "AbortError") oStatus.textContent = "The page could not be loaded. Please try again.";
});

const getView = () => [location.pathname, document.title, document.activeElement === oHeading];

runNext(async () => {
    const oLink = document.createElement("a");
    oLink.href = "/products/7";
    document.body.append(oLink);
    const oDone = new Promise((resolve) => navigation.addEventListener("navigatesuccess", resolve, { once: true }));
    oLink.click();
    await oDone;
    return getView();
});  // => ["/products/7", "Product 7 - Shop", true]

// Code: navigate Has Two Promises
// NOTE: "committed": the address has changed, and that is at once. "finished": the handler is done.
runNext(async () => {
    const { committed: oCommitted, finished: oFinished } = navigation.navigate("/products");
    await oCommitted;
    const aBefore = getView();
    await oFinished;
    return [aBefore[1], getView()[1]];
});  // => ["Product 7 - Shop", "Products - Shop"]

// Signal: A Newer Navigation Cancels the Older One
// NOTE: Without the signal the slower answer comes last, and the user sees the wrong view under the new address.
runNext(async () => {
    const oFirst = navigation.navigate("/products/1");
    const oSecond = navigation.navigate("/products/2");
    oFirst.committed.catch(() => {});
    const [oFirstEnd, oSecondEnd] = await Promise.allSettled([oFirst.finished, oSecond.finished]);
    return [oFirstEnd.reason.name, oSecondEnd.status, document.title];
});  // => ["AbortError", "fulfilled", "Product 2 - Shop"]

// Entries: The Own Part of the History, w/ Addresses
// NOTE: Only entries of your origin that follow each other. The key belongs to the place in the list, so you can go
// back to it, however many steps it is away.
runNext(async () => {
    const oList = navigation.entries().findLast((oEntry) => new URL(oEntry.url).pathname === "/products");
    const iBefore = navigation.currentEntry.index;
    await navigation.traverseTo(oList.key).finished;
    return [location.pathname, navigation.currentEntry.key === oList.key, iBefore - navigation.currentEntry.index];
});  // => ["/products", true, 2] (two steps at once)

// Form: GET Has the Values in the Address, POST in formData
// NOTE: If you intercept a POST, you have to send it yourself. This page leaves it to the browser.
const submitForm = (sMethod) => runNext(async () => {
    const oForm = document.createElement("form");
    oForm.method = sMethod;
    oForm.action = "/search";
    oForm.innerHTML = `<input name="Text" value="Tea">`;
    document.body.append(oForm);
    let aSeen;
    const look = (oEvent) => {
        aSeen = [new URL(oEvent.destination.url).search, oEvent.formData?.get("Text") ?? null];
        oEvent.preventDefault();  // only for this example: nothing is sent
    };
    navigation.addEventListener("navigate", look, { once: true });
    oForm.requestSubmit();
    await new Promise((resolve) => setTimeout(resolve));
    oForm.remove();
    return aSeen;
});
submitForm("get");   // => ["?Text=Tea", null]
submitForm("post");  // => ["", "Tea"]

// Start: Show the View That Belongs to the Address, w/out Moving the Focus
// NOTE: The page has just been loaded, and the browser takes care of the focus and tells a screen reader the title.
function startView(sURL) {
    const oFound = findView(sURL);
    if (oFound !== null) fillView(oFound);
}

function showStart(sURL) {  // for the example: as if the page had been loaded under this address
    startView(sURL);
    return [document.title, document.activeElement === oHeading];
}
showStart("https://shop.example/products/11");  // => ["Product 11 - Shop", false]

startView(location.href);  // the real start
