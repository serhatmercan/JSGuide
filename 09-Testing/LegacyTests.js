import assert from "node:assert/strict";
import { mock } from "node:test";

// Old Code: No Test, and Four Things That a Test Cannot Control
// NOTE: They are the global oShop, the network, the clock and the random number. The code has errors, too. Do not
//       repair them yet.
globalThis.oShop = { LastNumber: 0, FreeShippingFrom: 50 };

async function createInvoice(oOrder) {
    var fSum = 0;
    for (var i = 0; i < oOrder.Items.length; i++) {
        fSum += oOrder.Items[i].Price * oOrder.Items[i].Count;
    }
    if (fSum > 100) {
        fSum = fSum * 0.9;
    }
    if (fSum < globalThis.oShop.FreeShippingFrom) {
        fSum = fSum + 4.9;
    }
    var fRate = 1;
    if (oOrder.Currency !== "EUR") {
        try {
            var oResponse = await fetch("https://rates.example/" + oOrder.Currency);
            fRate = (await oResponse.json()).Rate;
        } catch (oError) {
            // nobody knows why this is empty
        }
    }
    var oDue = new Date();
    oDue.setUTCMonth(oDue.getUTCMonth() + 1);
    globalThis.oShop.LastNumber = globalThis.oShop.LastNumber + 1;
    return {
        Number: "R" + globalThis.oShop.LastNumber + "-" + Math.floor(Math.random() * 1000),
        Total: (fSum * fRate).toFixed(2) + " " + oOrder.Currency,
        Due: oDue.toISOString().slice(0, 10)
    };
}

// Step 1: A List of Inputs, w/ the Limits That You See in the Code
// NOTE: "WRONG" marks an old error that stays for now. The name says so, or somebody takes the result for a rule.
// NOTE: The two errors of the rate service give an invoice with a wrong amount. In a real project they come first: a
//       repair of their own, before step 2. Here they stay until step 6, only to show the method.
const createOrder = (fPrice, sCurrency = "EUR") => ({ Items: [{ Price: fPrice, Count: 1 }], Currency: sCurrency });
const answerRate = async () => Response.json({ Rate: 2 });
const answerNothing = async () => { throw new TypeError("down"); };
const answerError = async () => Response.json({}, { status: 500 });
const CASES = {
    "small order": { Order: createOrder(10) },
    "49.99, with shipping": { Order: createOrder(49.99) },
    "50, no shipping": { Order: createOrder(50) },
    "100, no discount": { Order: createOrder(100) },
    "100.01, discount": { Order: createOrder(100.01) },
    "foreign currency": { Order: createOrder(60, "USD") },
    "WRONG: empty order costs shipping": { Order: { Items: [], Currency: "EUR" } },
    "WRONG: rate service is down": { Order: createOrder(60, "USD"), answer: answerNothing },
    "WRONG: rate service answers 500": { Order: createOrder(60, "USD"), answer: answerError },
    "WRONG: due a month after 31 January": { Order: createOrder(60), Now: "2026-01-31T12:00:00Z" }
};

// Step 2: Control Everything from Outside, w/out a Change in the Old Code
async function describeToday(create) {
    const aLines = [];
    for (const [sName, oCase] of Object.entries(CASES)) {
        const { Order: oOrder, answer = answerRate, Now: sNow = "2026-05-04T12:00:00Z" } = oCase;
        globalThis.oShop = { LastNumber: 7, FreeShippingFrom: 50 };
        mock.timers.enable({ apis: ["Date"], now: new Date(sNow) });
        mock.method(Math, "random", () => 0.123);
        const { mock: oFetch } = mock.method(globalThis, "fetch", answer);
        try {
            const { Number: sNumber, Total: sTotal, Due: sDue } = await create(oOrder);
            const sURLs = oFetch.calls.map(({ arguments: [sURL] }) => ` ${sURL}`).join("");
            aLines.push(`${sName}: ${sNumber}, ${sTotal}, ${sDue}, counter ${globalThis.oShop.LastNumber}${sURLs}`);
        } catch (oError) {
            aLines.push(`${sName}: ${oError.message}`);
        } finally {
            mock.timers.reset();
            mock.restoreAll();
        }
    }
    return aLines;
}

// Step 3: Write Down What It Does Today
// NOTE: Nobody calculated these lines. They were copied from the first run and then read once. In a project, a snapshot
//       does this: see Assertions.js.
const aToday = await describeToday(createInvoice);
aToday.join("\n");
// => Today
/*
small order: R8-123, 14.90 EUR, 2026-06-04, counter 8
49.99, with shipping: R8-123, 54.89 EUR, 2026-06-04, counter 8
50, no shipping: R8-123, 50.00 EUR, 2026-06-04, counter 8
100, no discount: R8-123, 100.00 EUR, 2026-06-04, counter 8
100.01, discount: R8-123, 90.01 EUR, 2026-06-04, counter 8
foreign currency: R8-123, 120.00 USD, 2026-06-04, counter 8 https://rates.example/USD
WRONG: empty order costs shipping: R8-123, 4.90 EUR, 2026-06-04, counter 8
WRONG: rate service is down: R8-123, 60.00 USD, 2026-06-04, counter 8 https://rates.example/USD
WRONG: rate service answers 500: R8-123, NaN USD, 2026-06-04, counter 8 https://rates.example/USD
WRONG: due a month after 31 January: R8-123, 60.00 EUR, 2026-03-03, counter 8
*/

// Step 4: Test the Tests, Before You Trust Them
// NOTE: One change on purpose at a time. A change that no line notices needs one more input.
const findChanges = (aLines) => aLines.filter((sLine, i) => sLine !== aToday[i]);
async function countNoticed(sOld, sNew) {
    const sText = createInvoice.toString();
    assert.ok(sText.includes(sOld), sOld);
    const { default: createChanged } =
        await import(`data:text/javascript,${encodeURIComponent(`export default ${sText.replace(sOld, sNew)}`)}`);
    return findChanges(await describeToday(createChanged)).length;
}
await countNoticed("> 100", ">= 100");                   // => 1
await countNoticed("< globalThis", "<= globalThis");     // => 1
await countNoticed("* 0.9", "* 0.8");                    // => 1
await countNoticed("LastNumber + 1", "LastNumber + 2");  // => 10

// Step 5: Cut, w/ a Run of the Same List after Each Move
// NOTE: First the calculations go into functions of their own. Then the clock, the random number and the network become
//       parameters. Their default values keep every old call working, and are read at each call, so the mocks of
//       step 2 still work. This file shows only the result of all moves.
function getTotal(aItems, fFreeShippingFrom) {
    const fSum = aItems.reduce((fTotal, { Price: fPrice, Count: iCount }) => fTotal + fPrice * iCount, 0);
    const fReduced = fSum > 100 ? fSum * 0.9 : fSum;
    return fReduced < fFreeShippingFrom ? fReduced + 4.9 : fReduced;
}
function getDueDate(oNow) {
    const oDue = new Date(oNow);
    oDue.setUTCMonth(oDue.getUTCMonth() + 1);
    return oDue.toISOString().slice(0, 10);
}
async function loadRate(sCurrency) {
    if (sCurrency === "EUR") return 1;
    try {
        return (await (await fetch(`https://rates.example/${sCurrency}`)).json()).Rate;
    } catch {
        return 1;  // WRONG, kept: the amount stays in EUR, but the invoice says USD
    }
}
async function createInvoiceNew({ Items: aItems, Currency: sCurrency }, oTools = {}) {
    const { getNow = () => new Date(), getRandom = Math.random, getRate = loadRate } = oTools;
    const { Shop: oShop = globalThis.oShop } = oTools;
    const fTotal = getTotal(aItems, oShop.FreeShippingFrom) * (await getRate(sCurrency));
    oShop.LastNumber += 1;
    return {
        Number: `R${oShop.LastNumber}-${Math.floor(getRandom() * 1000)}`,
        Total: `${fTotal.toFixed(2)} ${sCurrency}`,
        Due: getDueDate(getNow())
    };
}
findChanges(await describeToday(createInvoiceNew));  // => []

// Gain: The Parts Need No Mock
getTotal([{ Price: 100.01, Count: 1 }], 50);   // => 90.009
getDueDate(new Date("2026-01-31T12:00:00Z"));  // => 2026-03-03
const oInvoice = await createInvoiceNew(createOrder(60, "USD"), {
    getNow: () => new Date("2026-05-04T12:00:00Z"),
    getRandom: () => 0.5,
    getRate: async () => 1.5,
    Shop: { LastNumber: 1, FreeShippingFrom: 50 }
});
oInvoice;  // => { Number: "R2-500", Total: "90.00 USD", Due: "2026-06-04" }

// Step 6: Repair One Old Error, in a Commit of Its Own
// NOTE: Now a change is wanted. Exactly the two lines of the rate service may be different, and no other one.
async function loadRateOrFail(sCurrency) {
    if (sCurrency === "EUR") return 1;
    const oResponse = await fetch(`https://rates.example/${sCurrency}`);
    if (!oResponse.ok) throw new Error(`no rate for ${sCurrency}, HTTP ${oResponse.status}`);
    return (await oResponse.json()).Rate;
}
const createInvoiceRepaired = (oOrder) => createInvoiceNew(oOrder, { getRate: loadRateOrFail });
findChanges(await describeToday(createInvoiceRepaired));
// => ["WRONG: rate service is down: down", "WRONG: rate service answers 500: no rate for USD, HTTP 500"]

// More: ./Mocking.js for replacing a whole module, ./Assertions.js for snapshots
