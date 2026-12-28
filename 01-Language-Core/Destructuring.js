// Object: Take Fields by Name
const oOrder = { ID: "4711", Status: "open", Customer: { Name: "Anna", City: "Berlin" }, Items: ["Pen", "Ink", "Pad"] };
const { ID, Status } = oOrder;  // => ID = "4711", Status = "open"

// Object: Another Name
const { ID: sOrderID } = oOrder;  // => sOrderID = "4711"

// Array: Take Values by Position
const [sFirst, , sThird] = oOrder.Items;  // => sFirst = "Pen", sThird = "Pad"

// Default: Only for undefined
// NOTE: null stays null, also 0 and "" stay. Use ?? after the pattern if null needs a default too.
const { Count: iCount = 1, Note: sNote = "none", Text: sText = "none" } = { Count: undefined, Note: null, Text: "" };
// => iCount = 1, sNote = null, sText = ""

// Default: Calculated Only When Needed, from Left to Right
const aCalls = [];
const getDefault = (iValue) => { aCalls.push(iValue); return iValue; };
const { Width: iWidth = getDefault(1), Height: iHeight = getDefault(iWidth * 2) } = { Width: 10 };
// => iWidth = 10, iHeight = 20
aCalls;  // => [20]

// Default and Another Name in One Pattern
const { Priority: sPriority = "normal" } = oOrder;  // => sPriority = "normal"

// Nested: The Inner Pattern Creates the Names
// NOTE: There is no variable Customer. Write { Customer, Customer: { City } } if you need both.
const { Customer: { City: sCity }, Items: [sItem] } = oOrder;  // => sCity = "Berlin", sItem = "Pen"
typeof Customer;  // => undefined

// Trap: Nested w/ a Missing Object
const getErrorName = (run) => {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
};
const getZip = ({ Address: { Zip } }) => Zip;
const getZipOrNone = ({ Address: { Zip = "none" } = {} }) => Zip;

getErrorName(() => getZip({}));                       // => TypeError
getZipOrNone({});                                     // => none
getErrorName(() => getZipOrNone({ Address: null }));  // => TypeError (= {} does not replace null)

// Missing Object: null and undefined Have No Fields
getErrorName(() => { const { Name } = null; });          // => TypeError
getErrorName(() => { const { Name } = undefined; });     // => TypeError
getErrorName(() => { const { length } = "Anna"; });      // => no error
getErrorName(() => { const { Name } = null ?? {}; });    // => no error

// Computed Name
const sField = "Status";
const { [sField]: xFieldValue } = oOrder;  // => xFieldValue = "open"

// A Key That Is No Valid Variable Name
const { "content-type": sContentType } = { "content-type": "text/plain" };  // => sContentType = "text/plain"

// Rest: Everything Else in a New Object
const { Customer: oCustomer, Items: aItems, ...oHeader } = oOrder;  // => oHeader = {"ID":"4711","Status":"open"}

// Rest: Only Own Enumerable Properties, a Name Also Finds Inherited Ones
class Product {
    Name = "Pen";
    get Label() { return `Product ${this.Name}`; }
}
const { Label, ...oOwn } = new Product();  // => Label = "Product Pen", oOwn = {"Name":"Pen"}

// Rest: A Flat Copy
const { ID: sIgnored, ...oFlatCopy } = oOrder;
oFlatCopy.Customer === oOrder.Customer;  // => true

// Array Rest: Always an Array, Never undefined
const [sHead, ...aTail] = ["Pen", "Ink", "Pad"];  // => sHead = "Pen", aTail = ["Ink", "Pad"]
const [sOnly, ...aNothing] = ["Pen"];             // => sOnly = "Pen", aNothing = []

// Array: Any Iterable, Read Only as Far as Needed
const aRead = [];
function* readNumbers() {
    for (const iNumber of [1, 2, 3]) {
        aRead.push(iNumber);
        yield iNumber;
    }
}
const [iOne, iTwo] = readNumbers();        // => iOne = 1, iTwo = 2
aRead;                                     // => [1, 2]
const [sLetter, sEmoji] = "J😀";           // => sLetter = "J", sEmoji = "😀"
getErrorName(() => { const [x] = {}; });   // => TypeError (an object is not iterable)

// Object Pattern w/ an Array: length and an Index
const { length: iLength, 0: sStart } = oOrder.Items;  // => iLength = 3, sStart = "Pen"

// Swap
let sLeft = "A";
let sRight = "B";
[sLeft, sRight] = [sRight, sLeft];
[sLeft, sRight];  // => ["B", "A"]

// Assign to Existing Variables and Properties
// NOTE: The parentheses are needed. A line that starts with { is a block.
const oTarget = {};
({ ID: oTarget.Key, Status: oTarget.State } = oOrder);
oTarget;  // => {"Key":"4711","State":"open"}

// Trap: The Missing Semicolon before [
// NOTE: The second line continues the first: "Pen"[iA, iB] = [iB, iA]. The comma keeps only the last index, iB. The
// swap does not happen, and the name is an array. new Function() is used, because the code does not run in strict mode:
// there it is a TypeError.
const swapWithoutSemicolon = new Function(`
    let iA = 1, iB = 2
    const sName = "Pen"
    [iA, iB] = [iB, iA]
    return { sName, iA, iB }
`);
swapWithoutSemicolon();  // => {"sName":[2,1],"iA":1,"iB":2}

// Map: Entries in a Loop
const mPrices = new Map([["Pen", 2], ["Ink", 5]]);
const aLines = [];
for (const [sName, iPrice] of mPrices) {
    aLines.push(`${sName}: ${iPrice}`);
}
aLines;  // => ["Pen: 2", "Ink: 5"]

// Object: Entries in a Loop
Object.entries({ Pen: 2, Ink: 5 }).map(([sName, iPrice]) => `${sName}: ${iPrice}`);  // => ["Pen: 2", "Ink: 5"]

// Regular Expression: Groups by Position and by Name
const [, sYear, sMonth] = /^(\d{4})-(\d{2})/.exec("2026-05-31");          // => sYear = "2026", sMonth = "05"
const { groups: { Day: sDay } } = /-(?<Day>\d{2})$/.exec("2026-05-31");  // => sDay = "31"

// Function Parameters: Named Options
// NOTE: The = {} is for a call w/out an argument. When options are the better design: ./FunctionDesign.md in
// 03-Functions-and-Patterns.
const search = ({ Text = "", Limit = 10 } = {}) => `${Text}:${Limit}`;

search({ Text: "pen" });           // => pen:10
search();                          // => :10
getErrorName(() => search(null));  // => TypeError
