// Page: A Box That Scrolls, w/ One Element out of Sight
const oBox = document.createElement("div");
const oGap = document.createElement("div");
const oItem = document.createElement("div");
oBox.style.cssText = "width: 200px; height: 100px; overflow: auto";
oGap.style.height = "150px";
oItem.style.height = "20px";
oBox.append(oGap, oItem);
document.body.append(oBox);

const wait = (iMilliseconds) => new Promise((resolve) => setTimeout(resolve, iMilliseconds));

// Helper: Wait Until the Browser Has Drawn Some Pictures
// NOTE: These observers report when a picture is drawn. A fixed time such as 100 ms is too short on a busy computer.
async function waitForPictures(iPictures = 3) {
    for (let i = 0; i < iPictures; i += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }
}

// Intersection: The First Call Comes at Once, Also for an Element That Nobody Sees
// NOTE: So check isIntersecting. A call alone does not mean "visible".
async function watchItem() {
    const aSeen = [];
    const oObserver = new IntersectionObserver((aEntries) => {
        aSeen.push(aEntries.at(-1).isIntersecting);  // the last entry is the newest
    }, { root: oBox });
    oObserver.observe(oItem);
    await waitForPictures();
    oBox.scrollTop = 100;
    await waitForPictures();
    oObserver.disconnect();
    oBox.scrollTop = 0;
    await waitForPictures();
    return aSeen;
}
const oWatched = watchItem();
oWatched;  // => [false, true]

// Intersection: Ask Once, and Get the Answer in a Promise
function getEntry(oElement, oOptions) {
    return new Promise((resolve) => {
        const oObserver = new IntersectionObserver(([oEntry]) => {
            oObserver.disconnect();
            resolve(oEntry);
        }, oOptions);
        oObserver.observe(oElement);
    });
}

// Intersection: rootMargin Makes the Area Larger, for Loading Before the User Arrives
// NOTE: Only px and %, not em. How to use it for lists and pictures: ./LongLists.js and ./ResourceLoading.js in
// 08-Performance-and-Memory.
async function compareMargins() {
    await oWatched;
    const oPlain = await getEntry(oItem, { root: oBox });
    const oEarly = await getEntry(oItem, { root: oBox, rootMargin: "0px 0px 100px 0px" });
    return [oPlain.isIntersecting, oEarly.isIntersecting];
}
compareMargins();  // => [false, true]

// Trap: threshold 1 Never Comes True for an Element That Is Higher Than the Box
// NOTE: 150 of its pixels, but the box shows only 100. With threshold 0.5 or 0 it works.
async function compareThresholds() {
    await oWatched;
    const oWhole = await getEntry(oGap, { root: oBox, threshold: 1 });
    const oHalf = await getEntry(oGap, { root: oBox, threshold: 0.5 });
    return `${oWhole.intersectionRatio.toFixed(2)}: ${oWhole.isIntersecting}, ${oHalf.isIntersecting}`;
}
compareThresholds();  // => 0.67: false, true

// Resize: The Box Sizes in One Entry
// NOTE: contentRect is the old form of contentBoxSize. The sizes are arrays, because an element in columns can have
// several boxes.
const oCard = document.createElement("div");
oCard.style.cssText = "box-sizing: content-box; width: 100px; height: 50px; padding: 10px; border: 1px solid";
document.body.append(oCard);

function getSizes(oElement) {
    return new Promise((resolve) => {
        const oObserver = new ResizeObserver(([oEntry]) => {
            oObserver.disconnect();
            const [{ inlineSize: iContent }] = oEntry.contentBoxSize;
            const [{ inlineSize: iBorder }] = oEntry.borderBoxSize;
            resolve({ Content: iContent, Border: iBorder });
        });
        oObserver.observe(oElement);
    });
}
getSizes(oCard);  // => { Content: 100, Border: 122 }

// Resize: What Counts as a Change
// NOTE: The first call comes at once here, too. The option box says which size is watched. A transform changes no size.
async function countResizes(sBox, change) {
    const oElement = oCard.cloneNode();
    let iCalls = 0;
    const oObserver = new ResizeObserver(() => { iCalls += 1; });
    document.body.append(oElement);
    oObserver.observe(oElement, { box: sBox });
    await waitForPictures();
    change(oElement.style);
    await waitForPictures();
    oObserver.disconnect();
    oElement.remove();
    return iCalls - 1;  // without the first call
}
countResizes("content-box", (oStyle) => { oStyle.width = "150px"; });          // => 1
countResizes("content-box", (oStyle) => { oStyle.padding = "20px"; });         // => 0
countResizes("border-box", (oStyle) => { oStyle.padding = "20px"; });          // => 1
countResizes("content-box", (oStyle) => { oStyle.display = "none"; });         // => 1 (the size is 0 now)
countResizes("border-box", (oStyle) => { oStyle.transform = "scale(2)"; });    // => 0

// Trap: Changing the Watched Element in Its Own Callback
// NOTE: The browser delivers the new change only w/ the next picture, and reports an error event at window. It is no
// exception: nothing stops, but error monitoring collects it. preventDefault() works on this event in Chrome and
// Edge 159, not in Firefox 162.
async function growInCallback(isEnough) {
    const oElement = oCard.cloneNode();
    const aErrors = [];
    let iCalls = 0;
    const noteError = (oEvent) => {
        oEvent.preventDefault();
        aErrors.push(oEvent.message);
    };
    const oObserver = new ResizeObserver(([oEntry]) => {
        const [{ inlineSize: iWidth }] = oEntry.contentBoxSize;
        iCalls += 1;
        if (!isEnough(iWidth) && iCalls < 4) oElement.style.width = `${iWidth + 10}px`;
    });
    window.addEventListener("error", noteError);
    document.body.append(oElement);
    oObserver.observe(oElement);
    await waitForPictures(10);
    oObserver.disconnect();
    window.removeEventListener("error", noteError);
    oElement.remove();
    return { Calls: iCalls, Errors: aErrors.length, Text: aErrors[0] ?? "" };
}

// Resize: Avoid the Loop, Change Only When Needed
// NOTE: Better still: change a child or another element instead of the watched one, or let a container query do it.
async function compareLoops() {
    const oLoop = await growInCallback(() => false);
    const oGuarded = await growInCallback((iWidth) => iWidth >= 100);
    return [oLoop, oGuarded];
}
compareLoops();
// => Result
/*
[
    { Calls: 4, Errors: 3, Text: "ResizeObserver loop completed with undelivered notifications." },
    { Calls: 1, Errors: 0, Text: "" }
]
*/

// Mutation: All Changes of One Run of the Code Arrive in One Call
// NOTE: The callback is a microtask: after the current code, but before the next picture.
async function collectChanges() {
    const oElement = document.createElement("p");
    const aCalls = [];
    const oObserver = new MutationObserver((aRecords) => aCalls.push(aRecords.map((oRecord) => oRecord.type)));
    oObserver.observe(oElement, { childList: true, attributes: true, characterData: true, subtree: true });
    oElement.append("Tea");
    oElement.title = "Drink";
    oElement.title = "Drink";  // the same value is a change, too
    oElement.firstChild.data = "Milk";
    const iBefore = aCalls.length;
    await null;
    oObserver.disconnect();
    return [iBefore, aCalls];
}
collectChanges();  // => [0, [["childList", "attributes", "attributes", "characterData"]]]

// Mutation: What Is Not Reported
// NOTE: The text that a user types is a property, not a part of the tree. Use the input event for it.
async function changeValue() {
    const oInput = document.createElement("input");
    let iRecords = 0;
    const oObserver = new MutationObserver((aRecords) => { iRecords += aRecords.length; });
    oObserver.observe(oInput, { attributes: true, childList: true, subtree: true, characterData: true });
    oInput.value = "Tea";
    await null;
    const iAfterValue = iRecords;
    oInput.setAttribute("value", "Tea");
    await null;
    oObserver.disconnect();
    return [iAfterValue, iRecords];
}
changeValue();  // => [0, 1]

// Mutation: disconnect() Throws Away What Is Waiting, takeRecords() Gets It First
function stopWatching(bTake) {
    const oElement = document.createElement("p");
    let iRecords = 0;
    const count = (aRecords) => { iRecords += aRecords.length; };
    const oObserver = new MutationObserver(count);
    oObserver.observe(oElement, { attributes: true });
    oElement.title = "Drink";
    if (bTake) count(oObserver.takeRecords());
    oObserver.disconnect();
    return wait(0).then(() => iRecords);
}
stopWatching(false);  // => 0
stopWatching(true);   // => 1

// Trap: A Loop Through the Own Change
// NOTE: Microtasks run until none is left, so a real endless loop blocks the page. This one stops after 5 calls.
async function countOwnChanges(bIgnoreOwn) {
    const oElement = document.createElement("p");
    let iCalls = 0;
    const oObserver = new MutationObserver(() => {
        iCalls += 1;
        if (iCalls < 5) oElement.dataset.changes = iCalls;
        if (bIgnoreOwn) oObserver.takeRecords();  // the own change is thrown away
    });
    oObserver.observe(oElement, { attributes: true });
    oElement.title = "Drink";
    await wait(0);
    oObserver.disconnect();
    return iCalls;
}
countOwnChanges(false);  // => 5
countOwnChanges(true);   // => 1

// Media Query: An Event Only When the Answer Changes, Not for Every Pixel
// NOTE: There is no disconnect(). Remove the listener, here w/ a signal. The frame stands for a window of another size.
async function watchWidth() {
    const oFrame = document.createElement("iframe");
    const oController = new AbortController();
    const aAnswers = [];
    oFrame.style.width = "500px";
    document.body.append(oFrame);
    await waitForPictures();
    const oQuery = oFrame.contentWindow.matchMedia("(min-width: 600px)");
    aAnswers.push(oQuery.matches);
    oQuery.addEventListener("change", (oEvent) => aAnswers.push(oEvent.matches), { signal: oController.signal });
    for (const iWidth of [550, 700, 800, 400]) {
        oFrame.style.width = `${iWidth}px`;
        await waitForPictures();
    }
    oController.abort();
    oFrame.style.width = "700px";
    await waitForPictures();
    oFrame.remove();
    return aAnswers;
}
watchWidth();  // => [false, true, false]

// Life Time: What Keeps an Observer Alive
// NOTE: An IntersectionObserver or a ResizeObserver lives as long as it observes something, even if no variable holds
// it. Its callback keeps everything alive that it uses. So call disconnect(), or unobserve() for each element that you
// remove.
// NOTE: A MutationObserver belongs to the node that it watches. When the node is gone, the observation ends, too.
// NOTE: More about what stays in memory: ./MemoryLeaks.md in 08-Performance-and-Memory. Long tasks have an observer of
// their own: ./LongTasks.js there.
