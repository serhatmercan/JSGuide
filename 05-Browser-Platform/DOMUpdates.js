// NOTE: The first steps are in ./DOM.js. How to change many elements fast: ./LayoutThrashing.js and ./LongLists.js in
// 08-Performance-and-Memory.

// Helper: Elements for One Example, in the Page
function createBox(sHTML) {
    const oBox = document.createElement("div");
    oBox.innerHTML = sHTML;  // fixed text of this file, never data
    document.body.append(oBox);
    return oBox;
}

// LISTS

// Trap: A Live List Changes While You Walk Through It
// NOTE: getElementsByClassName(), getElementsByTagName(), children and childNodes are live. The class is gone, so the
// element leaves the list, the next one moves up, and the loop skips it. A loop that adds elements may never end.
const sOpenItems = "<p class='open'>1</p><p class='open'>2</p><p class='open'>3</p><p class='open'>4</p>";

function closeItems(getItems) {
    const oBox = createBox(sOpenItems);
    for (const oItem of getItems(oBox)) oItem.classList.remove("open");
    return oBox.querySelectorAll(".open").length;
}
closeItems((oBox) => oBox.getElementsByClassName("open"));       // => 2 (every second one is left)
closeItems((oBox) => oBox.querySelectorAll(".open"));            // => 0 (static: the result of that moment)
closeItems((oBox) => [...oBox.getElementsByClassName("open")]);  // => 0 (a copy)

// Trap: A Static List Does Not Know New Elements
const oPeople = createBox("<p>Anna</p>");
const oStatic = oPeople.querySelectorAll("p");
const oLive = oPeople.getElementsByTagName("p");
oPeople.append(document.createElement("p"));
[oStatic.length, oLive.length];  // => [1, 2]

// ATTRIBUTE AND PROPERTY

// Value: The Attribute Is the Start Value, the Property Is the Value of Now
const oName = createBox(`<input value="Anna">`).firstElementChild;
oName.value = "John";  // as if the user typed
[oName.getAttribute("value"), oName.value];  // => ["Anna", "John"]

// Trap: After That the Attribute No Longer Changes What the User Sees
oName.setAttribute("value", "Tom");
oName.value;  // => John

// Checked: The Same Pair
const oTerms = createBox(`<input type="checkbox" checked>`).firstElementChild;
oTerms.checked = false;
[oTerms.hasAttribute("checked"), oTerms.checked];  // => [true, false]

// Link: The Attribute Is the Text, the Property the Complete Address
const oLink = createBox(`<a href="https://shop.example/tea/../milk">Milk</a>`).firstElementChild;
oLink.getAttribute("href");  // => https://shop.example/tea/../milk
oLink.href;                  // => https://shop.example/milk

// Trap: Every Value Switches a Boolean Attribute On
const oSave = createBox(`<button>Save</button>`).firstElementChild;
oSave.setAttribute("disabled", "false");
oSave.disabled;  // => true
oSave.toggleAttribute("disabled", false);
oSave.disabled;  // => false

// Class: className Replaces All, classList Changes One
const oCard = createBox(`<p class="card large">Tea</p>`).firstElementChild;
oCard.classList.replace("large", "small");
oCard.classList.toggle("selected", true);  // the second value decides: add or remove
oCard.className;  // => card small selected
oCard.className = "card";
oCard.classList.contains("small");  // => false

// Data Attribute: Always Text, and "-" Becomes an Upper-Case Letter
const oRow = createBox(`<p data-order-id="7">Tea</p>`).firstElementChild;
oRow.dataset.isPaid = false;
oRow.outerHTML;                          // => <p data-order-id="7" data-is-paid="false">Tea</p>
[oRow.dataset.orderId === 7, Boolean(oRow.dataset.isPaid)];  // => [false, true] ("7" and "false" are texts)
delete oRow.dataset.isPaid;
"isPaid" in oRow.dataset;                // => false

// CREATE

// Template: Markup That Does Nothing until You Copy It
// NOTE: Its content belongs to another document: scripts do not run, pictures are not loaded, and querySelector() of
// the page does not find it. importNode() makes own elements work at once, cloneNode() only when they are inserted.
const oTemplate = createBox(`<template><li><b></b> <span></span></li></template>`).firstElementChild;

function createProduct({ Name: sName, Price: iPrice }) {
    const oFragment = document.importNode(oTemplate.content, true);
    oFragment.querySelector("b").textContent = sName;  // data as text: ./XSS.md in 07-Security
    oFragment.querySelector("span").textContent = iPrice;
    return oFragment;
}
const oProducts = createBox("<ul></ul>").firstElementChild;
oProducts.append(createProduct({ Name: "Tea", Price: 20 }), createProduct({ Name: "<i>Milk</i>", Price: 5 }));
oProducts.firstElementChild.outerHTML;             // => <li><b>Tea</b> <span>20</span></li>
oProducts.querySelectorAll("i").length;            // => 0
[oTemplate.childNodes.length, oTemplate.content.childNodes.length];  // => [0, 1]

// Trap: A Fragment Is Empty after You Have Inserted It
// NOTE: Its nodes move into the page. So remember the element, not the fragment.
function insertFragment() {
    const oFragment = createProduct({ Name: "Coffee", Price: 30 });
    const oItem = oFragment.firstElementChild;
    oProducts.append(oFragment);
    return [oFragment.childNodes.length, oItem.isConnected];
}
insertFragment();  // => [0, true]

// INSERT AND REPLACE

// append, prepend, before, after: Several Nodes, and a Text Stays a Text
const oOrder = createBox("<p>2</p>");
oOrder.append("4");
oOrder.firstElementChild.before("1", document.createElement("hr"));
oOrder.firstElementChild.nextSibling.after("<b>3</b>");
oOrder.innerHTML;  // => 1<hr><p>2</p>&lt;b&gt;3&lt;/b&gt;4

// replaceChildren: Empty the Element or Give It New Content
oOrder.replaceChildren();
oOrder.childNodes.length;  // => 0
oOrder.replaceChildren(document.createElement("b"), "new");
oOrder.innerHTML;          // => <b></b>new

// replaceWith: Another Element in the Same Place
oOrder.firstElementChild.replaceWith("very ");
oOrder.textContent;  // => very new

// insertAdjacentHTML: Only for Fixed Text, Never for Data (./XSS.md in 07-Security)
// NOTE: innerHTML += builds all children again: listeners, input and focus are lost. This one leaves them alone.
const oNote = createBox("<p>first</p>");
const oFirst = oNote.firstElementChild;
oNote.insertAdjacentHTML("beforeend", "<p>second</p>");
oNote.firstElementChild === oFirst;  // => true
oNote.innerHTML += "<p>third</p>";
oNote.firstElementChild === oFirst;  // => false

// READ

// closest Looks Upwards and Begins w/ the Element Itself, matches Tests Only the Element
const oTable = createBox(`<table><tbody><tr class="row"><td><b>Tea</b></td></tr></tbody></table>`);
const oBold = oTable.querySelector("b");
oBold.closest("tr").className;        // => row
oBold.closest("b") === oBold;         // => true
oBold.closest("form");                // => null
oBold.matches(".row b");              // => true (the selector may name elements above)

// textContent Gives Everything, innerText What the User Sees
// NOTE: innerText needs the layout, so do not call it in a loop: ./LayoutThrashing.md in 08-Performance-and-Memory.
const oText = createBox(`<p>Tea<br>Milk<span hidden>secret</span></p>`).firstElementChild;
oText.textContent;                    // => TeaMilksecret
oText.innerText.split("\n");          // => ["Tea", "Milk"]

// COPY

// cloneNode: Copies Attributes, but Not Listeners
// NOTE: The ID exists twice then. getElementById() and labels take the first one, so change or remove it.
function copyButton() {
    const oBox = createBox(`<button id="copy-me">Buy</button>`);
    const oButton = oBox.firstElementChild;
    let iClicks = 0;
    oButton.addEventListener("click", () => { iClicks += 1; });
    const oCopy = oButton.cloneNode(true);  // true: with all children
    oBox.append(oCopy);
    oCopy.click();
    return [iClicks, oBox.querySelectorAll("#copy-me").length, document.getElementById("copy-me") === oCopy];
}
copyButton();  // => [0, 2, false]

// MOVE

// Move: An Element Has One Place, So append Takes It Away from the Old One
// Trap: A Move Is a Removal and an Insertion, and Some State Is Lost
// NOTE: Listeners and typed text stay. moveBefore() keeps the rest as well, but it has limited availability: Chrome and
// Edge 133, Firefox 144, not in Safari (read 2026-12-29). It moves only elements that are in the page already.
const oMoveStyle = document.createElement("style");
oMoveStyle.textContent = "@keyframes fade { to { opacity: 0.5; } } .fade { animation: fade 100s; }";
document.head.append(oMoveStyle);

async function moveAndCompare() {
    const oBox = createBox(`
        <div><input><p class="fade" style="height: 50px; overflow: auto"><span style="display: block; height: 900px">
            </span></p><iframe srcdoc="<p>frame</p>"></iframe></div>
        <div></div>`);
    const [oFrom, oTo] = oBox.children;
    const [oInput, oScroll, oFrame] = oFrom.children;
    const waitForFrame = () => new Promise((resolve) => oFrame.addEventListener("load", resolve, { once: true }));
    await waitForFrame();

    oInput.value = "typed";
    oInput.focus();
    oScroll.scrollTop = 100;
    oScroll.getAnimations()[0].currentTime = 50_000;
    oFrame.contentWindow.sState = "loaded";

    const oLoaded = waitForFrame();
    oTo.append(...oFrom.children);
    const oState = {
        Text: oInput.value,
        Focus: document.activeElement === oInput,
        Scroll: oScroll.scrollTop,
        Animation: oScroll.getAnimations()[0].currentTime >= 50_000
    };
    await oLoaded;  // the frame loads its page again
    return { ...oState, Frame: oFrame.contentWindow.sState };
}
moveAndCompare();  // => { Text: "typed", Focus: false, Scroll: 0, Animation: false, Frame: undefined }

// UPDATE A LIST

// Update by Key: Rows That Exist Stay, So Focus and Input Stay
// NOTE: The key is the ID of the record, not its position. With the position, the input of a row that moves would stay
// at the old place and belong to another record.
function createItem({ ID: iID }) {
    const oItem = document.createElement("li");
    oItem.dataset.id = iID;
    oItem.append(document.createElement("span"), document.createElement("input"));
    return oItem;
}
function updateItem(oItem, { Name: sName }) {
    const oLabel = oItem.firstElementChild;
    if (oLabel.textContent !== sName) oLabel.textContent = sName;  // write only what is different
}
function updateList(oList, aRecords) {
    const oItems = new Map([...oList.children].map((oItem) => [oItem.dataset.id, oItem]));
    const oIDs = new Set(aRecords.map((oRecord) => String(oRecord.ID)));
    const oFocused = document.activeElement;

    for (const [sID, oItem] of oItems) {
        if (!oIDs.has(sID)) oItem.remove();
    }
    let oNext = oList.firstElementChild;
    for (const oRecord of aRecords) {
        const oItem = oItems.get(String(oRecord.ID)) ?? createItem(oRecord);
        updateItem(oItem, oRecord);
        if (oItem === oNext) oNext = oNext.nextElementSibling;  // already in the right place
        else oList.insertBefore(oItem, oNext);
    }
    if (oList.contains(oFocused) && document.activeElement !== oFocused) oFocused.focus();  // its row was moved
}
function rebuildList(oList, aRecords) {
    oList.replaceChildren(...aRecords.map((oRecord) => {
        const oItem = createItem(oRecord);
        updateItem(oItem, oRecord);
        return oItem;
    }));
}

function changeList(update) {
    const oList = createBox("<ul></ul>").firstElementChild;
    update(oList, [{ ID: 1, Name: "Tea" }, { ID: 2, Name: "Milk" }, { ID: 3, Name: "Coffee" }]);
    const oInput = oList.children[2].querySelector("input");
    oInput.value = "2 bags";
    oInput.focus();
    update(oList, [{ ID: 3, Name: "Coffee, ground" }, { ID: 4, Name: "Sugar" }, { ID: 1, Name: "Tea" }]);
    return [...oList.children].map((oItem) => {
        const [oLabel, oField] = oItem.children;
        return [oLabel.textContent, oField.value, oField === document.activeElement];
    });
}
changeList(updateList);
// => [["Coffee, ground", "2 bags", true], ["Sugar", "", false], ["Tea", "", false]]
changeList(rebuildList);
// => [["Coffee, ground", "", false], ["Sugar", "", false], ["Tea", "", false]]
