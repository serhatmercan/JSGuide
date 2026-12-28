// Expressions: Any Expression, No Statement
const oItem = { Name: "Pen", Price: 2, Count: 3 };

`${oItem.Name}: ${oItem.Price * oItem.Count}`;  // => Pen: 6
`${oItem.Count > 1 ? "many" : "one"}`;          // => many

// Trap: undefined and null Become Text
`Hello ${oItem.Owner}`;        // => Hello undefined
`Hello ${oItem.Owner ?? ""}`;  // => "Hello "

// Nesting: A Template in an Expression
const aItems = [{ Name: "Pen", Count: 3 }, { Name: "Ink", Count: 1 }];

`Order: ${aItems.map((oRow) => `${oRow.Count} x ${oRow.Name}`).join(", ")}`;  // => Order: 3 x Pen, 1 x Ink

// Trap: An Array w/out join Gets Commas
`${aItems.map((oRow) => oRow.Name)}`;  // => Pen,Ink

// Line Breaks: Part of the Text, and So Is the Indentation
function getMessage() {
    return `Hello
        Anna`;
}
getMessage().split("\n");  // => ["Hello", "        Anna"]

// Line Breaks: A Backslash at the End Joins Two Lines
`Hello \
Anna`;  // => Hello Anna

// Line Breaks: Always \n, Also in a File w/ Windows Line Ends
new Function("return `a\r\nb`")().length;  // => 3

// Answer: An Array of Lines Keeps the Indentation Out
["Hello", "Anna"].join("\n") === `Hello
Anna`;  // => true

// Escape a Backtick and a Placeholder
`\``;           // => "`"
`\${Name}`;     // => "${Name}"
`Price: $${5}`; // => Price: $5

// Tag: A Function Gets the Texts and the Values Separately
// NOTE: There is always one text more than values, an empty one if needed.
const show = (aTexts, ...aValues) => ({ Texts: [...aTexts], Values: aValues });

show`${oItem.Name} costs ${oItem.Price}`;  // => {"Texts":["", " costs ", ""],"Values":["Pen", 2]}
show`no value`;                            // => {"Texts":["no value"],"Values":[]}

// Tag: The Values Keep Their Type
const sumUp = (aTexts, ...aValues) => aValues.reduce((iSum, iValue) => iSum + iValue, 0);

sumUp`${1} and ${2}`;  // => 3 (a tag may return anything)

// Tag: Change Each Value
const quote = (aTexts, ...aValues) =>
    aTexts.reduce((sResult, sText, i) => `${sResult}"${aValues[i - 1]}"${sText}`);

quote`Take ${"Pen"} and ${"Ink"}.`;  // => Take "Pen" and "Ink".

// Trap: SQL or HTML Built from Text
// NOTE: A plain template puts the input into the command. A tag can keep both apart, as in this small example. Why, and
// the ready ways: ./Injection.md and ./XSS.md in 07-Security.
const toQuery = (aTexts, ...aValues) => ({ Text: aTexts.join("?"), Values: aValues });
const sInput = "x' OR '1'='1";

`SELECT * FROM Items WHERE Name = '${sInput}'`;       // => SELECT * FROM Items WHERE Name = 'x' OR '1'='1'
toQuery`SELECT * FROM Items WHERE Name = ${sInput}`;
// => Query
/*
{"Text":"SELECT * FROM Items WHERE Name = ?","Values":["x' OR '1'='1"]}
*/

// raw: The Text as It Is Written
const compare = (aTexts) => [aTexts[0].length, aTexts.raw[0].length];

compare`a\nb`;  // => [3, 4]

// String.raw: Backslashes Stay
String.raw`C:\new\table`;                     // => C:\new\table
`C:\new\table`.length;                        // => 10 (\n and \t became one character each)
String.raw`${1 + 1}\n`;                       // => 2\n (values are still filled in)
new RegExp(String.raw`\d+\.\d+`).test("1.5"); // => true

// Trap: String.raw Cannot End w/ One Backslash
// NOTE: The backslash would protect the closing backtick. Two backslashes stay two.
String.raw`C:\temp\\`;       // => C:\temp\\
String.raw`C:\temp${"\\"}`;  // => C:\temp\

// The Same Place in the Code Gives the Same List of Texts
const aLists = [];
const remember = (aTexts) => { aLists.push(aTexts); };
const greet = (sName) => remember`Hello ${sName}`;

greet("Anna");
greet("John");
remember`Hello ${"Anna"}`;

aLists[0] === aLists[1];  // => true
aLists[0] === aLists[2];  // => false (the same text, but another place)

// The List Is Frozen
[Object.isFrozen(aLists[0]), Object.isFrozen(aLists[0].raw)];  // => [true, true]

// So It Can Be the Key of a Cache
// NOTE: The expensive part of a tag, such as reading the texts, then runs once per place.
const oPrepared = new WeakMap();
let iPrepared = 0;
const format = (aTexts, ...aValues) => {
    if (!oPrepared.has(aTexts)) {
        iPrepared++;
        oPrepared.set(aTexts, aTexts.map((sText) => sText.toUpperCase()));
    }
    return String.raw({ raw: oPrepared.get(aTexts) }, ...aValues);
};
["Anna", "John"].map((sName) => format`hello ${sName}`);  // => ["HELLO Anna", "HELLO John"]
iPrepared;                                                // => 1

// Invalid Escape: SyntaxError w/out a Tag, undefined w/ a Tag
// NOTE: The raw text is still there, so a tag can work w/ texts such as \unicode.
const getSyntax = (sCode) => {
    try {
        new Function(sCode);
        return "valid";
    } catch (oError) {
        return oError.name;
    }
};
const readBoth = (aTexts) => [aTexts[0], aTexts.raw[0]];

getSyntax("return `\\unicode`");  // => SyntaxError
readBoth`\unicode`;               // => [undefined, "\\unicode"]
