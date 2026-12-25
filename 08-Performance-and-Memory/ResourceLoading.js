// VERSION-DEPENDENT: fetchPriority, Baseline newly available (2024-10-29); speculation rules and rel="prefetch", limited availability

// Feature Checks: What Does This Browser Know?
const oLinkTypes = document.createElement("link").relList;
oLinkTypes.supports("preload");                      // => true
oLinkTypes.supports("modulepreload");                // => true
oLinkTypes.supports("prefetch");                     // => e.g. true (not in Safari)
"fetchPriority" in HTMLImageElement.prototype;       // => true
HTMLScriptElement.supports?.("speculationrules");    // => e.g. true (not in Firefox)

// Helper: Small Files as Blob Addresses, So the Examples Need No Server
const createFile = (sText, sType) => URL.createObjectURL(new Blob([sText], { type: sType }));
const createScript = (sText) => createFile(sText, "text/javascript");
const createPicture = () => createFile("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"40\" height=\"30\"/>", "image/svg+xml");

// Scripts in the HTML: Three Ways, Three Orders
/*
<script src="a.js"></script>                 stops the parser until the script has run
<script defer src="a.js"></script>           after the parser, in the order of the page
<script type="module" src="a.js"></script>   the same, with its imports
<script async src="a.js"></script>           as soon as it is there, in any order
*/

// Trap: An Inserted Script Is Always async
document.createElement("script").async;  // => true

// Inserted Scripts in a Fixed Order: async = false, Requests Still in Parallel
globalThis.aRun = [];
function loadScripts(aPaths) {
    return Promise.all(aPaths.map((sPath) => new Promise((resolve, reject) => {
        const oScript = document.createElement("script");
        oScript.async = false;
        oScript.src = sPath;
        oScript.onload = resolve;
        oScript.onerror = () => reject(new Error(`Not loaded: ${sPath}`));
        document.head.append(oScript);
    })));
}
async function showScriptOrder() {
    await loadScripts([createScript("aRun.push('library')"), createScript("aRun.push('plugin')")]);
    return globalThis.aRun.join(", ");
}
showScriptOrder();  // => library, plugin

// Load on Demand: import() at the First Use, One Request for Many Clicks
function createLoader(load) {
    let oPromise;
    return () => {
        oPromise ??= load().catch((oError) => {
            oPromise = undefined;  // the next click may try again
            throw oError;
        });
        return oPromise;
    };
}
async function clickTwice() {
    let iLoads = 0;
    const loadEditor = createLoader(() => {
        iLoads += 1;
        return import(createScript("export const openEditor = () => 'open';"));
    });
    const [oFirst, oSecond] = await Promise.all([loadEditor(), loadEditor()]);
    return [oFirst.openEditor(), oSecond.openEditor(), iLoads].join(", ");
}
clickTwice();  // => open, open, 1

// Load Again after an Error
async function clickAfterError() {
    let iLoads = 0;
    const loadChart = createLoader(async () => {
        iLoads += 1;
        if (iLoads === 1) {
            throw new Error("offline");
        }
        return "chart";
    });
    const sFirst = await loadChart().catch((oError) => oError.message);
    return `${sFirst}, ${await loadChart()}`;
}
clickAfterError();  // => offline, chart

// Load on Intent: Start When the Pointer or the Focus Arrives, Before the Click
function loadOnIntent(oButton, load) {
    const start = () => load().catch(() => {});  // the click shows the error
    oButton.addEventListener("pointerenter", start, { once: true });
    oButton.addEventListener("focus", start, { once: true });
    oButton.addEventListener("click", load);
}
function countIntentLoads() {
    let iLoads = 0;
    const oButton = document.createElement("button");
    loadOnIntent(oButton, createLoader(async () => { iLoads += 1; }));
    oButton.dispatchEvent(new PointerEvent("pointerenter"));
    const iBeforeClick = iLoads;
    oButton.click();
    return [iBeforeClick, iLoads];
}
countIntentLoads();  // => [1, 1]

// Preload from a Script: The Type Is Required, a Font Also Needs crossorigin
function createPreload(sPath, sAs) {
    const oLink = document.createElement("link");
    oLink.rel = "preload";
    oLink.as = sAs;
    if (sAs === "font" || sAs === "fetch") {
        oLink.crossOrigin = "anonymous";  // otherwise the file is loaded twice
    }
    oLink.href = sPath;
    return oLink;  // document.head.append(oLink) starts the request
}
createPreload("/text.woff2", "font").outerHTML;  // => <link rel="preload" as="font" crossorigin="anonymous" href="/text.woff2">
createPreload("/hero.webp", "image").outerHTML;  // => <link rel="preload" as="image" href="/hero.webp">
createPreload("/data.bin", "file").as === "";    // => true (unknown type: the browser ignores the link)

// fetchPriority: One Picture First, the Others Later
function createHeroPicture(sPath) {
    const oImage = new Image(400, 300);
    oImage.fetchPriority = "high";  // before src, because src starts the request
    oImage.src = sPath;
    return oImage;
}
createHeroPicture(createPicture()).fetchPriority;  // => high

const oThumbnail = new Image();
oThumbnail.fetchPriority;             // => auto
oThumbnail.fetchPriority = "urgent";  // not a valid value, no error
oThumbnail.fetchPriority;             // => auto

// fetch w/ a Priority: Background Data Must Not Slow Down the Page
const loadStatistics = () => fetch("/statistics", { priority: "low" });

// loading="lazy": The Picture near the Window Loads, the Far One Waits
function addPicture(iTop, sLoading) {
    const oImage = new Image(40, 30);
    oImage.loading = sLoading;  // before src
    oImage.style.cssText = `position: absolute; left: 0; top: ${iTop}px`;
    oImage.src = createPicture();
    document.body.append(oImage);
    return oImage;
}
const waitForLoad = (oImage) => new Promise((resolve) => {
    oImage.complete ? resolve() : oImage.addEventListener("load", resolve, { once: true });
});
async function showLazyPictures() {
    const oNear = addPicture(0, "lazy");
    const oFar = addPicture(20000, "lazy");
    await waitForLoad(oNear);
    const bFarBefore = oFar.complete;
    oFar.scrollIntoView();
    await waitForLoad(oFar);
    scrollTo(0, 0);
    const aResult = [oNear.complete, bFarBefore, oFar.complete];
    [oNear, oFar].forEach((oImage) => oImage.remove());
    return aResult;
}
showLazyPictures();  // => [true, false, true]

// Check: Which Lazy Pictures Are Visible Right at the Start?
function getLazyPicturesInView() {
    return [...document.querySelectorAll("img[loading=lazy]")].filter((oImage) => {
        const { top: fTop, bottom: fBottom } = oImage.getBoundingClientRect();
        return fTop < innerHeight && fBottom > 0;
    });
}
function checkPage() {
    const aImages = [addPicture(0, "lazy"), addPicture(50, "eager"), addPicture(20000, "lazy")];
    const iFound = getLazyPicturesInView().length;
    aImages.forEach((oImage) => oImage.remove());
    return iFound;
}
checkPage();  // => 1

// Next Page: Speculation Rules, Otherwise rel="prefetch", Otherwise Nothing
const isSafeToLoad = (sPath) => !/^\/(logout|cart\/add)/.test(sPath);  // these addresses change something
function createNextPageHint(aPaths, sWay) {
    const aSafe = aPaths.filter(isSafeToLoad);
    if (sWay === "speculationrules") {
        const oScript = document.createElement("script");
        oScript.type = "speculationrules";
        oScript.textContent = JSON.stringify({ prefetch: [{ urls: aSafe, eagerness: "moderate" }] });
        return [oScript];
    }
    if (sWay === "prefetch") {
        return aSafe.map((sPath) => Object.assign(document.createElement("link"), { rel: "prefetch", href: sPath }));
    }
    return [];
}
function getBestWay() {
    if (HTMLScriptElement.supports?.("speculationrules")) {
        return "speculationrules";
    }
    return oLinkTypes.supports("prefetch") ? "prefetch" : "none";
}
getBestWay();  // => e.g. speculationrules
createNextPageHint(["/products", "/logout"], "speculationrules")[0].textContent;
// => {"prefetch":[{"urls":["/products"],"eagerness":"moderate"}]}
createNextPageHint(["/products", "/logout"], "prefetch")[0].outerHTML;  // => <link rel="prefetch" href="/products">
createNextPageHint(["/products"], "none").length;  // => 0

// Which Files Were Found Late? Start Time and Who Asked for Them
function getLoadOrder() {
    return performance.getEntriesByType("resource")
        .toSorted((oFirst, oSecond) => oFirst.startTime - oSecond.startTime)
        .map((oEntry) => `${Math.round(oEntry.startTime)} ms ${oEntry.initiatorType} ${new URL(oEntry.name).pathname}`);
}
getLoadOrder();  // => e.g. ["12 ms link /page.css", "13 ms script /app.js", "240 ms css /text.woff2"]
