// VERSION-DEPENDENT: Trusted Types, Baseline newly available (2026-02-24); Sanitizer API, not yet Baseline

// Untrusted Data: A Comment That Calls report() When It Is Treated as Markup
const sComment = `<b>Hi</b><img src="x" onerror="report('handler ran')">`;

// Helper: Wait Until Untrusted Data Calls report() w/ This Text
const oWaiting = new Map();
globalThis.report = (sText) => oWaiting.get(sText)?.(sText);
const waitForReport = (sText, action) => new Promise((resolve) => {
    oWaiting.set(sText, resolve);
    action();
});

// innerHTML: The Markup Becomes Elements, and the Handler Runs
waitForReport("handler ran", () => {
    document.createElement("div").innerHTML = sComment;
});
// => handler ran

// innerHTML: An Inserted Script Element Does Not Run
// NOTE: A test with <script> therefore proves nothing. Event handlers run.
function insertScript() {
    let bRan = false;
    globalThis.reportScript = () => { bRan = true; };
    const oElement = document.createElement("div");
    oElement.innerHTML = "<script>reportScript()</script>";
    document.body.append(oElement);
    oElement.remove();
    return bRan;
}
insertScript();  // => false

// textContent: The Data Stays Text
function showText(sText) {
    const oElement = document.createElement("p");
    oElement.textContent = sText;
    return { Children: oElement.children.length, Same: oElement.textContent === sText };
}
showText(sComment);  // => { Children: 0, Same: true }

// Template: Escape Every Value for the HTML Context
const oEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#x27;" };
const escapeHTML = (sText) => String(sText).replace(/[&<>"']/g, (sChar) => oEntities[sChar]);

escapeHTML("<b title=\"a\">Tom & Ann</b>");  // => &lt;b title=&quot;a&quot;&gt;Tom &amp; Ann&lt;/b&gt;

// Attribute: Escaping Works Only Inside Quotes
function getAttributes(sHTML) {
    const oTemplate = document.createElement("template");
    oTemplate.innerHTML = sHTML;
    return oTemplate.content.firstChild.getAttributeNames().join(" ");
}
const sTitle = "x onclick=report()";
getAttributes(`<p title=${escapeHTML(sTitle)}></p>`);    // => title onclick
getAttributes(`<p title="${escapeHTML(sTitle)}"></p>`);  // => title

// URL: Escaping Does Not Stop a javascript: Link
const sLink = "javascript:report('link ran')";
const oLinkRan = waitForReport("link ran", () => {
    const oElement = document.createElement("div");
    oElement.innerHTML = `<a href="${escapeHTML(sLink)}">Homepage</a>`;
    oElement.firstChild.click();
});
// => link ran

// URL: Parse It and Allow Protocols by Name
function toSafeURL(sURL) {
    if (!URL.canParse(sURL, "https://shop.example/")) {
        return "#";
    }
    const oURL = new URL(sURL, "https://shop.example/");
    return ["https:", "http:"].includes(oURL.protocol) ? oURL.href : "#";
}
toSafeURL(sLink);                     // => #
toSafeURL(" JavaScript:report()");    // => # (the parser removes the space and ignores the case)
toSafeURL("/orders?id=7");            // => https://shop.example/orders?id=7

// Inline JSON: JSON.stringify Does Not Protect a Script Element
const oData = { Name: "</script><b>out</b>" };
const readPage = (sJSON) => new DOMParser()
    .parseFromString(`<script type="application/json">${sJSON}</script>`, "text/html");

readPage(JSON.stringify(oData)).querySelectorAll("b").length;  // => 1

// Inline JSON: Escape "<", the JSON Value Stays the Same
const toInlineJSON = (xValue) => JSON.stringify(xValue).replaceAll("<", "\\u003c");

readPage(toInlineJSON(oData)).querySelectorAll("b").length;              // => 0
JSON.parse(readPage(toInlineJSON(oData)).scripts[0].textContent).Name;   // => </script><b>out</b>

// Sanitizer API: Insert Markup from a User
// NOTE: Not in every browser. Without setHTML this version shows the markup as text.
function showMarkup(sHTML, oOptions) {
    const oElement = document.createElement("div");
    if (typeof oElement.setHTML === "function") {
        oElement.setHTML(sHTML, oOptions);
    } else {
        oElement.textContent = sHTML;
    }
    return oElement.innerHTML;
}
showMarkup(sComment);  // => <b>Hi</b>

// Sanitizer API: Without a Configuration, Ids, Classes, data-* Attributes and Comments Go Too
showMarkup(`<p id="a" class="b" data-id="1" title="Note">One<!-- two --></p>`);  // => <p title="Note">One</p>

// Sanitizer API: Allow Only Some Elements
const oOnlyP = { elements: ["p"] };
const oKeepText = { elements: ["p"], replaceWithChildrenElements: ["em"] };

showMarkup("<p>One <em>two</em></p>", { sanitizer: oOnlyP });     // => <p>One </p>
showMarkup("<p>One <em>two</em></p>", { sanitizer: oKeepText });  // => <p>One two</p>

// Sanitizer API: setHTML Removes Scripts and Handlers Even If You Allow Them
const oTooMuch = { elements: ["p", "script"], attributes: ["onclick"] };

showMarkup("<p onclick='report()'>One</p><script>report()</script>", { sanitizer: oTooMuch });  // => <p>One</p>

// Trusted Types: One Policy Makes the Values for All Sinks
// NOTE: Without browser support the policy still escapes, but nothing forces the code to use it.
const oFactory = globalThis.trustedTypes ?? { createPolicy: (sName, oRules) => oRules };
const oPolicy = oFactory.createPolicy("escape-text", { createHTML: escapeHTML });

oPolicy.createHTML("<b>Hi</b>").toString();  // => &lt;b&gt;Hi&lt;/b&gt;

// Trusted Types: The CSP Enforces Them
// NOTE: Send the policy as a header in a project. The meta element only makes this file complete. The policy also stops
// the javascript: link above, so the examples wait until that link has run.
function enforceTrustedTypes() {
    const oMeta = document.createElement("meta");
    oMeta.httpEquiv = "Content-Security-Policy";
    oMeta.content = "require-trusted-types-for 'script'; trusted-types escape-text";
    document.head.append(oMeta);
}
const oEnforced = oLinkRan.then(enforceTrustedTypes);

async function tryAction(action) {
    await oEnforced;
    try {
        return action();
    } catch (oError) {
        return oError.name;
    }
}
const setInnerHTML = (xValue) => {
    const oElement = document.createElement("div");
    oElement.innerHTML = xValue;
    return oElement.textContent;
};
tryAction(() => setInnerHTML("<b>Hi</b>"));                        // => TypeError (a plain string)
tryAction(() => setInnerHTML(oPolicy.createHTML("<b>Hi</b>")));    // => <b>Hi</b> (as text)
tryAction(() => oFactory.createPolicy("other", {}));               // => TypeError (name not in the CSP)
tryAction(() => showMarkup("<b>Hi</b>"));                          // => <b>Hi</b> (setHTML needs no trusted type)
