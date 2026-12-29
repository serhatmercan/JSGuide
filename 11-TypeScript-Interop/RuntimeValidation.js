// Data from outside is checked once, where it comes in. Behind that line the program can trust it.
// Types do not help here: they are gone at run time, and JSON.parse() returns whatever was in the text.

// Rules: Each One Gets a Value and Its Path, and Returns a List of Messages
// NOTE: A message names the kind of the wrong value, not the value itself. It may be a password, or very long.
const isObject = (xValue) => xValue !== null && typeof xValue === "object" && !Array.isArray(xValue);
const getKind = (xValue) => {
    if (xValue === null || Number.isNaN(xValue)) return String(xValue);
    if (Array.isArray(xValue)) return "array";
    return xValue === "" ? "empty text" : typeof xValue;
};
const text = (iMax) => (xValue, sPath) => {
    if (typeof xValue !== "string" || xValue.trim() === "") return [`${sPath}: text expected, got ${getKind(xValue)}`];
    return xValue.length > iMax ? [`${sPath}: at most ${iMax} characters`] : [];
};
const integer = (iMin, iMax) => (xValue, sPath) => {
    if (!Number.isSafeInteger(xValue)) return [`${sPath}: integer expected, got ${getKind(xValue)}`];
    return xValue < iMin || xValue > iMax ? [`${sPath}: must be from ${iMin} to ${iMax}`] : [];
};
const oneOf = (...aValues) => (xValue, sPath) =>
    aValues.includes(xValue) ? [] : [`${sPath}: one of ${aValues.join(", ")} expected`];
const optional = (check) => (xValue, sPath) => (xValue === undefined ? [] : check(xValue, sPath));
const list = (check, iMax) => (xValue, sPath) => {
    if (!Array.isArray(xValue)) return [`${sPath}: array expected, got ${getKind(xValue)}`];
    if (xValue.length > iMax) return [`${sPath}: at most ${iMax} entries`];
    return xValue.flatMap((xItem, i) => check(xItem, `${sPath}[${i}]`));
};
const object = (oRules) => (xValue, sPath) => {
    if (!isObject(xValue)) return [`${sPath}: object expected, got ${getKind(xValue)}`];
    const aUnknown = Object.keys(xValue).filter((sKey) => !Object.hasOwn(oRules, sKey));
    const getOwn = (sKey) => (Object.hasOwn(xValue, sKey) ? xValue[sKey] : undefined);
    return [
        ...aUnknown.map((sKey) => `${sPath}: unknown field ${JSON.stringify(sKey.slice(0, 30))}`),
        ...Object.entries(oRules).flatMap(([sKey, check]) => check(getOwn(sKey), `${sPath}.${sKey}`))
    ];
};
class ValidationError extends Error {
    name = "ValidationError";
    constructor(aMessages) {
        super(aMessages.slice(0, 5).join("; "));
        this.Messages = aMessages;
    }
}
function validate(check, xValue, sName) {
    const aMessages = check(xValue, sName);
    if (aMessages.length > 0) throw new ValidationError(aMessages);
    return xValue;
}
const getMessage = (run) => {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.message;
    }
};

// JSON: Valid JSON Is Not Yet a Valid Order
// NOTE: Limit the size before parsing. For a request, the server does it while reading: see HttpServer.js in 06-Node.
const checkOrder = object({
    ID: integer(1, 999_999),
    Status: oneOf("open", "paid"),
    Note: optional(text(200)),
    Items: list(object({ Name: text(50), Count: integer(1, 100) }), 50)
});
function readOrder(sJSON) {
    if (sJSON.length > 100_000) throw new ValidationError(["order: text is too long"]);
    let xValue;
    try {
        xValue = JSON.parse(sJSON);
    } catch {
        throw new ValidationError(["order: not JSON"]);
    }
    return validate(checkOrder, xValue, "order");
}
readOrder(`{ "ID": 7, "Status": "open", "Items": [{ "Name": "pen", "Count": 2 }] }`).Items[0].Name;
// => pen
getMessage(() => readOrder(`{ "ID": `));  // => order: not JSON
getMessage(() => readOrder("null"));      // => order: object expected, got null

// Useful Message: The Path to the Field, and All Errors at Once
getMessage(() => readOrder(`{ "ID": "7", "Status": "open", "Items": [{ "Name": "", "Count": 0 }] }`))
    .replaceAll("; ", "\n");
// => Messages
/*
order.ID: integer expected, got string
order.Items[0].Name: text expected, got empty text
order.Items[0].Count: must be from 1 to 100
*/

// Unknown Field: Refuse It, or a Typing Error and a Forbidden Field Pass Unseen
getMessage(() => readOrder(`{ "ID": 7, "Status": "open", "Items": [], "Admin": true }`));
// => order: unknown field "Admin"

// Unknown Field "__proto__": JSON.parse() Makes It a Normal Own Key, So the Same Check Refuses It
// NOTE: Object.hasOwn() matters in both directions. `sKey in oRules` would accept "constructor" and "toString".
getMessage(() => readOrder(`{ "ID": 7, "Status": "open", "Items": [], "__proto__": { "Admin": true } }`));
// => order: unknown field "__proto__"
"constructor" in {};               // => true
Object.hasOwn({}, "constructor");  // => false

// Trap: typeof Lets NaN and Infinity Through
const isNumberWrong = (xValue) => typeof xValue === "number";
const aOdd = [NaN, Infinity, 1.5, 2 ** 53];
aOdd.map(isNumberWrong);                             // => [true, true, true, true]
aOdd.map((xValue) => Number.isSafeInteger(xValue));  // => [false, false, false, false]
integer(1, 9)(NaN, "count");                         // => ["count: integer expected, got NaN"]

// Form: Every Field Is Text, Also a Number, and an Empty Field Is ""
// NOTE: readForm() takes the known fields by name, so it ignores an extra field, and get() takes the first of two with
//       the same name. This is safe here: only the checked result is used, never the form itself.
// NOTE: Number("") is 0, so an empty field would become a valid amount.
["", " ", "12abc", "0x10", "1e3"].map(Number);  // => [0, 0, NaN, 16, 1000]
const toInteger = (xValue) => (typeof xValue === "string" && /^-?\d{1,15}$/.test(xValue) ? Number(xValue) : xValue);
const checkForm = object({ Count: integer(1, 100), Name: text(50) });
function readForm(oForm) {
    return validate(checkForm, { Count: toInteger(oForm.get("Count")), Name: oForm.get("Name") }, "form");
}
const createForm = (oFields) => {
    const oForm = new FormData();
    for (const [sName, sValue] of Object.entries(oFields)) oForm.append(sName, sValue);
    return oForm;
};
readForm(createForm({ Count: "3", Name: "pen" }));  // => { Count: 3, Name: "pen" }
getMessage(() => readForm(createForm({ Count: "", Name: "pen" })));
// => form.Count: integer expected, got empty text
getMessage(() => readForm(createForm({ Name: "pen" })));  // => form.Count: integer expected, got null
readForm(createForm({ Count: "3", Name: "pen", Admin: "true" }));  // => { Count: 3, Name: "pen" }

// Form: Refuse Extra and Double Fields
const hasExactly = (oForm, aNames) => JSON.stringify([...oForm.keys()].sort()) === JSON.stringify([...aNames].sort());
const oTwice = createForm({ Count: "3", Name: "pen" });
oTwice.append("Count", "100");
readForm(oTwice);                         // => { Count: 3, Name: "pen" }
hasExactly(oTwice, ["Count", "Name"]);    // => false
hasExactly(createForm({ Count: "3", Name: "pen", Admin: "true" }), ["Count", "Name"]);  // => false
hasExactly(createForm({ Name: "pen", Count: "3" }), ["Count", "Name"]);                 // => true

// Environment: Read Each Variable by Its Name, Once, at the Start
// NOTE: Every value is text, so "false" is true in a condition. Never print or copy the whole process.env: it holds
//       secrets.
process.env.GUIDE_DEBUG = false;
process.env.GUIDE_PORT = "80a";
typeof process.env.GUIDE_DEBUG;          // => string
process.env.GUIDE_DEBUG ? "on" : "off";  // => on
function readSettings() {
    const { GUIDE_PORT: sPort, GUIDE_DEBUG: sDebug } = process.env;
    const checkSettings = object({ GUIDE_PORT: integer(1, 65_535), GUIDE_DEBUG: oneOf("true", "false") });
    validate(checkSettings, { GUIDE_PORT: toInteger(sPort), GUIDE_DEBUG: sDebug }, "environment");
    return Object.freeze({ Port: Number(sPort), IsDebug: sDebug === "true" });
}
getMessage(readSettings);  // => environment.GUIDE_PORT: integer expected, got string
process.env.GUIDE_PORT = "8080";
readSettings();  // => { Port: 8080, IsDebug: false }

// Border: One Function Reads and Checks, All Others Get Checked Data
// NOTE: A second check deep inside hides which function is responsible. Rules between fields ("a paid order has items")
//       belong into the program, not into the form of the data.
const countItems = ({ Items: aItems }) => aItems.reduce((iSum, { Count: iCount }) => iSum + iCount, 0);
const answer = (sBody) => {
    try {
        return { Status: 200, Body: countItems(readOrder(sBody)) };
    } catch (oError) {
        if (!(oError instanceof ValidationError)) throw oError;
        return { Status: 400, Body: oError.Messages };
    }
};
answer(`{ "ID": 7, "Status": "open", "Items": [{ "Name": "pen", "Count": 2 }] }`);
// => { Status: 200, Body: 2 }
answer("[]");  // => { Status: 400, Body: ["order: object expected, got array"] }
