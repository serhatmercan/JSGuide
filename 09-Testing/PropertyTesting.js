import assert from "node:assert/strict";
import { inspect } from "node:util";

// A property test checks a rule with many generated inputs. A single example checks one input and one result.
// Everything here is plain JavaScript; a library does the same with more comfort.

// Generator: Random, but the Same Values for the Same Seed
function createRandom(iSeed) {
    let iState = iSeed >>> 0;
    return () => {
        iState = (Math.imul(iState, 1664525) + 1013904223) >>> 0;
        return iState / 2 ** 32;
    };
}
const getInteger = (getRandom, iMin, iMax) => iMin + Math.floor(getRandom() * (iMax - iMin + 1));

// Generator w/ Borders: The Difficult Values Come First, Then Random Ones
const NUMBERS = [0, -0, 1, -1, 0.1, Number.MAX_SAFE_INTEGER, Number.MIN_VALUE];
const TEXTS = ["", " ", "a".repeat(10_000), "=", "&", "a=b&c", "%", "ü", "👩‍👩‍👧", "\n", "__proto__"];
const SIGNS = [..."ab =&%+ü👍"];
const createNumber = (getRandom, i) => NUMBERS[i] ?? getInteger(getRandom, -1000, 1000);
const getSign = (getRandom) => SIGNS[getInteger(getRandom, 0, SIGNS.length - 1)];
const createText = (getRandom, i) =>
    TEXTS[i] ?? Array.from({ length: getInteger(getRandom, 0, 8) }, () => getSign(getRandom)).join("");

// Runner: The First Input That Breaks the Rule, w/ the Seed to Repeat It
// NOTE: In a pipeline take a new seed for each run and print it. A fixed seed always checks the same inputs.
function findFailure(createInput, isRight, { Seed: iSeed = 1, Runs: iRuns = 500 } = {}) {
    const getRandom = createRandom(iSeed);
    for (let i = 0; i < iRuns; i += 1) {
        const xInput = createInput(getRandom, i);
        if (!isRight(xInput)) return { Seed: iSeed, Run: i, Input: xInput };
    }
    return null;
}

// Rule: There and Back Again
const toQuery = (oValues) => Object.entries(oValues).map(([sKey, sValue]) => `${sKey}=${sValue}`).join("&");
const fromQuery = (sQuery) => Object.fromEntries(sQuery.split("&").map((sPart) => sPart.split("=")));
fromQuery(toQuery({ Name: "pen" })).Name;                                                      // => pen
findFailure(createText, (sText) => fromQuery(toQuery({ Name: sText })).Name === sText).Input;  // => =

// Repair: Encode the Value
const toSafeQuery = (oValues) => new URLSearchParams(oValues).toString();
const fromSafeQuery = (sQuery) => Object.fromEntries(new URLSearchParams(sQuery));
findFailure(createText, (sText) => fromSafeQuery(toSafeQuery({ Name: sText })).Name === sText);  // => null

// Trap: null Means Only That Nothing Was Found
// NOTE: The list has no half of a surrogate pair, and that text does not come back. See Unicode.js in
//       02-Data-and-Collections.
fromSafeQuery(toSafeQuery({ Name: "\ud83d" })).Name === "\ud83d";  // => false

// A Border Finds What Random Numbers Do Not: JSON Loses the Sign of -0
const survivesJSON = (iNumber) => Object.is(JSON.parse(JSON.stringify(iNumber)), iNumber);
Object.is(findFailure(createNumber, survivesJSON).Input, -0);              // => true
findFailure((getRandom) => getInteger(getRandom, 1, 1000), survivesJSON);  // => null

// Rule: The Sum Stays the Same
// NOTE: The single examples 100 / 4 and 90 / 3 are right, so the error is easy to miss.
const splitWrong = ({ Cents: iCents, Parts: iParts }) => Array(iParts).fill(Math.round(iCents / iParts));
const getSum = (aNumbers) => aNumbers.reduce((iSum, iNumber) => iSum + iNumber, 0);
getSum(splitWrong({ Cents: 100, Parts: 4 }));  // => 100
getSum(splitWrong({ Cents: 90, Parts: 3 }));   // => 90
const createSplit = (getRandom) => ({ Cents: getInteger(getRandom, 0, 10_000), Parts: getInteger(getRandom, 1, 12) });
const keepsSum = (split) => (oInput) => getSum(split(oInput)) === oInput.Cents;
const oFailure = findFailure(createSplit, keepsSum(splitWrong));
oFailure;  // => { Seed: 1, Run: 0, Input: { Cents: 2364, Parts: 5 } }

// Smaller Input: Try Smaller Values as Long as the Rule Still Breaks
// NOTE: Different steps are necessary. Without "minus 2" the search ends at 73 cents and 2 parts, because 72 and 36
//       cents can be divided.
function shrink(oInput, isRight) {
    const { Cents: iCents, Parts: iParts } = oInput;
    const aSmaller = [
        { Cents: Math.floor(iCents / 2), Parts: iParts },
        { Cents: iCents - 1, Parts: iParts },
        { Cents: iCents - 2, Parts: iParts },
        { Cents: iCents, Parts: iParts - 1 }
    ].filter(({ Cents, Parts }) => Cents >= 0 && Parts >= 1);
    const oNext = aSmaller.find((oTry) => !isRight(oTry));
    return oNext ? shrink(oNext, isRight) : oInput;
}
shrink(oFailure.Input, keepsSum(splitWrong));  // => { Cents: 1, Parts: 2 }
splitWrong({ Cents: 1, Parts: 2 });            // => [1, 1] (one cent became two)

// Repair: The First Parts Get the Rest
const splitPositive = ({ Cents: iCents, Parts: iParts }) => {
    const iRest = iCents % iParts;
    return Array.from({ length: iParts }, (_, i) => Math.floor(iCents / iParts) + (i < iRest ? 1 : 0));
};
splitPositive({ Cents: 100, Parts: 3 });            // => [34, 33, 33]
findFailure(createSplit, keepsSum(splitPositive));  // => null (createSplit makes no refund, see the traps)

// Report: Seed and Input Belong into the Message, So Anybody Can Repeat the Failure
// NOTE: inspect() shows -0 and special characters. JSON.stringify() writes 0 for -0.
const check = (createInput, isRight, oOptions) => {
    const oFound = findFailure(createInput, isRight, oOptions);
    assert.equal(oFound, null, `seed ${oFound?.Seed}, input ${inspect(oFound?.Input)}`);
};
check(createSplit, keepsSum(splitPositive), { Seed: 7 });  // => undefined
const getMessage = (callCheck) => {
    try {
        callCheck();
        return "";
    } catch (oError) {
        return oError.message.split("\n")[0];
    }
};
getMessage(() => check(createNumber, survivesJSON));  // => seed 1, input -0

// Rule: Twice Is the Same as Once
const cleanWrong = (sText) => sText.trim().replace("  ", " ");
const clean = (sText) => sText.trim().replace(/ +/g, " ");
const isStable = (change) => (sText) => change(change(sText)) === change(sText);
const createSpaces = (getRandom) => Array.from({ length: 8 }, () => (getRandom() < 0.5 ? " " : "a")).join("");
findFailure(createSpaces, isStable(cleanWrong)) !== null;  // => true
findFailure(createSpaces, isStable(clean));                // => null

// Rule: The Same Result as a Slow and Simple Version
const findSlow = (aSorted, iSearched) => aSorted.findIndex((iNumber) => iNumber >= iSearched);
const createFind = (isBefore) => (aSorted, iSearched) => {
    let iLow = 0;
    let iHigh = aSorted.length;
    while (iLow < iHigh) {
        const iMiddle = (iLow + iHigh) >> 1;
        if (isBefore(aSorted[iMiddle], iSearched)) iLow = iMiddle + 1;
        else iHigh = iMiddle;
    }
    return iLow === aSorted.length ? -1 : iLow;
};
const createList = (getRandom) => ({
    List: Array.from({ length: getInteger(getRandom, 0, 6) }, () => getInteger(getRandom, 0, 9)).sort((a, b) => a - b),
    Searched: getInteger(getRandom, 0, 9)
});
const isLikeSlow = (find) => ({ List: aList, Searched: iSearched }) =>
    find(aList, iSearched) === findSlow(aList, iSearched);
findFailure(createList, isLikeSlow(createFind((a, b) => a < b)));            // => null
findFailure(createList, isLikeSlow(createFind((a, b) => a <= b))) !== null;  // => true

// Trap: This null Has a Gap, Too, the Generator Never Searches for NaN
// NOTE: Decide if the input can happen. Here a list of numbers has no NaN, so the rule stays as it is.
isLikeSlow(createFind((a, b) => a < b))({ List: [1], Searched: NaN });  // => false

// Trap: The Rule Repeats the Code, So Both Have the Same Error
const isCopy = (oInput) => getSum(splitWrong(oInput)) === Math.round(oInput.Cents / oInput.Parts) * oInput.Parts;
findFailure(createSplit, isCopy);  // => null (although splitWrong is wrong)

// Trap: The Generator Never Reaches the Difficult Case
// NOTE: Count how often the difficult case comes, here an amount with a rest.
const createEasySplit = (getRandom) => ({
    Cents: getInteger(getRandom, 1, 100) * 12,
    Parts: getInteger(getRandom, 1, 4)
});
findFailure(createEasySplit, keepsSum(splitWrong));  // => null (12 can always be divided by 1, 2, 3 and 4)
const countRest = (createInput) => {
    const getRandom = createRandom(1);
    return Array.from({ length: 500 }, () => createInput(getRandom)).filter(({ Cents, Parts }) => Cents % Parts).length;
};
countRest(createEasySplit);    // => 0
countRest(createSplit) > 250;  // => true

// Trap: splitPositive Looked Right, Because createSplit Makes No Negative Amount
const SPLITS = [{ Cents: 1, Parts: 3 }, { Cents: -1, Parts: 3 }, { Cents: Number.MIN_SAFE_INTEGER, Parts: 7 }];
const createAnySplit = (getRandom, i) =>
    SPLITS[i] ?? { Cents: getInteger(getRandom, -10_000, 10_000), Parts: getInteger(getRandom, 1, 12) };
findFailure(createAnySplit, keepsSum(splitPositive)).Input;  // => { Cents: -1, Parts: 3 }
splitPositive({ Cents: -100, Parts: 3 });                    // => [-34, -34, -34] (the sum is -102)

// Repair: A Refund Is Divided Like a Payment, w/ the Other Sign
// NOTE: A shop has refunds every day, so refusing them would only move the problem. Half a cent and 0 parts have no
//       right answer, so they are refused.
const split = ({ Cents: iCents, Parts: iParts }) => {
    if (!Number.isSafeInteger(iCents) || !Number.isSafeInteger(iParts) || iParts < 1) {
        throw new RangeError(`cannot divide ${iCents} cents into ${iParts} parts`);
    }
    const iRest = Math.abs(iCents % iParts);
    return Array.from({ length: iParts }, (_, i) => Math.trunc(iCents / iParts) + (i < iRest ? Math.sign(iCents) : 0));
};
split({ Cents: -100, Parts: 3 });                    // => [-34, -33, -33]
findFailure(createAnySplit, keepsSum(split));        // => null
getMessage(() => split({ Cents: 10.5, Parts: 3 }));  // => cannot divide 10.5 cents into 3 parts
getMessage(() => split({ Cents: 100, Parts: 0 }));   // => cannot divide 100 cents into 0 parts

// Single examples are better when the result is a decision and not a rule ("the discount starts at 100"), when the rule
// would be as long as the code, and for an error that already happened: keep its input as an example with a name.
