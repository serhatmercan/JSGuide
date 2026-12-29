// Name: Small Letters, a Hyphen, and Only Once per Page
// NOTE: There is no way to take a definition back. A prefix (here "shop-") avoids a clash with the names of others.
function tryDefine(sName) {
    try {
        customElements.define(sName, class extends HTMLElement {});
        return "defined";
    } catch (oError) {
        return oError.name;
    }
}
["price", "Shop-Test", "shop-test", "shop-test"].map(tryDefine);
// => ["SyntaxError", "SyntaxError", "defined", "NotSupportedError"]

// Life: Moving an Element Disconnects and Connects It Again
// NOTE: So connectedCallback can run many times, and disconnectedCallback does not mean "over for ever".
const aLife = [];

class ShopLife extends HTMLElement {
    static observedAttributes = ["color"];  // changes of other attributes are not reported

    constructor() {
        super();
        aLife.push("constructor");
    }
    connectedCallback() {
        aLife.push("connected");
    }
    disconnectedCallback() {
        aLife.push("disconnected");
    }
    attributeChangedCallback(sName, sOld, sNew) {
        aLife.push(`${sName}: ${sOld} to ${sNew}`);
    }
}
customElements.define("shop-life", ShopLife);

function showLife() {
    const oElement = document.createElement("shop-life");
    oElement.setAttribute("color", "red");
    oElement.setAttribute("size", "2");
    document.body.append(oElement);
    document.body.prepend(oElement);  // moves it
    oElement.remove();
    return aLife;
}
showLife();  // => ["constructor", "color: null to red", "connected", "disconnected", "connected", "disconnected"]

// Constructor: No Attributes and No Children
// NOTE: Otherwise createElement() reports an error and gives back an unknown element. Allowed are start values,
// listeners and a shadow root. Everything else belongs in connectedCallback.
function showConstructorError() {
    customElements.define("shop-hasty", class extends HTMLElement {
        constructor() {
            super();
            this.textContent = "Tea";
        }
    });
    let sError = "none";
    window.addEventListener("error", (oEvent) => {
        oEvent.preventDefault();
        sError = oEvent.error.name;
    }, { once: true });
    const oElement = document.createElement("shop-hasty");
    return [oElement.constructor.name, sError];
}
showConstructorError();  // => ["HTMLUnknownElement", "NotSupportedError"]

// Trap: While the Page Is Loading, connectedCallback Sees No Children
// NOTE: It runs at the start tag. Use a slot and slotchange, see below, or load the script with defer.
async function loadFrame(sHTML) {
    const oFrame = document.createElement("iframe");
    const oLoaded = new Promise((resolve) => oFrame.addEventListener("load", resolve, { once: true }));
    oFrame.srcdoc = sHTML;
    document.body.append(oFrame);
    await oLoaded;
    return oFrame.contentDocument;
}
async function countChildren() {
    const oDocument = await loadFrame(`
        <script>
            customElements.define("shop-list", class extends HTMLElement {
                connectedCallback() { this.dataset.count = this.children.length; }
            });
        </script>
        <shop-list><p>Tea</p><p>Milk</p></shop-list>`);
    const oList = oDocument.querySelector("shop-list");
    return `at connectedCallback: ${oList.dataset.count}, later: ${oList.children.length}`;
}
countChildren();  // => at connectedCallback: 0, later: 2

// Clean Up: One Signal for All Listeners
// NOTE: Without it, each move adds a listener, and window keeps the removed element in memory.
class ShopOnline extends HTMLElement {
    #oConnected;
    calls = 0;

    connectedCallback() {
        this.#oConnected = new AbortController();
        const { signal: oSignal } = this.#oConnected;
        window.addEventListener("shop-news", () => { this.calls += 1; }, { signal: oSignal });
    }
    disconnectedCallback() {
        this.#oConnected.abort();
    }
}
customElements.define("shop-online", ShopOnline);

function showCleanUp() {
    const oElement = document.createElement("shop-online");
    document.body.append(oElement);
    document.body.append(oElement);
    document.body.append(oElement);
    window.dispatchEvent(new Event("shop-news"));
    oElement.remove();
    window.dispatchEvent(new Event("shop-news"));
    return oElement.calls;
}
showCleanUp();  // => 1

// Attribute and Property: Text in the HTML, Any Value in JavaScript
// NOTE: Here the attribute is the only store, so both always agree. Lists and objects are properties only.
class ShopPrice extends HTMLElement {
    static observedAttributes = ["amount"];

    get amount() {
        return Number(this.getAttribute("amount") ?? 0);
    }
    set amount(fAmount) {
        this.setAttribute("amount", String(fAmount));
    }
    connectedCallback() {
        this.takeEarlyValue("amount");
        this.show();
    }
    attributeChangedCallback() {
        if (this.isConnected) this.show();
    }
    show() {
        this.textContent = `${this.amount.toFixed(2)} EUR`;
    }
    // NOTE: A value that was set before the definition is an own property and hides the setter. Take it out and set it
    // again.
    takeEarlyValue(sName) {
        if (!Object.hasOwn(this, sName)) return;
        const xValue = this[sName];
        delete this[sName];
        this[sName] = xValue;
    }
}

// Definition: What Happens to an Element That Is There Before
async function showUpgrade() {
    const oPrice = document.createElement("shop-price");
    document.body.append(oPrice);
    oPrice.amount = 2.5;
    const aLog = [oPrice.constructor.name, oPrice.matches(":not(:defined)"), oPrice.textContent];
    customElements.define("shop-price", ShopPrice);
    await customElements.whenDefined("shop-price");
    aLog.push(oPrice.constructor.name, oPrice.textContent, oPrice.getAttribute("amount"));
    oPrice.amount = 4;
    aLog.push(oPrice.textContent);
    return aLog;
}
showUpgrade();  // => ["HTMLElement", true, "", "ShopPrice", "2.50 EUR", "2.5", "4.00 EUR"]

// Not Defined Yet: Keep the Place, So That Nothing Jumps
/*
shop-price:not(:defined) { display: inline-block; min-width: 5em; visibility: hidden; }
*/

// SHADOW DOM

// Shadow DOM: An Own Tree with Own Styles
// SAFETY: innerHTML only for this fixed text. Data goes in with textContent: ./XSS.md in 07-Security.
const oCardTemplate = document.createElement("template");
oCardTemplate.innerHTML = `
    <style>
        :host { display: block; }
        :host([hidden]) { display: none; }
        h3 { color: var(--card-color, rgb(0, 0, 0)); }
    </style>
    <h3 part="title"></h3>
    <slot>empty</slot>
    <footer><slot name="footer"></slot></footer>
    <button type="button">Add</button>`;

class ShopCard extends HTMLElement {
    static observedAttributes = ["heading"];
    #oRoot = this.attachShadow({ mode: "open" });

    constructor() {
        super();
        this.#oRoot.append(oCardTemplate.content.cloneNode(true));
        this.#oRoot.querySelector("slot").addEventListener("slotchange", (oEvent) => {
            const iCount = oEvent.target.assignedElements().length;
            this.dispatchEvent(new CustomEvent("shop-count", { detail: iCount }));
        });
        this.#oRoot.querySelector("button").addEventListener("click", () => {
            this.dispatchEvent(new CustomEvent("shop-add", { bubbles: true, detail: this.getAttribute("heading") }));
        });
    }
    attributeChangedCallback(sName, sOld, sNew) {
        this.#oRoot.querySelector("h3").textContent = sNew ?? "";
    }
}
customElements.define("shop-card", ShopCard);

const oList = document.createElement("div");
oList.innerHTML = '<shop-card heading="Tea"><p>Green</p><small slot="footer">2.50 EUR</small></shop-card>';
document.body.append(oList);
const oCard = oList.querySelector("shop-card");
const oTitle = oCard.shadowRoot.querySelector("h3");
const oInnerButton = oCard.shadowRoot.querySelector("button");

document.querySelector("h3");                                   // => null
oCard.querySelector("p").assignedSlot.name;                     // => ""
oCard.querySelector("small").assignedSlot.name;                 // => footer
oCard.setAttribute("heading", "<img src=x onerror=alert(1)>");
oTitle.children.length;                                         // => 0

// Slot: The Elements Stay in the Page, Only Their Place Is Inside
// NOTE: slotchange comes a little later, once for all changes together.
async function showSlotChange() {
    const oNext = new Promise((resolve) => {
        oCard.addEventListener("shop-count", (oEvent) => resolve(oEvent.detail), { once: true });
    });
    oCard.append(document.createElement("p"), document.createElement("p"));
    return oNext;
}
showSlotChange();  // => 3

// Styles from Outside: Inherited Values, Custom Properties and ::part()
// NOTE: Selectors of the page do not reach in. What you offer as a property or a part is a promise to all users.
const oStyle = document.createElement("style");
oStyle.textContent = `
    h3, button { color: rgb(255, 0, 0); letter-spacing: 9px; }
    shop-card { --card-color: rgb(0, 0, 255); font-style: italic; }
    shop-card::part(title) { text-decoration-line: underline; }`;
document.head.append(oStyle);
const oTitleStyle = getComputedStyle(oTitle);

[oTitleStyle.color, oTitleStyle.letterSpacing];              // => ["rgb(0, 0, 255)", "normal"]
[oTitleStyle.fontStyle, oTitleStyle.textDecorationLine];     // => ["italic", "underline"]

// Open or Closed: No Border for Security
// NOTE: "closed" only means that shadowRoot is null. Every script of the page runs with the same rights, and it can
// wrap attachShadow() before your component starts.
function openClosedRoot() {
    const { attachShadow } = Element.prototype;
    let oCaught;
    Element.prototype.attachShadow = function (oOptions) {
        oCaught = attachShadow.call(this, oOptions);
        return oCaught;
    };
    const oHost = document.createElement("div");
    oHost.attachShadow({ mode: "closed" }).append("secret");
    Element.prototype.attachShadow = attachShadow;
    return [oHost.shadowRoot, oCaught.textContent];
}
openClosedRoot();  // => [null, "secret"]

// Events: Outside, the Component Is the Target
// NOTE: An own event that starts at the component itself needs no "composed". From an element inside it would:
// ./EventModel.md.
function showEvents() {
    const aLog = [];
    const note = (oEvent) => aLog.push(`${oEvent.type} from ${oEvent.target.localName}, ${oEvent.detail}`);
    oList.addEventListener("click", note);
    oList.addEventListener("shop-add", note);
    oList.addEventListener("shop-inside", note);
    oCard.setAttribute("heading", "Milk");
    oInnerButton.click();
    oInnerButton.dispatchEvent(new CustomEvent("shop-inside", { bubbles: true }));
    return aLog;
}
showEvents();  // => ["shop-add from shop-card, Milk", "click from shop-card, 0"]

// Focus: delegatesFocus Gives It to the First Field Inside
function tryFocus(bDelegate) {
    const oHost = document.createElement("div");
    const oRoot = oHost.attachShadow({ mode: "open", delegatesFocus: bDelegate });
    oRoot.append(document.createElement("input"));
    document.body.append(oHost);
    oHost.focus();
    const aFocus = [document.activeElement === oHost, oRoot.activeElement?.localName];
    oRoot.activeElement?.blur();
    oHost.remove();
    return aFocus;
}
tryFocus(true);   // => [true, "input"]
tryFocus(false);  // => [false, undefined]

// Declarative Shadow DOM: From the Server, Visible Before Any Script
// NOTE: The parser of a page does this, innerHTML does not. The class then finds the root and should keep it, because
// attachShadow() would empty it: this.shadowRoot ?? this.attachShadow(...).
async function showDeclarative() {
    const sHTML = '<div><template shadowrootmode="open"><b>Tea</b></template></div>';
    const oDocument = await loadFrame(sHTML);
    const oElement = document.createElement("section");
    oElement.innerHTML = sHTML;
    return [oDocument.querySelector("div").shadowRoot?.textContent, oElement.querySelector("div").shadowRoot];
}
showDeclarative();  // => ["Tea", null]

// FORM FIELD

// Switch: A Field with Value, Check, Reset, Role and Keyboard
// NOTE: The browser gives a finished checkbox all of this for nothing. Build one only if you need another behaviour.
class ShopSwitch extends HTMLElement {
    static formAssociated = true;
    static observedAttributes = ["required"];
    #oInternals = this.attachInternals();
    #bOn = false;
    #bDisabled = false;

    constructor() {
        super();
        this.#oInternals.role = "switch";  // a default: an attribute "role" in the page wins
        this.addEventListener("click", () => {
            if (this.#bDisabled) return;
            this.on = !this.on;
            this.dispatchEvent(new Event("change", { bubbles: true }));
        });
        this.addEventListener("keydown", (oEvent) => {
            if (oEvent.key !== " " && oEvent.key !== "Enter") return;
            oEvent.preventDefault();  // otherwise the space key scrolls
            this.click();
        });
        this.#update();
    }
    connectedCallback() {
        if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    }
    attributeChangedCallback() {
        this.#update();
    }
    formResetCallback() {
        this.on = false;
    }
    formStateRestoreCallback(sState) {  // the page was left and opened again: takes the second value of setFormValue()
        this.on = sState === "on";
    }
    formDisabledCallback(bDisabled) {  // also when a fieldset around it is disabled
        this.#bDisabled = bDisabled;
        this.#oInternals.ariaDisabled = String(bDisabled);
    }
    get form() {
        return this.#oInternals.form;
    }
    get on() {
        return this.#bOn;
    }
    set on(bOn) {
        this.#bOn = Boolean(bOn);
        this.#update();
    }
    #update() {
        const bMissing = this.hasAttribute("required") && !this.#bOn;
        this.#oInternals.setFormValue(this.#bOn ? "on" : null, this.#bOn ? "on" : "off");  // null: not in the data
        this.#oInternals.setValidity(bMissing ? { valueMissing: true } : {}, bMissing ? "Please switch it on." : "");
        this.#oInternals.ariaChecked = String(this.#bOn);
        if (this.#bOn) this.#oInternals.states.add("on");  // for CSS: shop-switch:state(on)
        else this.#oInternals.states.delete("on");
    }
}
customElements.define("shop-switch", ShopSwitch);

const oForm = document.createElement("form");
oForm.innerHTML = `
    <fieldset>
        <label for="terms">Terms</label> <shop-switch id="terms" name="Terms" required></shop-switch>
    </fieldset>`;
document.body.append(oForm);
const oSwitch = oForm.querySelector("shop-switch");
const getData = () => [...new FormData(oForm)];

[oForm.checkValidity(), getData()];                      // => [false, []]
oForm.querySelector("label").click();
[oForm.checkValidity(), getData()];                      // => [true, [["Terms", "on"]]]
[oSwitch.matches(":state(on)"), oSwitch.form === oForm]; // => [true, true]

function showDisabledAndReset() {
    const oFieldset = oForm.querySelector("fieldset");
    oFieldset.disabled = true;
    oSwitch.click();
    const aLog = [oSwitch.on, getData()];
    oFieldset.disabled = false;
    oForm.reset();
    return [...aLog, oSwitch.on, oForm.checkValidity()];
}
showDisabledAndReset();  // => [true, [], false, false]

// Return: The Browser Brings the State Back, If the Field Can Take It
// NOTE: Without formStateRestoreCallback() the switch would be off again, next to a name that is still there. The page
// in the frame is loaded again each time: the back/forward cache is only for complete tabs. After a reload Chrome and
// Edge give nothing back, not even to a normal field.
const createPage = (sHTML) => URL.createObjectURL(new Blob([sHTML], { type: "text/html" }));
const sFormURL = createPage(`
    <!doctype html>
    <script>${ShopSwitch}; customElements.define("shop-switch", ShopSwitch);</script>
    <form><input name="Name"><shop-switch name="Terms"></shop-switch></form>`);
const sNextURL = createPage("next page");

async function leaveAndReturn(leave) {
    const oFrame = document.createElement("iframe");
    // NOTE: One task later, because an address that is set during "load" replaces the entry in the history.
    const load = (start) => new Promise((resolve) => {
        oFrame.addEventListener("load", () => setTimeout(resolve), { once: true });
        start();
    });
    const getFields = () => [...oFrame.contentDocument.querySelector("form").children];
    await load(() => {
        oFrame.src = sFormURL;
        document.body.append(oFrame);
    });
    const [oName, oTerms] = getFields();
    oName.value = "Anna";
    oTerms.on = true;
    await leave(oFrame.contentWindow, load);
    const [oNameAfter, oTermsAfter] = getFields();
    oFrame.remove();
    return [oNameAfter.value, oTermsAfter.on];
}
async function goAndComeBack(oWindow, load) {
    await load(() => { oWindow.location.href = sNextURL; });
    await load(() => history.back());
}
const reload = (oWindow, load) => load(() => oWindow.location.reload());

// One after the other: all frames share the history of the tab
const oComeBack = leaveAndReturn(goAndComeBack);
oComeBack;                                     // => ["Anna", true]
oComeBack.then(() => leaveAndReturn(reload));  // => Chrome and Edge 159: ["", false]; Firefox 162: ["Anna", true]

// Trap: A Label Around an Own Field
// NOTE: Firefox clicks the field a second time, so the switch goes on and off again. Put the label next to it, as
// above.
function countClicks() {
    const oLabel = document.createElement("label");
    oLabel.innerHTML = "<shop-switch></shop-switch>";
    document.body.append(oLabel);
    let iClicks = 0;
    oLabel.firstChild.addEventListener("click", () => { iClicks += 1; });
    oLabel.firstChild.click();
    oLabel.remove();
    return iClicks;
}
countClicks();  // => Chrome and Edge 159: 1; Firefox 162: 2
