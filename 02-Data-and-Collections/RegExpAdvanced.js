// VERSION-DEPENDENT: RegExp.escape, ES2025, Baseline newly available (2025-05-01); modifiers, ES2025, Baseline newly available (2025-09-15); duplicate group names, ES2025, Baseline newly available (2024-08-06)

function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Named Groups: Read by Name Instead of by Number
const oDatePattern = /^(?<Year>\d{4})-(?<Month>\d\d)-(?<Day>\d\d)$/;
const { Year: sYear, Month: sMonth } = oDatePattern.exec("2026-01-05").groups;
[sYear, sMonth];                                              // => ["2026", "01"]
"2026-01-05".replace(oDatePattern, "$<Day>.$<Month>.$<Year>");  // => 05.01.2026
oDatePattern.exec("5.1.2026")?.groups.Year;                   // => undefined (exec gives null, so use ?.)

// Named Groups: A Group That Took No Part Is undefined
/(?<Digit>\d)|(?<Letter>[a-z])/.exec("x").groups.Digit;  // => undefined

// Named Groups: Refer Back to What Was Found
/(?<Quote>["']).*?\k<Quote>/.exec(`say "it's" now`)[0];  // => "it's"

// The Same Name in Two Alternatives
// NOTE: Allowed only when at most one of them can match.
const oMonthPattern = /^(?:(?<Year>\d{4})-(?<Month>\d\d)|(?<Month>\d\d)\/(?<Year>\d{4}))$/;
["2026-01", "01/2026"].map((s) => oMonthPattern.exec(s).groups.Year);  // => ["2026", "2026"]
getErrorName(() => new RegExp("(?<A>a)(?<A>b)"));                      // => SyntaxError

// Lookahead and Lookbehind: Check the Neighbours, but Do Not Take Them
"$10 and 20".match(/(?<=\$)\d+/)[0];              // => 10 (after a dollar sign)
"$10 and 20".match(/(?<!\$)\b\d+/)[0];            // => 20 (not after one)
"a.js b.ts".match(/\w+(?=\.ts)/)[0];              // => b
["a.js", "a.test.js"].filter((s) => /^(?!.*\.test\.).*\.js$/.test(s));  // => ["a.js"]

// Trap: Negative Lookbehind w/out a Word Boundary Starts inside the Number
"$10".match(/(?<!\$)\d+/)[0];  // => 0

// matchAll: Every Match w/ Its Groups
const sSettings = "Size=5, Color=red";
Array.from(sSettings.matchAll(/(?<Key>\w+)=(?<Value>\w+)/g), ({ groups: oGroups }) => [oGroups.Key, oGroups.Value]);
// => [["Size", "5"], ["Color", "red"]]
sSettings.match(/(\w+)=(\w+)/g);                    // => ["Size=5", "Color=red"] (match w/ g drops the groups)
getErrorName(() => sSettings.matchAll(/(\w+)=/));  // => TypeError (needs the g flag)

// Trap: A /g Object Remembers Its Position
const oGlobal = /a/g;
[oGlobal.test("a"), oGlobal.test("a")];                   // => [true, false]
["a", "a", "a"].filter((s) => oGlobal.test(s)).length;  // => 2 (one is missing)
["a", "a", "a"].filter((s) => /a/.test(s)).length;      // => 3 (for test use no g)

// Sticky: A Match Exactly at lastIndex, for a Reader That Goes Step by Step
function readTokens(sText) {
    const oToken = /\s*(?:(?<Number>\d+)|(?<Sign>[+*()]))/y;
    const aTokens = [];
    while (oToken.lastIndex < sText.length) {
        const iStart = oToken.lastIndex;
        const oMatch = oToken.exec(sText);
        if (oMatch === null) {
            throw new SyntaxError(`Unknown text at ${iStart}`);
        }
        aTokens.push(oMatch.groups.Number ?? oMatch.groups.Sign);
    }
    return aTokens;
}
readTokens("12 + (3*4)");                   // => ["12", "+", "(", "3", "*", "4", ")"]
getErrorName(() => readTokens("12 ? 3"));  // => SyntaxError
"12 ? 3".match(/\d+/g);                     // => ["12", "3"] (g jumps over the unknown part)

// d Flag: Where Each Group Starts and Ends
const oPlace = /(?<Key>\w+)=(?<Value>\w+)/d.exec("Set Size=5");
oPlace.index;                  // => 4
oPlace.indices.groups.Value;  // => [9, 10] (start and end, for slice)

// Letters of All Languages: \p Needs u or v
"Çelik 5".match(/\w+/)[0];       // => elik (\w knows only a-z, A-Z, 0-9 and _)
"Çelik 5".match(/\p{L}+/u)[0];   // => Çelik
/\p{L}/.test("a");               // => false (w/out the flag it means the text "p{L}")

// v Flag: Subtract and Intersect Sets
"aé1".match(/[\p{L}--[a-z]]/gv);          // => ["é"] (letters, but not a to z)
"aé1".match(/[\p{L}&&\p{ASCII}]/gv);      // => ["a"] (letters, but only ASCII)
/^[\q{ch|sch}a]$/v.test("sch");          // => true (a set may contain longer texts)

// v Flag: Whole Emoji
const sFamily = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
/^\p{RGI_Emoji}$/v.test(sFamily);  // => true
/^\p{Emoji}$/u.test(sFamily);      // => false (only one code point)
/^\p{Emoji}$/u.test("1");          // => true (digits have the property, because they begin the keycap emoji)
/^\p{RGI_Emoji}$/v.test("1");      // => false

// v Flag: Stricter Than u, and Never Together w/ It
getErrorName(() => new RegExp("[(]", "u"));   // => no error
getErrorName(() => new RegExp("[(]", "v"));   // => SyntaxError (here the bracket needs a backslash)
getErrorName(() => new RegExp("a", "uv"));    // => SyntaxError

// RegExp.escape: Text from Outside as a Part of a Pattern
const sSearch = "a.b";
new RegExp(sSearch).test("axb");                 // => true (the dot matches everything)
new RegExp(RegExp.escape(sSearch)).test("axb");  // => false
RegExp.escape(sSearch);                          // => \x61\.b
// NOTE: The first letter is escaped too, so that it cannot join what stands before it, for example \0 or \x.
getErrorName(() => new RegExp("("));                 // => SyntaxError
getErrorName(() => new RegExp(RegExp.escape("(")));  // => no error

// Modifiers: A Flag for One Part Only
const oCode = /^(?i:id)-[A-Z]+$/;
["ID-AB", "id-AB", "id-ab"].map((s) => oCode.test(s));  // => [true, true, false]
/a(?-i:b)/i.test("AB");                                // => false (i is off for b)
getErrorName(() => new RegExp("(?g:a)"));              // => SyntaxError (only i, m and s)

// Replacement Function: Calculate the New Text
"2 apples, 10 pears".replace(/\d+/g, (sNumber) => sNumber * 2);  // => 4 apples, 20 pears
"John Doe".replace(/(?<First>\w+) (?<Last>\w+)/, (...aArguments) => {
    const { First: sFirst, Last: sLast } = aArguments.at(-1);  // the groups are the last argument
    return `${sLast}, ${sFirst}`;
});  // => Doe, John

// Template: One Pass, and a Missing Value Is Visible
const oValues = { Name: "John", City: "Rome" };
const fillValue = (sAll, sKey) => (Object.hasOwn(oValues, sKey) ? oValues[sKey] : sAll);
"{Name} from {City}, {Age}".replace(/\{(\w+)\}/g, fillValue);
// => John from Rome, {Age}

// Trap: $ in the Replacement Text Is a Command
// NOTE: Also w/ a simple text as the search and also in replaceAll. $& is the match, $' the text after it.
"Pay NAME now".replace("NAME", "$&$&");         // => Pay NAMENAME now
"Pay NAME now".replace("NAME", "$'");           // => Pay  now now
"Price: X".replace("X", "$$5");                 // => Price: $5
"Price: X".replace(/(X)/, "$1.50");             // => Price: X.50

// Answer: A Function Gives Plain Text, So Nothing in It Is a Command
const insertText = (sTemplate, sMark, sText) => sTemplate.replaceAll(sMark, () => sText);
insertText("Pay NAME now", "NAME", "$&$&");  // => Pay $&$& now
insertText("Price: X", "X", "$1.50");        // => Price: $1.50
// NOTE: This makes the text no safer for HTML or SQL, see ./XSS.js and ./Injection.js in 07.

// split and search
"a1b2".split(/(\d)/);         // => ["a", "1", "b", "2", ""] (a group keeps the separator)
"a, b;c".split(/[,;]\s*/);    // => ["a", "b", "c"]
"ab12".search(/\d/);          // => 2
// NOTE: Patterns that become extremely slow for some texts are in ./RegExpDoS.js in 07.
