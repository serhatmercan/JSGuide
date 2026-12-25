// Trap: Many Positions, Nobody Can Read the Call
function createUserWrong(sName, sMail, bAdmin, bActive, iLimit) {
    return `${sName}: admin ${bAdmin}, active ${bActive}, limit ${iLimit}`;
}
createUserWrong("John", undefined, false, true, 10);  // => John: admin false, active true, limit 10
createUserWrong("John", undefined, true, false, 10);  // => John: admin true, active false, limit 10 (mixed up)

// Options Object: Names at the Call, Any Order, New Options Later
function createUser(sName, { Role: sRole = "user", Active: bActive = true, Limit: iLimit = 10 } = {}) {
    return `${sName}: ${sRole}, active ${bActive}, limit ${iLimit}`;
}
createUser("John");                                // => John: user, active true, limit 10
createUser("John", { Limit: 5, Role: "admin" });  // => John: admin, active true, limit 5

// Trap: w/out "= {}" the Call w/out Options Fails
function getError(run) {
    try {
        return run();
    } catch (oError) {
        return `${oError.name}: ${oError.message}`;
    }
}
const getLimitWrong = ({ Limit: iLimit = 10 }) => iLimit;
getLimitWrong({});                                  // => 10
getError(() => getLimitWrong()).split(":")[0];      // => TypeError

// Trap: A Default Replaces undefined, Not null
const getLimit = ({ Limit: iLimit = 10 } = {}) => iLimit;
getLimit({ Limit: undefined });                // => 10
getLimit({ Limit: null });                     // => null
getLimit({ Limit: 0 });                        // => 0
getError(() => getLimit(null)).split(":")[0];  // => TypeError (null is not replaced by {})

// Answer: ?? Replaces Both, for Data from JSON or a Database
const getLimitSafe = (oOptions) => oOptions?.Limit ?? 10;
getLimitSafe({ Limit: null });  // => 10
getLimitSafe(null);             // => 10
getLimitSafe({ Limit: 0 });     // => 0

// Default Value: Calculated at Each Call, and It May Use Earlier Parameters
const addTag = (sTag, aTags = []) => { aTags.push(sTag); return aTags; };
addTag("a");  // => ["a"]
addTag("b");  // => ["b"] (a new array each time)
const getRange = (iStart, iEnd = iStart + 10) => [iStart, iEnd];
getRange(5);  // => [5, 15]

// Trap: A Spelling Mistake in an Option Is Silent
createUser("John", { Rolle: "admin" });  // => John: user, active true, limit 10

// Required and Unknown Options: Say What Is Wrong
function readOptions(oOptions, { Required: aRequired = [], Optional: aOptional = [] }) {
    const aMissing = aRequired.filter((sKey) => oOptions[sKey] === undefined);
    if (aMissing.length > 0) {
        throw new TypeError(`Missing option: ${aMissing.join(", ")}`);
    }
    const aUnknown = Object.keys(oOptions).filter((sKey) => ![...aRequired, ...aOptional].includes(sKey));
    if (aUnknown.length > 0) {
        throw new TypeError(`Unknown option: ${aUnknown.join(", ")}`);
    }
    return oOptions;
}
function sendMail(oOptions = {}) {
    const { To: sTo, Subject: sSubject, Copy: sCopy = "" } = readOptions(oOptions, {
        Required: ["To", "Subject"],
        Optional: ["Copy"]
    });
    return `${sTo}: ${sSubject}${sCopy && `, copy to ${sCopy}`}`;
}
sendMail({ To: "john@example.com", Subject: "Hi" });                        // => john@example.com: Hi
getError(() => sendMail({ To: "john@example.com" }));                       // => TypeError: Missing option: Subject
getError(() => sendMail());                                                 // => TypeError: Missing option: To, Subject
getError(() => sendMail({ To: "a@example.com", Subject: "Hi", Cop: "" }));  // => TypeError: Unknown option: Cop

// Trap: A Boolean Parameter Says Nothing at the Call
const formatPrice = (fPrice, bShort) => (bShort ? String(Math.round(fPrice)) : fPrice.toFixed(2));
formatPrice(12.5, true);  // => 13 (what does true mean here?)

// Answer: Two Functions, or a Named Option
const formatExact = (fPrice) => fPrice.toFixed(2);
const formatShort = (fPrice) => String(Math.round(fPrice));
formatExact(12.5);  // => 12.50
formatShort(12.5);  // => 13

// Trap: Three Kinds of Results, the Caller Must Check for All of Them
const aUsers = [{ ID: 1, Name: "John" }, { ID: 2, Name: "Anna" }];
function findUsersWrong(sName) {
    const aFound = aUsers.filter((oUser) => oUser.Name === sName);
    if (aFound.length === 0) {
        return null;
    }
    return aFound.length === 1 ? aFound[0] : aFound;
}
getError(() => findUsersWrong("Eve").length).split(":")[0];  // => TypeError
findUsersWrong("John").length;                               // => undefined

// Answer: Always the Same Kind, an Empty List Is a Good Answer
const findUsers = (sName) => aUsers.filter((oUser) => oUser.Name === sName);
findUsers("Eve").length;   // => 0
findUsers("John").length;  // => 1

// Not Found: undefined When It Is Normal, an Error When It Is Not
const findUser = (iID) => aUsers.find((oUser) => oUser.ID === iID);
function getUser(iID) {
    const oUser = findUser(iID);
    if (!oUser) {
        throw new RangeError(`No user ${iID}`);
    }
    return oUser;
}
findUser(9)?.Name ?? "guest";  // => guest
getUser(1).Name;               // => John
getError(() => getUser(9));    // => RangeError: No user 9

// Result Object: Several Expected Ways to Fail, the Caller Shows the Reason
function parseAmount(sText) {
    if (sText.trim() === "") {
        return { OK: false, Reason: "empty" };
    }
    const fValue = Number(sText);
    return Number.isFinite(fValue) ? { OK: true, Value: fValue } : { OK: false, Reason: "not a number" };
}
parseAmount("12.5");  // => { OK: true, Value: 12.5 }
parseAmount("abc");   // => { OK: false, Reason: "not a number" }
parseAmount(" ");     // => { OK: false, Reason: "empty" }

// Trap: Nobody Is Forced to Look at OK
const { Value: fWrong } = parseAmount("abc");  // => fWrong = undefined
fWrong * 2;                                    // => NaN

// Trap: The Function Changes the Object of the Caller
const applyDiscountWrong = (oItem) => { oItem.Price *= 0.9; return oItem; };
const oPen = { Name: "Pen", Price: 100 };
applyDiscountWrong(oPen);
applyDiscountWrong(oPen);
oPen.Price;  // => 81

// Pure Function: The Same Input Gives the Same Result, and Nothing Else Changes
const applyDiscount = (oItem) => ({ ...oItem, Price: oItem.Price * 0.9 });
const oBag = { Name: "Bag", Price: 100 };
applyDiscount(oBag).Price;  // => 90
applyDiscount(oBag).Price;  // => 90
oBag.Price;                 // => 100

// Side Effects at the Edge: Calculate First, Then Read and Write in One Place
// NOTE: The helpers come as parameters w/ defaults, see "Dependency Injection, Plain" in ./DesignPatterns.js.
const getReminders = (aInvoices, sToday) => aInvoices
    .filter((oInvoice) => !oInvoice.Paid && oInvoice.Due < sToday)
    .map((oInvoice) => `Reminder for ${oInvoice.ID}`);

function sendReminders({ load, send, getToday = () => new Date().toISOString().slice(0, 10) }) {
    const aTexts = getReminders(load(), getToday());
    aTexts.forEach((sText) => send(sText));
    return aTexts.length;
}
const aInvoices = [
    { ID: "A1", Due: "2026-01-10", Paid: false },
    { ID: "A2", Due: "2026-01-10", Paid: true },
    { ID: "A3", Due: "2026-03-01", Paid: false }
];
const aSent = [];
getReminders(aInvoices, "2026-02-01");  // => ["Reminder for A1"] (tested w/out a clock or a mail server)
sendReminders({
    load: () => aInvoices,
    send: (sText) => aSent.push(sText),
    getToday: () => "2026-02-01"
});     // => 1
aSent;  // => ["Reminder for A1"]

// Trap: Nested Conditions, the Main Case Is Deep Inside
function getShippingWrong(oOrder) {
    if (oOrder) {
        if (oOrder.Items.length > 0) {
            if (oOrder.Total < 50) {
                return 5;
            } else {
                return 0;
            }
        } else {
            throw new RangeError("No items");
        }
    } else {
        throw new TypeError("No order");
    }
}

// Early Return: Special Cases First, the Main Case at the End
function getShipping(oOrder) {
    if (!oOrder) {
        throw new TypeError("No order");
    }
    if (oOrder.Items.length === 0) {
        throw new RangeError("No items");
    }
    return oOrder.Total < 50 ? 5 : 0;
}
const oSmallOrder = { Items: ["Pen"], Total: 20 };
getShippingWrong(oSmallOrder);                         // => 5
getShipping(oSmallOrder);                              // => 5
getError(() => getShipping({ Items: [], Total: 0 }));  // => RangeError: No items

// length: Only the Parameters before the First Default, w/out Rest
((a, b) => a).length;         // => 2
((a, b = 1, c) => a).length;  // => 1
((a, ...b) => a).length;      // => 1
(({ A, B }) => A).length;     // => 1 (the object counts as one)
createUser.length;            // => 1
// NOTE: Libraries read length, for example curry() in ./HigherOrderFunctions.js. A new default can break them.
