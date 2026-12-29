// NOTE: Checks in the page help the user. They protect nothing: anybody can change the page or send a request without
// it. The server checks every value again: ./Injection.md in 07-Security.

// Helper: A Form for the Example, in the Page
function createForm(sFields) {
    const oForm = document.createElement("form");
    oForm.innerHTML = sFields;  // fixed text of this file, never data
    document.body.append(oForm);
    return oForm;
}

// FORM DATA

// FormData: What Is Not in It
function getNames(sFields) {
    return [...new FormData(createForm(sFields)).keys()];
}
getNames(`<input value="A">`);                                    // => [] (no name)
getNames(`<input name="Text" value="A" disabled>`);               // => [] (disabled)
getNames(`<input name="Text" value="A" readonly>`);               // => ["Text"]
getNames(`<input name="Terms" type="checkbox">`);                 // => [] (not checked: missing, not false)
getNames(`<button name="Action" value="save">Save</button>`);     // => [] (nobody has pressed it)
getNames(`<fieldset disabled><input name="Text"></fieldset>`);    // => []
getNames(`<input name="File" type="file">`);                      // => ["File"] (an empty file)

// Several Values w/ One Name: getAll, Not get
const oColorForm = createForm(`
    <input name="Colors" type="checkbox" value="red" checked>
    <input name="Colors" type="checkbox" value="green" checked>
    <input name="Name" value="Tea">`);
const oColors = new FormData(oColorForm);

oColors.get("Colors");     // => red
oColors.getAll("Colors");  // => ["red", "green"]

// Trap: Object.fromEntries Keeps Only the Last Value
Object.fromEntries(oColors);  // => { Colors: "green", Name: "Tea" }

// Convert w/ a Fixed List of Fields That May Have Several Values
const toObject = (oData, aLists) => Object.fromEntries([...new Set(oData.keys())]
    .map((sName) => [sName, aLists.includes(sName) ? oData.getAll(sName) : oData.get(sName)]));
toObject(oColors, ["Colors"]);  // => { Colors: ["red", "green"], Name: "Tea" }

// Values: Always Text or a File
const oValues = new FormData();
oValues.append("Number", 5);
oValues.append("Nothing", undefined);
oValues.append("Object", { ID: 1 });
oValues.append("File", new Blob(["Tea"]), "tea.txt");
[...oValues.values()].map((xValue) => xValue instanceof File ? xValue.name : xValue);
// => ["5", "undefined", "[object Object]", "tea.txt"]

// Send: As It Is, w/out an Own Content-Type (./FetchAdvanced.js)
// NOTE: An empty file field sends a file with size 0 and no name. Check the size before you use it.
const sendForm = (oForm, oButton) => fetch(oForm.action, { method: "POST", body: new FormData(oForm, oButton) });

// Event "formdata": Add or Change Values Each Time the Data Is Collected
function addInFormData() {
    const oForm = createForm(`<input name="Text" value="A">`);
    oForm.addEventListener("formdata", (oEvent) => oEvent.formData.append("Language", "en"));
    return [...new FormData(oForm).values()];
}
addInFormData();  // => ["A", "en"]

// SUBMIT

// Submit: Listen to the Form, Not to the Button
// NOTE: The Enter key in a field also submits. It presses the first submit button, so "Delete" must not be the first.
// oEvent.submitter is the pressed button, or null.
const oOrderForm = createForm(`
    <input name="Text" value="Tea">
    <button name="Action" value="save">Save</button>
    <button name="Action" value="delete" formnovalidate>Delete</button>
    <button type="button">Help</button>`);
const aSubmits = [];
oOrderForm.addEventListener("submit", (oEvent) => {
    oEvent.preventDefault();  // first line: an error further down must not load the page again
    const oData = new FormData(oOrderForm, oEvent.submitter);
    aSubmits.push([oEvent.submitter?.value ?? null, oData.get("Action")]);
});
const [oSave, oDelete, oHelp] = oOrderForm.querySelectorAll("button");

oSave.click();
oOrderForm.requestSubmit(oDelete);  // as if this button was pressed
oOrderForm.requestSubmit();         // no button
oHelp.click();                      // type="button" does not submit; without a type a button does
aSubmits;  // => [["save", "save"], ["delete", "delete"], [null, null]]

// Trap: submit() Skips the Checks and the "submit" Event
// NOTE: requestSubmit() does what a click does. submit() loads the page at once, so it is only shown here.
const sendWithoutChecks = (oForm) => oForm.submit();

// Trap: A Field Named "action" or "submit" Hides the Property of the Form
const oHidden = createForm(`<input name="action" value="save"><input name="submit">`);
oHidden.action === oHidden.elements.action;  // => true (the field, not the address)
typeof oHidden.submit;                       // => object
oHidden.getAttribute("action");              // => null (the way around it: attribute, elements)
oHidden.elements.namedItem("action").value;  // => save

// Double Submit: The Second Click Comes Before the Answer
// NOTE: A disabled button stops a second click, but not requestSubmit(). It also loses the focus. So remember the state
// yourself, and say what happens in an element with role="status".
// NOTE: The server needs its own protection, for example an ID per order: a request can arrive twice.
function guardSubmit(oForm, send) {
    let bRunning = false;
    oForm.addEventListener("submit", async (oEvent) => {
        oEvent.preventDefault();
        if (bRunning) return;
        bRunning = true;
        const oData = new FormData(oForm, oEvent.submitter);  // before anything is disabled
        try {
            await send(oData);
        } catch (oError) {
            console.log(`Not sent: ${oError.message}`);  // show it to the user, the values are still in the form
        } finally {
            bRunning = false;  // also after an error, so the user can try again
        }
    });
}
async function submitTwice() {
    const oForm = createForm(`<input name="Text" value="Tea"><button>Send</button>`);
    const oAnswer = Promise.withResolvers();
    let iSent = 0;
    guardSubmit(oForm, () => {
        iSent += 1;
        return oAnswer.promise;
    });
    oForm.querySelector("button").click();
    oForm.requestSubmit();
    const iFirst = iSent;
    oAnswer.resolve();
    await new Promise((resolve) => setTimeout(resolve));
    oForm.requestSubmit();
    return [iFirst, iSent];
}
submitTwice();  // => [1, 2]

// CHECKS

// checkValidity Only Answers, reportValidity Also Shows the Message and Moves the Focus
function compareChecks() {
    const oForm = createForm(`<input name="Name" required>`);
    const aFocus = ["checkValidity", "reportValidity"].map((sCheck) => {
        const bValid = oForm[sCheck]();
        return [sCheck, bValid, document.activeElement === oForm.elements.Name];
    });
    document.activeElement.blur();
    oForm.remove();
    return aFocus;
}
compareChecks();  // => [["checkValidity", false, false], ["reportValidity", false, true]]

// ValidityState: Which Rule Is Broken
function getProblem(sField) {
    const oField = createForm(sField).elements[0];
    for (const sRule in oField.validity) {
        if (oField.validity[sRule]) return sRule;
    }
}
getProblem(`<input required>`);                             // => valueMissing
getProblem(`<input type="email" value="anna">`);            // => typeMismatch
getProblem(`<input pattern="[0-9]{5}" value="12">`);        // => patternMismatch
getProblem(`<input type="number" min="1" value="0">`);      // => rangeUnderflow
getProblem(`<input type="number" max="5" value="9">`);      // => rangeOverflow
getProblem(`<input type="number" value="0.5">`);            // => valid (the step begins at the value attribute)
getProblem(`<input type="number" min="0" value="0.5">`);    // => stepMismatch (use step="any")
getProblem(`<input type="email" value="anna@shop">`);       // => valid (an address without a dot is allowed)
getProblem(`<input required value="  ">`);                  // => valid (spaces count as text)

// Trap: minlength and maxlength Look Only at What the User Types
// NOTE: A value from the server or from a script is never too short.
function checkLength() {
    const { Code: oCode } = createForm(`<input name="Code" minlength="5">`).elements;
    oCode.value = "ab";
    return [oCode.validity.tooShort, oCode.checkValidity()];
}
checkLength();  // => [false, true]

// Trap: Disabled and Readonly Fields Are Not Checked
createForm(`<input name="A" required disabled><input name="B" required readonly>`).checkValidity();  // => true

// Own Rule: setCustomValidity Stays until You Clear It w/ an Empty Text
const oDates = createForm(`
    <input name="From" type="date" value="2026-03-10">
    <input name="To" type="date" value="2026-03-01">`);
const { From: oFrom, To: oTo } = oDates.elements;

const checkDates = () => oTo.setCustomValidity(oTo.value < oFrom.value ? "The end is before the start." : "");
oDates.addEventListener("input", checkDates);  // both fields: each of them can solve the problem

checkDates();
[oDates.checkValidity(), oTo.validity.customError];  // => [false, true]
oTo.value = "2026-03-20";                            // from a script: no "input" event
oDates.checkValidity();                              // => false (the old message is still there)
checkDates();
oDates.checkValidity();                              // => true

// Event "invalid": Does Not Bubble, So Listen in the Capture Phase
function countInvalid(bCapture) {
    const oForm = createForm(`<input required><input required>`);
    let iEvents = 0;
    oForm.addEventListener("invalid", () => { iEvents += 1; }, bCapture);
    oForm.checkValidity();
    return iEvents;
}
[countInvalid(false), countInvalid(true)];  // => [0, 2]

// Own Messages: novalidate Switches Off the Bubbles, the Rules Stay
// NOTE: The message is connected with aria-describedby, so a screen reader reads it with the field. aria-invalid says
// that the field is wrong. Color alone is not enough. Set novalidate here and not in the HTML: without this script the
// browser still checks.
function showMessages(oForm) {
    oForm.noValidate = true;
    const show = (oField) => {
        const oMessage = document.getElementById(oField.getAttribute("aria-describedby"));
        oMessage.textContent = oField.validationMessage;  // in the language of the browser, or your own text
        oField.setAttribute("aria-invalid", String(!oField.validity.valid));
    };
    const getFields = () => [...oForm.elements].filter((oField) => oField.hasAttribute("aria-describedby"));

    oForm.addEventListener("submit", (oEvent) => {
        if (oEvent.submitter?.formNoValidate || oForm.checkValidity()) return;  // "Delete" needs no valid fields
        oEvent.preventDefault();
        oEvent.stopImmediatePropagation();  // the listeners that send come after this one
        getFields().forEach(show);
        oForm.querySelector(":invalid:not(fieldset)").focus();  // the first wrong field
    });
    oForm.addEventListener("input", (oEvent) => {  // while typing: only take a message back
        if (oEvent.target.getAttribute("aria-invalid") === "true") show(oEvent.target);
    });
    oForm.addEventListener("reset", () => setTimeout(() => getFields().forEach((oField) => {
        document.getElementById(oField.getAttribute("aria-describedby")).textContent = "";
        oField.removeAttribute("aria-invalid");
    })));
}
const oUserForm = createForm(`
    <label for="user-name">Name</label>
    <input id="user-name" name="Name" required aria-describedby="user-name-message">
    <p id="user-name-message"></p>
    <label for="user-mail">Mail</label>
    <input id="user-mail" name="Mail" type="email" value="anna" aria-describedby="user-mail-message">
    <p id="user-mail-message"></p>
    <button>Save</button>
    <button name="Action" value="delete" formnovalidate>Delete</button>`);
let iSent = 0;
showMessages(oUserForm);
oUserForm.addEventListener("submit", (oEvent) => {
    oEvent.preventDefault();
    iSent += 1;
});
const { Name: oName, Mail: oMail } = oUserForm.elements;
const getState = () => [oName, oMail].map((oField) => oField.getAttribute("aria-invalid"));

oUserForm.requestSubmit();
[iSent, getState(), document.activeElement === oName];      // => [0, ["true", "true"], true]
document.getElementById("user-name-message").textContent;  // => e.g. Please fill out this field.

oUserForm.elements.Action.click();
iSent;  // => 1 (formnovalidate: "Delete" was sent, although the fields are wrong)

oName.value = "Anna";
oName.dispatchEvent(new InputEvent("input", { bubbles: true }));  // as if the user typed
getState();                                                // => ["false", "true"]
document.getElementById("user-name-message").textContent;  // => ""

oMail.value = "anna@shop.example";
oUserForm.requestSubmit();
iSent;  // => 2

// CSS: :user-invalid Waits for the User, :invalid Is True from the Start
function compareSelectors() {
    const oForm = createForm(`<input name="Text" required>`);
    const getMatches = () => [":invalid", ":user-invalid"].map((sSelector) => oForm.elements.Text.matches(sSelector));
    const aBefore = getMatches();
    oForm.requestSubmit();
    return [aBefore, getMatches()];
}
compareSelectors();  // => [[true, false], [true, true]]

// DATES AND NUMBERS

// valueAsNumber and valueAsDate: No Own Conversion of Texts
const oTypes = createForm(`
    <input name="Day" type="date" value="2026-03-01">
    <input name="Count" type="number" value="12.5">
    <input name="Time" type="datetime-local" value="2026-03-01T10:00">`).elements;

oTypes.Day.value;                      // => 2026-03-01 (always this form, whatever the user sees)
oTypes.Day.valueAsDate.toISOString();  // => 2026-03-01T00:00:00.000Z
oTypes.Count.valueAsNumber + 1;        // => 13.5 (value would give "12.51")
oTypes.Time.valueAsDate;               // => null (this type has only valueAsNumber)

// Trap: valueAsDate Is Midnight in UTC, So West of It the Local Day Is the Day Before
oTypes.Day.valueAsDate.toLocaleDateString("en-US", { timeZone: "America/New_York" });  // => 2/28/2026
oTypes.Day.valueAsDate.toLocaleDateString("en-US", { timeZone: "UTC" });               // => 3/1/2026

// Trap: An Empty or Wrong Number Is NaN, and the Value Is an Empty Text
// NOTE: If the user types "abc", value is "" as well. validity.badInput shows the difference to an empty field.
oTypes.Count.value = "1,5";
[oTypes.Count.value, oTypes.Count.valueAsNumber];  // => ["", NaN]

// RESET

// Reset: Back to the Values of the HTML, w/out "input" and "change" Events
function resetForm() {
    const oForm = createForm(`<input name="Text" value="start">`);
    const { Text: oText } = oForm.elements;
    let iInputs = 0;
    oText.addEventListener("input", () => { iInputs += 1; });
    oText.value = "changed";
    oText.setCustomValidity("Wrong");
    oForm.reset();
    return [oText.value, iInputs, oText.validity.customError];
}
resetForm();  // => ["start", 0, true] (an own message stays)

// Saved Values Become the New Start: defaultValue
function resetToSaved() {
    const oForm = createForm(`<input name="Text" value="start">`);
    oForm.elements.Text.defaultValue = "saved";
    oForm.elements.Text.value = "changed";
    oForm.reset();
    return oForm.elements.Text.value;
}
resetToSaved();  // => saved
