// Page: Two Products and a Search Form
// NOTE: insertAdjacentHTML() only for fixed text like this, never for data: ./XSS.md in 07-Security.
document.body.insertAdjacentHTML("beforeend", `
    <ul>
        <li data-id="P1"><button><span>Tea</span></button></li>
        <li data-id="P2"><button><span>Milk</span></button></li>
    </ul>
    <form><input name="Text"><input name="Size"></form>`);

const oList = document.querySelector("ul");
const oForm = document.querySelector("form");
const oButton = oList.querySelector("button");
const oText = oButton.querySelector("span");

// Order: Down to the Target w/ capture, Then up Again
// NOTE: The order in the code does not matter. On the same element, capture listeners come first, also at the target.
function listOrder() {
    const { signal: oSignal, abort } = createStop();
    const aOrder = [];
    [document, oList, oButton].forEach((oNode) => {
        const add = (sWay) => aOrder.push(`${oNode.nodeName} ${sWay}`);
        oNode.addEventListener("click", () => add("up"), { signal: oSignal });
        oNode.addEventListener("click", () => add("down"), { capture: true, signal: oSignal });
    });
    oButton.click();
    abort();
    return aOrder;
}

// Helper: One Signal Removes All Listeners of an Example
function createStop() {
    const oController = new AbortController();
    return { signal: oController.signal, abort: () => oController.abort() };
}
listOrder();  // => ["#document down", "UL down", "BUTTON down", "BUTTON up", "UL up", "#document up"]

// Target: Where It Happened. currentTarget: Where the Listener Is
function showTargets() {
    let sTargets = "";
    oList.addEventListener("click", ({ target: oTarget, currentTarget: oCurrent }) => {
        sTargets = `${oTarget.nodeName} in ${oCurrent.nodeName}`;
    }, { once: true });
    oText.click();  // like a user who hits the text inside the button
    return sTargets;
}
showTargets();  // => SPAN in UL

// Delegation: One Listener for All Rows, Also for Later Ones
// NOTE: closest() starts at the element that was hit and goes up. It can leave the list, so check contains().
function getProductID(oEvent) {
    const oHit = oEvent.target.closest("button");
    return oHit && oEvent.currentTarget.contains(oHit) ? oHit.closest("li").dataset.id : null;
}
function clickRows() {
    const { signal: oSignal, abort } = createStop();
    const aIDs = [];
    oList.addEventListener("click", (oEvent) => aIDs.push(getProductID(oEvent)), { signal: oSignal });
    const oRow = oList.lastElementChild.cloneNode(true);
    oRow.dataset.id = "P3";
    oList.append(oRow);
    oText.click();
    oRow.querySelector("button").click();
    oRow.click();  // beside the button
    abort();
    oRow.remove();
    return aIDs;
}
clickRows();  // => ["P1", "P3", null]

// Trap: Comparing target w/ the Button Fails When the Button Contains Something
function isButtonHit() {
    let bHit;
    oList.addEventListener("click", (oEvent) => { bHit = oEvent.target.tagName === "BUTTON"; }, { once: true });
    oText.click();
    return bHit;
}
isButtonHit();  // => false

// Options: once and signal
// NOTE: Which listeners stay in memory: ./MemoryLeaks.md in 08-Performance-and-Memory.
function countCalls(oOptions, stop) {
    let iCalls = 0;
    oButton.addEventListener("click", () => { iCalls += 1; }, oOptions);
    oButton.click();
    stop?.();
    oButton.click();
    return iCalls;
}
const { signal: oStopSignal, abort: stopAll } = createStop();

countCalls({ once: true });                     // => 1
countCalls({ signal: oStopSignal }, stopAll);   // => 1
countCalls({ signal: AbortSignal.abort() });    // => 0 (an aborted signal: the listener is never added)

// Options: passive Is a Promise Not to Call preventDefault()
// NOTE: The browser need not wait for the listener and can scroll at once. A call is ignored, with a warning.
function isPrevented(oTarget, sType, oOptions) {
    const oEvent = new Event(sType, { cancelable: true });
    oTarget.addEventListener(sType, () => oEvent.preventDefault(), { ...oOptions, once: true });
    oTarget.dispatchEvent(oEvent);
    return oEvent.defaultPrevented;
}
isPrevented(oList, "wheel");                     // => true
isPrevented(oList, "wheel", { passive: true });  // => false

// Trap: wheel and Touch Listeners Are Passive by Default on window, document, html and body
// NOTE: For your own scrolling, say passive: false. Firefox on a desktop computer does not do this for touch.
const aTopTargets = [window, document, document.documentElement, document.body];

aTopTargets.map((oTarget) => isPrevented(oTarget, "wheel"));       // => [false, false, false, false]
isPrevented(document, "wheel", { passive: false });                // => true
aTopTargets.map((oTarget) => isPrevented(oTarget, "touchstart"));
// => Chrome and Edge 159: [false, false, false, false]; Firefox 162: [true, true, true, true]

// Stop: Three Methods w/ Different Meanings
function getEffect(sMethod) {
    const { signal: oSignal, abort } = createStop();
    const aEffect = [];
    oButton.addEventListener("click", (oEvent) => oEvent[sMethod](), { signal: oSignal });
    oButton.addEventListener("click", () => aEffect.push("next listener"), { signal: oSignal });
    oList.addEventListener("click", () => aEffect.push("parent"), { signal: oSignal });
    if (oButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))) {
        aEffect.push("default action");
    }
    abort();
    return aEffect;
}
getEffect("preventDefault");            // => ["next listener", "parent"]
getEffect("stopPropagation");           // => ["next listener", "default action"]
getEffect("stopImmediatePropagation");  // => ["default action"]

// Not Every Event Bubbles: focus Does Not, focusin Does
// NOTE: The same is true for blur and focusout. With capture, a parent hears focus, too.
function listFocus() {
    const { signal: oSignal, abort } = createStop();
    const aHeard = [];
    const hear = (sName) => () => aHeard.push(sName);
    oForm.addEventListener("focus", hear("focus"), { signal: oSignal });
    oForm.addEventListener("focus", hear("focus w/ capture"), { capture: true, signal: oSignal });
    oForm.addEventListener("focusin", hear("focusin"), { signal: oSignal });
    oForm.elements.Text.focus();
    abort();
    oForm.elements.Text.blur();
    return aHeard;
}
listFocus();  // => ["focus w/ capture", "focusin"]

// Custom Event: Ask Before a Change
// NOTE: dispatchEvent() returns false if a listener has called preventDefault(). This needs cancelable: true.
function removeProduct(oRow, bCancelable = true) {
    const oEvent = new CustomEvent("productremove", {
        bubbles: true,
        cancelable: bCancelable,
        detail: { ID: oRow.dataset.id }
    });
    return oRow.dispatchEvent(oEvent) ? "remove it" : "keep it";
}
oList.addEventListener("productremove", (oEvent) => {
    if (oEvent.detail.ID === "P1") oEvent.preventDefault();
});
removeProduct(oList.children[0]);         // => keep it
removeProduct(oList.children[1]);         // => remove it
removeProduct(oList.children[0], false);  // => remove it (not cancelable, so nobody can object)

// Shadow DOM: An Own Event Leaves the Shadow Root Only w/ composed
// NOTE: Outside, target is the host element, not the button inside. Events of the user, such as click, are composed.
function sendFromShadow(bComposed) {
    const { signal: oSignal, abort } = createStop();
    const oHost = document.createElement("div");
    const oRoot = oHost.attachShadow({ mode: "open" });
    const oInner = document.createElement("button");
    const aHeard = [];
    const hear = (oEvent) => aHeard.push(`${oEvent.currentTarget.nodeName}: ${oEvent.target.nodeName}`);
    oRoot.append(oInner);
    document.body.append(oHost);
    oRoot.addEventListener("ready", hear);
    document.addEventListener("ready", hear, { signal: oSignal });
    oInner.dispatchEvent(new CustomEvent("ready", { bubbles: true, composed: bComposed }));
    abort();
    oHost.remove();
    return aHeard;
}
sendFromShadow(false);  // => ["#document-fragment: BUTTON"]
sendFromShadow(true);   // => ["#document-fragment: BUTTON", "#document: DIV"]

// Error in a Listener: The Others Still Run, and dispatchEvent() Does Not Throw
// NOTE: The error goes to window. Without preventDefault() there, it would also appear in the console.
function failInListener() {
    const { signal: oSignal, abort } = createStop();
    const aSteps = [];
    window.addEventListener("error", (oEvent) => {
        oEvent.preventDefault();
        aSteps.push(`window: ${oEvent.error.message}`);
    }, { signal: oSignal });
    oButton.addEventListener("click", () => { throw new Error("printer is off"); }, { signal: oSignal });
    oButton.addEventListener("click", () => aSteps.push("next listener"), { signal: oSignal });
    oButton.click();
    aSteps.push("after click()");
    abort();
    return aSteps;
}
failInListener();  // => ["window: printer is off", "next listener", "after click()"]

// Time: click() and dispatchEvent() Run All Listeners at Once, Microtasks Come Later
async function listSteps(click) {
    const { signal: oSignal, abort } = createStop();
    const aSteps = [];
    const { promise: oClicked, resolve } = Promise.withResolvers();
    oButton.addEventListener("click", () => {
        aSteps.push("first");
        queueMicrotask(() => aSteps.push("microtask"));
    }, { signal: oSignal });
    oButton.addEventListener("click", () => {
        aSteps.push("second");
        setTimeout(resolve);
    }, { signal: oSignal });
    click();
    await oClicked;
    abort();
    return aSteps;
}
listSteps(() => oButton.click());  // => ["first", "second", "microtask"]

// Time: A Real Click Is a Task of Its Own, Microtasks Run Between the Listeners
// NOTE: A test w/ click() therefore does not show every mistake. Call this function, then click on "Tea" with the
// mouse: first, microtask, second.
const watchRealClick = () => listSteps(() => {}).then((aSteps) => console.log(aSteps.join(", ")));

// Trap: After await It Is Too Late for preventDefault(), and currentTarget Is null
// NOTE: The browser has already decided. defaultPrevented still changes to true, which hides the mistake.
// NOTE: A copy outside the page, because Firefox 162 really submits a form in the page after dispatchEvent(), while
// Chrome and Edge 159 do not. To submit a form in code, use requestSubmit().
async function submitLate() {
    const oCopy = oForm.cloneNode();
    const oEvent = new SubmitEvent("submit", { cancelable: true });
    const oLate = {};
    oCopy.addEventListener("submit", async (oSubmit) => {
        const { currentTarget: oOwnForm } = oSubmit;  // keep what you need before the first await
        await null;
        oLate.CurrentTarget = oSubmit.currentTarget;
        oLate.Kept = oOwnForm.nodeName;
        oSubmit.preventDefault();
    }, { once: true });
    oLate.BrowserWouldSubmit = oCopy.dispatchEvent(oEvent);
    await null;
    await null;
    oLate.DefaultPrevented = oEvent.defaultPrevented;
    return oLate;
}
submitLate();  // => { BrowserWouldSubmit: true, CurrentTarget: null, Kept: "FORM", DefaultPrevented: true }
