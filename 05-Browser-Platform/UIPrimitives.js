// VERSION-DEPENDENT: popover, Baseline newly available (2025-01-27)
// VERSION-DEPENDENT: requestClose, Baseline newly available (2025-05-27)
// VERSION-DEPENDENT: view transitions, Baseline newly available (2025-10-14)
// VERSION-DEPENDENT: command, Baseline newly available (2025-12-12)
// VERSION-DEPENDENT: closedby, Baseline newly available (2026-12-14)

// NOTE: alert() and confirm() stop the page until the user answers, and you cannot style them. With a <dialog> your
// code goes on and gets the answer later.

// Helper: Elements for One Example, in the Page
function createBox(sHTML) {
    const oBox = document.createElement("div");
    oBox.innerHTML = sHTML;  // fixed text of this file, never data
    document.body.append(oBox);
    return oBox;
}

// Helper: The Examples Run One after the Other, Because an Open Dialog Closes the Popovers of the Others
let oLastExample = Promise.resolve();
const runNext = (example) => {
    oLastExample = oLastExample.then(example);
    return oLastExample;
};
const waitFor = (oTarget, sEvent) => new Promise((resolve) => {
    oTarget.addEventListener(sEvent, resolve, { once: true });
});

// DIALOG

// Helper: Close Like the Escape Key, "cancel" Can Stop It
// NOTE: Older browsers have no requestClose(). There this function sends "cancel" itself.
function askToClose(oDialog) {
    if (typeof oDialog.requestClose === "function") {
        oDialog.requestClose();
    } else if (oDialog.dispatchEvent(new Event("cancel", { cancelable: true }))) {
        oDialog.close();
    }
}

// Question: A Promise Instead of confirm
// NOTE: aria-labelledby gives the dialog its name for screen readers. autofocus is on the button that does no harm. A
// form with method="dialog" sends nothing: it closes the dialog, and the value of the button becomes returnValue. After
// Escape returnValue stays as it was, so set it to "" before.
const oQuestion = createBox(`
    <dialog aria-labelledby="question-title">
        <h2 id="question-title"></h2>
        <form method="dialog">
            <button value="delete">Delete</button>
            <button value="" autofocus>Cancel</button>
        </form>
    </dialog>`).firstElementChild;

async function askUser(sQuestion) {
    oQuestion.querySelector("h2").textContent = sQuestion;
    oQuestion.returnValue = "";
    oQuestion.showModal();
    await waitFor(oQuestion, "close");
    return oQuestion.returnValue === "delete";
}

async function showAnswers() {
    const oOpener = createBox("<button>Delete order</button>").firstElementChild;
    oOpener.focus();
    const oFirst = askUser("Delete order 7?");
    const sFocus = document.activeElement.textContent;
    oQuestion.querySelector("[value=delete]").click();
    const bFirst = await oFirst;
    const bFocusBack = document.activeElement === oOpener;  // the browser gives the focus back
    const oSecond = askUser("Delete order 8?");
    askToClose(oQuestion);  // does the same as the Escape key
    return [sFocus, bFirst, bFocusBack, await oSecond];
}
runNext(showAnswers);  // => ["Cancel", true, true, false]

// showModal or show: Only showModal Locks the Rest of the Page
// NOTE: With show() or the attribute "open" the page stays usable, Escape does nothing, and there is no ::backdrop.
// That is right for a hint, not for a question.
function compareShow(sMethod) {
    const oBox = createBox(`<button>Outside</button><dialog aria-label="Hint"><button>Inside</button></dialog>`);
    const [oOutside, oDialog] = oBox.children;
    oDialog[sMethod]();
    oOutside.focus();
    const aResult = [oDialog.matches(":modal"), document.activeElement === oOutside];
    oDialog.close();
    oBox.remove();
    return aResult;
}
runNext(() => compareShow("showModal"));  // => [true, false]
runNext(() => compareShow("show"));       // => [false, true]

// Trap: showModal on a Dialog That Is Open Already
function showTwice(sFirst) {
    const oDialog = createBox(`<dialog aria-label="Hint">Hello</dialog>`).firstElementChild;
    oDialog[sFirst]();
    try {
        oDialog.showModal();
        return "no error";
    } catch (oError) {
        return oError.name;
    } finally {
        oDialog.close();
    }
}
runNext(() => showTwice("show"));       // => InvalidStateError
runNext(() => showTwice("showModal"));  // => no error (it is modal already)

// Ask before Closing: "cancel" Comes before "close" and Can Be Stopped
// NOTE: "cancel" comes for Escape, for requestClose() and, with closedby="any", for a click beside the dialog, but not
// for close(). You cannot lock the user in: preventDefault() stops Escape only if the user has clicked or typed since
// the last time. Otherwise the dialog closes anyway, so keep a text that must not get lost.
function closeWithInput(bOldBrowser) {
    const oDialog = createBox(`<dialog aria-label="Edit"><input></dialog>`).firstElementChild;
    if (bOldBrowser) oDialog.requestClose = undefined;
    const oInput = oDialog.firstElementChild;
    oDialog.addEventListener("cancel", (oEvent) => {
        if (oInput.value !== "") oEvent.preventDefault();  // show "Discard the text?" here
    });
    oDialog.showModal();
    oInput.value = "typed";
    askToClose(oDialog);
    const bStillOpen = oDialog.open;
    oInput.value = "";
    askToClose(oDialog);
    return [bStillOpen, oDialog.open];
}
runNext(() => closeWithInput(false));  // => [true, false]
runNext(() => closeWithInput(true));   // => [true, false] (the way for older browsers)

// Light Dismiss: closedby Says What May Close the Dialog
// NOTE: "any": Escape and a click beside it. "closerequest": only Escape, as with showModal() and no attribute. "none":
// only your code. In older browsers the attribute does nothing, so a button "Close" is always needed.
const oInfo = createBox(`
    <dialog closedby="any" aria-label="Opening hours">
        <p>9 to 17</p>
        <form method="dialog"><button>Close</button></form>
    </dialog>`).firstElementChild;
const openInfo = () => oInfo.showModal();
oInfo.closedBy;  // => any

// Dialog in a Dialog: Escape Closes Only the Upper One
// NOTE: The upper dialog also locks the lower one. More than two are hard to follow for every user (team advice).
function openTwo() {
    const [oLower, oUpper] = createBox(`
        <dialog aria-label="Order"><button>Delete</button></dialog>
        <dialog aria-label="Really?"><button>Yes</button></dialog>`).children;
    oLower.showModal();
    oUpper.showModal();
    oLower.firstElementChild.focus();
    const bLowerLocked = document.activeElement !== oLower.firstElementChild;
    askToClose(oUpper);
    const aOpen = [oLower.open, oUpper.open];
    oLower.close();
    return [bLowerLocked, ...aOpen];
}
runNext(openTwo);  // => [true, true, false]

// POPOVER

// Button and Popover: Two Attributes, No Script
// NOTE: The browser opens it, closes it with Escape or a click beside it, and tells screen readers whether it is open.
// It gives no role: for a menu you still need roles and arrow keys.
const oMenuBox = createBox(`
    <button popovertarget="shop-menu">Menu</button>
    <div id="shop-menu" popover><a href="#cart">Cart</a></div>`);
const [oMenuButton, oMenu] = oMenuBox.children;
const isOpen = (oPopover) => oPopover.matches(":popover-open");

runNext(() => {
    const aStates = [];
    for (let i = 0; i < 2; i += 1) {
        oMenuButton.click();
        aStates.push(isOpen(oMenu));
    }
    return aStates;
});  // => [true, false]

// "auto" or "manual": An "auto" Popover Closes the Other One, a "manual" One Stays
function openPopovers(sSecond) {
    const [oFirst, oSecond] = createBox(`<div popover>1</div><div popover="${sSecond}">2</div>`).children;
    oFirst.showPopover();
    oSecond.showPopover();
    const aOpen = [isOpen(oFirst), isOpen(oSecond)];
    oFirst.hidePopover();
    oSecond.hidePopover();
    return aOpen;
}
runNext(() => openPopovers("auto"));    // => [false, true]
runNext(() => openPopovers("manual"));  // => [true, true] (for example a message that closes itself)

// Events: "beforetoggle" at Once, "toggle" Later
// NOTE: Fill the popover in "beforetoggle". There preventDefault() can also stop the opening, but not the closing.
async function logToggle() {
    const oPopover = createBox("<div popover>1</div>").firstElementChild;
    const aLog = [];
    oPopover.addEventListener("beforetoggle", (oEvent) => aLog.push(`before ${oEvent.newState}`));
    const oToggled = waitFor(oPopover, "toggle").then((oEvent) => aLog.push(`toggle ${oEvent.newState}`));
    oPopover.showPopover();
    aLog.push("next line");
    await oToggled;
    oPopover.hidePopover();
    return aLog;
}
runNext(logToggle);  // => ["before open", "next line", "toggle open", "before closed"]

// COMMAND

// command and commandfor: A Button for a Dialog w/out a Script
// NOTE: Built in are "show-modal", "close" and "request-close" for a dialog and "toggle-popover", "show-popover" and
// "hide-popover" for a popover. An own command begins with "--" and only fires the event.
const oCommandBox = createBox(`
    <button commandfor="help" command="show-modal">Help</button>
    <button commandfor="help" command="--next-page">Next</button>
    <dialog id="help" aria-label="Help"><button commandfor="help" command="close">Close</button></dialog>`);

runNext(() => {
    const [oShow, oNextPage, oHelp] = oCommandBox.children;
    const aLog = [];
    oHelp.addEventListener("command", (oEvent) => aLog.push(oEvent.command));
    oNextPage.click();
    oShow.click();
    aLog.push(oHelp.open);
    oHelp.firstElementChild.click();
    aLog.push(oHelp.open);
    return aLog;
});  // => ["--next-page", "show-modal", true, "close", false]

// INERT

// inert: No Focus, No Click, Not There for Screen Readers
// NOTE: showModal() does this for the rest of the page itself. Use inert for a part that waits, or for a view that is
// moved out of sight. Show it with CSS as well: [inert] { opacity: 0.5; }.
runNext(() => {
    const oBox = createBox(`<div inert><button>Pay</button></div>`);
    const oPay = oBox.querySelector("button");
    oPay.focus();
    const bLocked = document.activeElement !== oPay;
    oBox.firstElementChild.inert = false;
    oPay.focus();
    return [bLocked, document.activeElement === oPay];
});  // => [true, true]

// Trap: inert Stops the User, Not the Script
runNext(() => {
    let iClicks = 0;
    const oButton = createBox(`<div inert><button>Pay</button></div>`).querySelector("button");
    oButton.addEventListener("click", () => { iClicks += 1; });
    oButton.click();
    return iClicks;
});  // => 1

// TOP LAYER

// Top Layer: Above Every z-index, Also Out of a Box w/ overflow: hidden
// NOTE: Modal dialogs and open popovers are there, the last one on top. z-index does not count in it. A message above a
// modal dialog has to be a popover that is opened later, and it must be inside the dialog, or the user cannot click it.
function getTopElement(sZIndex) {
    const oBox = createBox(`
        <div id="cover" style="position: fixed; inset: 0; z-index: ${sZIndex}"></div>
        <div style="overflow: hidden; height: 0">
            <div id="hint" popover style="position: fixed; inset: 0; width: auto; height: auto">Hint</div>
        </div>`);
    const oHint = oBox.querySelector("#hint");
    const getID = () => document.elementFromPoint(100, 100).id;
    const sBefore = getID();
    oHint.showPopover();
    const sAfter = getID();
    oHint.hidePopover();
    oBox.remove();
    return [sBefore, sAfter];
}
runNext(() => getTopElement("2147483647"));  // => ["cover", "hint"]

// Trap: A Dialog Does Not Protect against Clickjacking
// NOTE: If a foreign page shows your page in a frame, it can also steal the click on "Delete" in the dialog. The server
// has to forbid the frame: ./Framing.md in 07-Security.

// VIEW TRANSITIONS

// changeView: w/ a Transition If the Browser Can and the User Wants It
// NOTE: The change itself must always happen. Between two pages no script is needed, only this CSS in both of them:
// @view-transition { navigation: auto; } (Baseline newly available since 2026-12-08). It is not part of this file.
function changeView(update) {
    const bNoMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (bNoMotion || !document.startViewTransition) return Promise.resolve().then(update);
    const oTransition = document.startViewTransition(update);
    oTransition.ready.catch(() => {});     // no animation, for example in a hidden tab: not an error for the user
    oTransition.finished.catch(() => {});  // rejects together with updateCallbackDone
    return oTransition.updateCallbackDone;     // rejects if the update fails
}
async function showChange() {
    const oView = createBox("<p>list</p>").firstElementChild;
    const oChanged = changeView(() => { oView.textContent = "detail"; });
    const sNextLine = oView.textContent;  // the update runs later, after the picture of the old state
    await oChanged;
    return [sNextLine, oView.textContent];
}
runNext(showChange);  // => ["list", "detail"]

// Update That Fails: No Animation, and the Error Arrives
runNext(() => changeView(() => { throw new Error("no data"); }).catch((oError) => oError.message));  // => no data

// Order: update, Then the Promises
// NOTE: While the animation runs, the page takes no clicks. Keep it short, and do not wait for data inside the update:
// until then the user sees a frozen picture.
async function logTransition() {
    if (!document.startViewTransition) return "no transitions here";
    const aLog = [];
    const oTransition = document.startViewTransition(() => { aLog.push("update"); });
    oTransition.updateCallbackDone.then(() => aLog.push("done"));
    oTransition.ready.then(() => {
        aLog.push("ready");
        oTransition.skipTransition();  // ends the animation at once, the change stays
    });
    await oTransition.finished;
    return [...aLog, "finished"];
}
runNext(logTransition);  // => ["update", "done", "ready", "finished"]
