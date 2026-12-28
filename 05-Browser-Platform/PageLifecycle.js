// Server: The Answers That This File Expects
/*
POST /api/visits   204
PUT  /api/drafts   204
*/

// State: What the User Sees Now
document.visibilityState;  // => visible

// Log: What Happens When the User Leaves and Comes Back
// NOTE: Go to another page and use the back button. Then aPageLog holds:
// pageshow false, pagehide true, hidden, visible, pageshow true.
// NOTE: "true" is persisted: the page was kept in the back/forward cache and goes on where it stopped, w/ all
// variables. After a normal load, the log starts again w/ "pageshow false".
const aPageLog = [];

window.addEventListener("pageshow", (oEvent) => aPageLog.push(`pageshow ${oEvent.persisted}`));
window.addEventListener("pagehide", (oEvent) => aPageLog.push(`pagehide ${oEvent.persisted}`));
document.addEventListener("visibilitychange", () => aPageLog.push(document.visibilityState));

// Trap: unload Does Not Run Any More, or It Costs the Back/Forward Cache
// NOTE: A frame that is removed shows the same order in one call. Chrome and Edge leave unload out. Firefox runs it,
// and does not keep a page w/ such a listener. So take pagehide.
function listLeaving() {
    const oFrame = document.createElement("iframe");
    const aEvents = [];
    document.body.append(oFrame);
    const { contentWindow: oWindow, contentDocument: oDocument } = oFrame;
    oWindow.addEventListener("pagehide", () => aEvents.push("pagehide"));
    oDocument.addEventListener("visibilitychange", () => aEvents.push(oDocument.visibilityState));
    oWindow.addEventListener("unload", () => aEvents.push("unload"));
    oFrame.remove();
    return aEvents;
}
listLeaving();
// => Chrome and Edge 159: ["pagehide", "hidden"]; Firefox 162: ["pagehide", "hidden", "unload"]

// Send at the End: visibilitychange Is the Last Event That You Can Count On
// NOTE: On a phone the user changes to another app, and the system ends the browser later. Then no pagehide comes.
// NOTE: "hidden" can come many times. So send only what is new, and start again.
const oVisit = { Clicks: 0 };

function sendVisit() {
    if (oVisit.Clicks === 0) return false;
    const oBody = new Blob([JSON.stringify(oVisit)], { type: "application/json" });
    const bQueued = navigator.sendBeacon("/api/visits", oBody);
    if (bQueued) oVisit.Clicks = 0;
    return bQueued;
}
document.addEventListener("click", () => { oVisit.Clicks += 1; });
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") sendVisit();
});
sendVisit();        // => false
oVisit.Clicks = 2;
sendVisit();        // => true (queued, which does not mean that it arrived)
sendVisit();        // => false

// sendBeacon: Only POST, No Own Headers, No Answer, Small
// NOTE: The documented limit is 64 KiB for all waiting beacons together. Do not count on more.
navigator.sendBeacon("/api/visits", "x".repeat(65537));  // => Chrome and Edge 159: false; Firefox 162: true

// fetch w/ keepalive: Another Method, Own Headers, and an Answer If the Page Is Still There
// NOTE: The size limit of keepalive: ./FetchAdvanced.js.
function sendDraft(sText) {
    return fetch("/api/drafts", {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ Text: sText })
    });
}
sendDraft("Tea").then((oResponse) => oResponse.status);  // => 204

// Draft: Save It in the Page, Not Only at the End
// NOTE: sessionStorage belongs to this tab and survives a reload. Nothing secret in it: ./TokenStorage.md in
// 07-Security.
const oInput = document.createElement("textarea");
document.body.append(oInput);

const saveDraft = () => sessionStorage.setItem("Draft", oInput.value);
const loadDraft = () => { oInput.value = sessionStorage.getItem("Draft") ?? ""; };

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveDraft();
});
oInput.value = "Two boxes of tea";
saveDraft();
oInput.value = "";
loadDraft();
oInput.value;  // => Two boxes of tea

// Hidden: Stop What Nobody Sees
// NOTE: Browsers slow timers of a hidden page down, but they do not stop them. The third parameter is only for the
// test.
function runWhileVisible(start, stop, oDocument = document) {
    const update = () => (oDocument.visibilityState === "visible" ? start() : stop());
    oDocument.addEventListener("visibilitychange", update);
    update();
}

// Test: A Target That Plays the Document
function playDocument() {
    const oDocument = new EventTarget();
    const aSteps = [];
    const show = (sState) => {
        oDocument.visibilityState = sState;
        oDocument.dispatchEvent(new Event("visibilitychange"));
    };
    oDocument.visibilityState = "visible";
    runWhileVisible(() => aSteps.push("start"), () => aSteps.push("stop"), oDocument);
    show("hidden");
    show("visible");
    return aSteps;
}
playDocument();  // => ["start", "stop", "start"]

// Clock: Start and Stop a Timer w/ It
let iTimer;
let iTicks = 0;
runWhileVisible(
    () => { iTimer = setInterval(() => { iTicks += 1; }, 1000); },
    () => clearInterval(iTimer)
);

// Back Again: Old Data on the Screen
// NOTE: After a return from the cache no script runs from the start, and no request is sent. So load the data again. If
// the user has logged out in the meantime, call location.reload().
function onReturn(refresh, oWindow = window) {
    oWindow.addEventListener("pageshow", (oEvent) => {
        if (oEvent.persisted) refresh();
    });
}
function playReturn(bPersisted) {
    const oWindow = new EventTarget();
    let sResult = "nothing to do";
    onReturn(() => { sResult = "load again"; }, oWindow);
    oWindow.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: bPersisted }));
    return sResult;
}
playReturn(false);  // => nothing to do
playReturn(true);   // => load again

// Connection: Close at the End, Open After the Return
// NOTE: pageshow also comes after the first load, so one function is enough.
let oChannel;
window.addEventListener("pageshow", () => { oChannel ??= new BroadcastChannel("orders"); });
window.addEventListener("pagehide", () => {
    oChannel?.close();
    oChannel = undefined;
});

// Unsaved Input: beforeunload Only While It Is Needed
// NOTE: The browser asks w/ its own text, and only if the user has clicked or typed something in the page.
const askBeforeLeaving = (oEvent) => oEvent.preventDefault();

function setUnsaved(bUnsaved) {
    if (bUnsaved) window.addEventListener("beforeunload", askBeforeLeaving);
    else window.removeEventListener("beforeunload", askBeforeLeaving);
}
const wouldAsk = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

wouldAsk();         // => false
setUnsaved(true);
wouldAsk();         // => true
setUnsaved(false);
wouldAsk();         // => false

// Why Was the Page Not Kept?
// NOTE: pagehide w/ persisted: false says that it will not be kept. The reason is in the developer tools ("Back/forward
// cache" under "Application" in Chrome). In code only Chrome and Edge tell it, after the return:
// performance.getEntriesByType("navigation")[0].notRestoredReasons. The reason can be hidden behind the word "masked".
performance.getEntriesByType("navigation")[0].type;  // => navigate (reload or back_forward are possible, too)
