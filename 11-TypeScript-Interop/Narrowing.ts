// Narrowing: after a check, TypeScript knows more about a value. Node.js runs this file and ignores the types.

type Order = { ID: number; Customer?: { Name: string } };

// unknown against any: any Switches the Check Off, unknown Asks for One
const getError = (run: () => unknown): string => {
    try {
        return String(run());
    } catch (oError) {
        return oError instanceof Error ? oError.name : "other error";
    }
};
const xAny: any = { ID: 7 };
const xUnknown: unknown = { ID: 7 };
getError(() => xAny.Customer.Name);  // => TypeError (and tsc was silent)
// @ts-expect-error TS18046 (check the value first)
xUnknown.ID;  // => 7

// typeof: For Simple Values
const getLength = (xValue: string | number | null): number => {
    if (typeof xValue === "string") return xValue.length;
    if (typeof xValue === "number") return String(xValue).length;
    return 0;
};
[getLength("pen"), getLength(1234), getLength(null)];  // => [3, 4, 0]

// Trap: typeof null Is "object"
const getIDWrong = (xValue: unknown): unknown => {
    // @ts-expect-error TS18047 (it may be null)
    if (typeof xValue === "object" && "ID" in xValue) return xValue.ID;
    return undefined;
};
getError(() => getIDWrong(null));  // => TypeError

// in: Is the Field There? Its Type Is Still Unknown
const getID = (xValue: unknown): number | undefined => {
    if (typeof xValue !== "object" || xValue === null || !("ID" in xValue)) return undefined;
    return typeof xValue.ID === "number" ? xValue.ID : undefined;
};
[getID({ ID: 7 }), getID({ ID: "7" }), getID(null)];  // => [7, undefined, undefined]

// Trap: A Check without a Comparison Loses 0
const showWrong = (iCount?: number): string => (iCount ? `${iCount} items` : "unknown");
const show = (iCount?: number): string => (iCount === undefined ? "unknown" : `${iCount} items`);
[showWrong(0), show(0)];  // => ["unknown", "0 items"]

// Discriminated Union: One Field Says Which Kind It Is
type Payment =
    | { Kind: "card"; Digits: string }
    | { Kind: "cash"; Given: number }
    | { Kind: "voucher"; Code: string };
const describe = (oPayment: Payment): string => {
    switch (oPayment.Kind) {
        case "card": return `card ${oPayment.Digits}`;
        case "cash": return `cash ${oPayment.Given}`;
        case "voucher": return `voucher ${oPayment.Code}`;
        default: return assertNever(oPayment);
    }
};
describe({ Kind: "cash", Given: 20 });  // => cash 20
// @ts-expect-error TS2339 (cash has no digits)
const getDigits = (oPayment: Payment) => (oPayment.Kind === "cash" ? oPayment.Digits : "");
getDigits({ Kind: "cash", Given: 20 });  // => undefined

// never: tsc Finds the Forgotten Case, and the Program Stops at a New Kind
function assertNever(xValue: never): never {
    throw new TypeError(`unknown kind: ${JSON.stringify(xValue)}`);
}
const describeShort = (oPayment: Payment): string => {
    if (oPayment.Kind === "card") return "card";
    if (oPayment.Kind === "cash") return "cash";
    // @ts-expect-error TS2345 (the voucher is forgotten)
    return assertNever(oPayment);
};
getError(() => describeShort({ Kind: "voucher", Code: "A1" }));  // => TypeError

// Type Guard: A Function That Answers for a Type
const isOrder = (xValue: unknown): xValue is Order => getID(xValue) !== undefined;
const xLoaded: unknown = JSON.parse(`{ "ID": 7 }`);
isOrder(xLoaded) ? xLoaded.ID + 1 : 0;  // => 8

// Trap: A Guard That Lies
// NOTE: tsc does not compare the body with the promise. A guard needs a test like any other check.
const isOrderWrong = (xValue: unknown): xValue is Order => typeof xValue === "object";
const xBroken: unknown = JSON.parse(`{ "Number": 7 }`);
isOrderWrong(xBroken) ? xBroken.ID + 1 : 0;  // => NaN
const xNothing: unknown = JSON.parse("null");
getError(() => (isOrderWrong(xNothing) ? xNothing.ID : 0));  // => TypeError

// Trap: "as" and "!" Switch the Check Off at One Place
const oOrder = JSON.parse(`{ "ID": 7 }`) as Order;
getError(() => oOrder.Customer!.Name);  // => TypeError
oOrder.Customer?.Name ?? "unknown";     // => unknown
// @ts-expect-error TS2352 (too different, tsc refuses)
const iWrong = "7" as number;
const iForced = "7" as unknown as number;  // no error, and still a text
iForced + 1;  // => 71

// Filter: The Result Is Narrowed, Too
const aNames = ["Anna", null, "Ben"].filter((sName) => sName !== null);
aNames.map((sName) => sName.length);  // => [4, 3]

// Trap: The Knowledge Is Lost in a Callback, If the Variable Changes Later
let sText: string | null = Math.random() < 2 ? "pen" : null;
if (sText !== null) {
    // @ts-expect-error TS18047 (it may be null when the callback runs)
    const getLater = () => sText.length;
    sText = null;
    getError(getLater);  // => TypeError
}

// Strict Finds This in Old Code: find() without a Result
const aOrders: Order[] = [{ ID: 1 }];
// @ts-expect-error TS2532 (there may be no such order)
getError(() => aOrders.find(({ ID: iID }) => iID === 2).ID);  // => TypeError

// Strict Does Not Find This: An Index Behind the End
// NOTE: The setting noUncheckedIndexedAccess finds it. It does not belong to strict.
getError(() => aOrders[5].ID);  // => TypeError
