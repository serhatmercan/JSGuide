// @ts-check
// The line above switches the check on for this file. Node.js ignores it, and all types here are comments.

/** @import { Stats } from "node:fs" */

// Function: Types of Parameters and Result
/**
 * @param {number} fPrice
 * @param {number} [iCount] brackets mean: may be left out
 * @returns {number}
 */
const getTotal = (fPrice, iCount = 1) => fPrice * iCount;
getTotal(2.5, 4);  // => 10

// Trap: The Check Is in the Editor and in tsc, Not in the Running Program
// NOTE: The comment w/ TS2345 names the error that tsc reports for the next line. Node.js runs the line.
// @ts-expect-error TS2345 (a text is not a number)
getTotal("2,5", 4);  // => NaN

// Own Type: @typedef Gives an Object a Name
/**
 * @typedef {object} Order
 * @property {number} ID
 * @property {string} [Note]
 */
/** @param {Order} oOrder */
const getNote = (oOrder) => oOrder.Note?.slice(0, 10) ?? "no note";
getNote({ ID: 7 });  // => no note
// @ts-expect-error TS2561 (a typing error in the name of the field)
getNote({ ID: 7, Notes: "call first" });  // => no note
/** @param {Order} oOrder */
// @ts-expect-error TS18048 (the note may be missing)
const getNoteWrong = (oOrder) => oOrder.Note.slice(0, 10);
getNoteWrong({ ID: 7, Note: "call first, then send" });  // => call first

// Shared Type: @import Takes a Type from Another File, and Nothing Is Loaded at Run Time
/** @param {Stats} oStats */
const isLarge = (oStats) => oStats.size > 1_000_000;
// @ts-expect-error TS2740 (it has only one of the many fields)
isLarge({ size: 2_000_000 });  // => true

// Generic: The Type of the Result Follows from the Argument
/**
 * @template T
 * @param {T[]} aItems
 * @returns {T | undefined}
 */
const getLast = (aItems) => aItems.at(-1);
getLast(["pen", "ink"])?.toUpperCase();  // => INK
// @ts-expect-error TS2339 (a number has no such method)
getLast([1, 2])?.toUpperCase;  // => undefined

// @satisfies: Checks the Value and Keeps What Is Known about It
/** @type {Record<string, number>} */
const LIMITS_LOOSE = { Small: 1, Large: 10 };
/** @satisfies {Record<string, number>} */
const LIMITS = { Small: 1, Large: 10 };
LIMITS_LOOSE.Medium;  // => undefined (no error from tsc: any name is allowed)
// @ts-expect-error TS2339 (there is no Medium)
LIMITS.Medium;  // => undefined

// Fixed Values: An Object and a Type from It
// NOTE: @enum did this in older versions. TypeScript 7 does not know it any more.
const STATUS = /** @type {const} */ ({ Open: "open", Paid: "paid" });
/** @typedef {(typeof STATUS)[keyof typeof STATUS]} Status */
/** @param {Status} sStatus */
const isDone = (sStatus) => sStatus === STATUS.Paid;
isDone("paid");  // => true
// @ts-expect-error TS2345 (no such status)
isDone("payed");  // => false

// Function as a Parameter
/**
 * @param {string[]} aNames
 * @param {(sName: string, i: number) => string} format
 */
const formatAll = (aNames, format) => aNames.map((sName, i) => format(sName, i)).join(", ");
formatAll(["Anna", "Ben"], (sName, i) => `${i + 1}. ${sName}`);  // => 1. Anna, 2. Ben

// Empty List: Without a Type Nobody Knows What Belongs into It
class Cart {
    /** @type {Order[]} */
    #aOrders = [];
    /** @param {Order} oOrder */
    add(oOrder) {
        this.#aOrders.push(oOrder);
        return this.#aOrders.length;
    }
}
const oCart = new Cart();
oCart.add({ ID: 1 });  // => 1
// @ts-expect-error TS2345 (a number is not an order)
oCart.add(2);  // => 2

// Trap: A Cast Is a Promise, Not a Check
// NOTE: The parentheses are necessary. For data from outside, check the value: see RuntimeValidation.js.
const oLoaded = /** @type {Order} */ (JSON.parse(`{ "Number": 7 }`));
oLoaded.ID;  // => undefined (the type says: a number)

// Not Typed: A Parameter without a Type Is an Error in Strict Mode, Which Is the Default
// @ts-expect-error TS7006 (it would be "any")
const double = (xValue) => xValue * 2;
double("4");  // => 8
