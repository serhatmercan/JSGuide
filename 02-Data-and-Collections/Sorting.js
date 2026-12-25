// Trap: w/out a Comparator Everything Is Compared as Text
[1, 5, 99, 3, 10].toSorted();   // => [1, 10, 3, 5, 99]
["b", "a", "C"].toSorted();     // => ["C", "a", "b"] (capital letters have smaller codes)

// Comparator: Negative, Zero or Positive
// NOTE: toSorted gives a new array, sort changes the old one, see ./ArrayNonMutating.js.
const aNumbers = [30, 5, 100];
aNumbers.toSorted((fA, fB) => fA - fB);  // => [5, 30, 100]
aNumbers.toSorted((fA, fB) => fB - fA);  // => [100, 30, 5]

// Trap: A Boolean Is Not an Answer
// NOTE: true becomes 1, false becomes 0. So "smaller" and "equal" look the same. The result then depends on the engine.
[3, 1, 2].toSorted((fA, fB) => fA > fB);  // => [3, 1, 2] (V8)

// Trap: a - b Works Only for Numbers
["b", "a"].toSorted((sA, sB) => sA - sB);  // => ["b", "a"] (NaN counts as equal)
[3, NaN, 1, 2].toSorted((fA, fB) => fA - fB);  // => [3, NaN, 1, 2] (V8; one NaN, and the order is worth nothing)
[3, NaN, 1, 2].filter(Number.isFinite).toSorted((fA, fB) => fA - fB);  // => [1, 2, 3]

// BigInt: The Difference Is a BigInt, and That Is No Valid Answer
function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}
getErrorName(() => [3n, 1n].toSorted((iA, iB) => iA - iB));      // => TypeError
[3n, 1n, 2n].toSorted((iA, iB) => (iA < iB ? -1 : Number(iA > iB)));  // => [1n, 2n, 3n]

// Consistent: The Same Pair, the Same Answer, and the Opposite Answer for the Turned Pair
// NOTE: The specification also demands: if A is before B, and B before C, then A is before C. A random comparator
// breaks all of this, and one that returns only 1 and 0 breaks the opposite answer.
const isConsistent = (compare, aValues) => aValues.every((xA) => aValues.every((xB) =>
    Math.sign(compare(xA, xB)) === -Math.sign(compare(xB, xA))));
isConsistent((fA, fB) => fA - fB, aNumbers);          // => true
isConsistent((fA, fB) => Number(fA > fB), aNumbers);  // => false

// undefined: Always at the End, the Comparator Does Not See It
[3, undefined, 1].toSorted((fA, fB) => fB - fA);  // => [3, 1, undefined]

// Trap: null Is Compared, as 0
[3, null, -1].toSorted((fA, fB) => fA - fB);  // => [-1, null, 3]

// Missing Fields: Decide Where They Go
const aPlayers = [{ Name: "John", Score: 7 }, { Name: "Anna" }, { Name: "Eve", Score: 3 }];
const getScore = (oPlayer) => oPlayer.Score ?? Number.MAX_SAFE_INTEGER;
aPlayers.toSorted((oA, oB) => getScore(oA) - getScore(oB)).map((oPlayer) => oPlayer.Name);
// => ["Eve", "John", "Anna"]

// Several Fields: The Next One Decides Only If the Result Is 0
const aStaff = [
    { Name: "John", City: "Rome", Age: 40 },
    { Name: "Anna", City: "Oslo", Age: 30 },
    { Name: "Eve", City: "Rome", Age: 50 }
];
const getNames = (aList) => aList.map((oPerson) => oPerson.Name);
getNames(aStaff.toSorted((oA, oB) => oA.City.localeCompare(oB.City) || oB.Age - oA.Age));
// => ["Anna", "Eve", "John"]

// Comparators as Building Blocks
const compareBy = (getValue) => (oA, oB) => {
    const [xA, xB] = [getValue(oA), getValue(oB)];
    return xA < xB ? -1 : Number(xA > xB);
};
const reverse = (compare) => (oA, oB) => compare(oB, oA);
const chain = (...aCompare) => (oA, oB) => {
    for (const compare of aCompare) {
        const iResult = compare(oA, oB);
        if (iResult !== 0) {
            return iResult;
        }
    }
    return 0;
};
getNames(aStaff.toSorted(chain(
    reverse(compareBy((oPerson) => oPerson.City)),
    compareBy((oPerson) => oPerson.Age)
)));  // => ["John", "Eve", "Anna"]

// Stable: Equal Items Keep Their Order (Guaranteed since ES2019)
// NOTE: So a table can be sorted by one column after the other, the most important one last.
const aByAge = aStaff.toSorted((oA, oB) => oA.Age - oB.Age);
getNames(aByAge);                                                         // => ["Anna", "John", "Eve"]
getNames(aByAge.toSorted((oA, oB) => oB.City.localeCompare(oA.City)));  // => ["John", "Eve", "Anna"]

// Trap: Sort and Then reverse Also Turns the Equal Items Around
const aSameCity = aStaff.filter((oPerson) => oPerson.City === "Rome");
getNames(aSameCity.toSorted((oA, oB) => oB.City.localeCompare(oA.City)));               // => ["John", "Eve"]
getNames(aSameCity.toSorted((oA, oB) => oA.City.localeCompare(oB.City)).toReversed());  // => ["Eve", "John"]

// Text: Operators Compare Codes, a Collator Compares as in a Dictionary
// NOTE: Name the language. Without it the order depends on the computer.
const aWords = ["zebra", "Äpfel", "apple", "Zoo"];
aWords.toSorted();                                                  // => ["Zoo", "apple", "zebra", "Äpfel"]
aWords.toSorted((sA, sB) => sA.localeCompare(sB, "de"));            // => ["Äpfel", "apple", "zebra", "Zoo"]
aWords.toSorted(new Intl.Collator("de").compare);                   // => ["Äpfel", "apple", "zebra", "Zoo"]

// Language: The Same Letters, Another Order
["z", "ä"].toSorted(new Intl.Collator("de").compare);  // => ["ä", "z"]
["z", "ä"].toSorted(new Intl.Collator("sv").compare);  // => ["z", "ä"]

// Turkish: "ı" and "i" Are Two Letters, "ı" Comes First
const aCities = ["izmir", "ısparta", "hatay"];
aCities.toSorted(new Intl.Collator("tr").compare);  // => ["hatay", "ısparta", "izmir"]
aCities.toSorted(new Intl.Collator("en").compare);  // => ["hatay", "izmir", "ısparta"]

// Trap: Sort by toUpperCase or toLowerCase
"i".toUpperCase();                                                     // => I
"i".toLocaleUpperCase("tr");                                           // => İ
new Intl.Collator("tr", { sensitivity: "base" }).compare("i", "İ");    // => 0 (the same letter)
new Intl.Collator("tr", { sensitivity: "base" }).compare("i", "I") !== 0;  // => true (two letters)
new Intl.Collator("en", { sensitivity: "base" }).compare("i", "I");    // => 0

// Numbers in Text: "10" Comes before "2"
const aFiles = ["file10", "file2", "file1"];
aFiles.toSorted();                                                       // => ["file1", "file10", "file2"]
aFiles.toSorted(new Intl.Collator("en", { numeric: true }).compare);  // => ["file1", "file2", "file10"]

// Trap: numeric Knows Only Digits, No Sign and No Decimal Point
["-2", "-10"].toSorted(new Intl.Collator("en", { numeric: true }).compare);     // => ["-2", "-10"]
["1.5", "1.25"].toSorted(new Intl.Collator("en", { numeric: true }).compare);  // => ["1.5", "1.25"]

// Sensitivity: Which Differences Count
const isSame = (sSensitivity, sA, sB) => new Intl.Collator("en", { sensitivity: sSensitivity }).compare(sA, sB) === 0;
["á", "A"].map((sText) => isSame("base", "a", sText));     // => [true, true]
["á", "A"].map((sText) => isSame("accent", "a", sText));   // => [false, true]
["á", "A"].map((sText) => isSame("case", "a", sText));     // => [true, false]
["á", "A"].map((sText) => isSame("variant", "a", sText));  // => [false, false] (the default for sorting)

// Search w/out Case and Accents
const oSearch = new Intl.Collator("en", { usage: "search", sensitivity: "base" });
["Café", "Tea"].find((sWord) => oSearch.compare(sWord, "cafe") === 0);  // => Café

// Cost: localeCompare w/ Options against One Collator for the Whole Sort, a Ratio Instead of a Time
// NOTE: Both ways run first without measuring, their order changes, and the result is used.
// See ./Benchmarking.js in 08. Without options localeCompare was the faster way for plain ASCII text, and a little
// slower than the collator for text w/ accents.
const aLong = Array.from({ length: 300 }, (_, iIndex) => `file${(iIndex * 7919) % 1009}`);
const { compare: compareNumeric } = new Intl.Collator("en", { numeric: true });
let iTotal = 0;
const oWays = {
    LocaleCompare: () => {
        iTotal += aLong.toSorted((sA, sB) => sA.localeCompare(sB, "en", { numeric: true })).length;
    },
    Collator: () => {
        iTotal += aLong.toSorted(compareNumeric).length;
    }
};
function measure(run) {
    const fStart = performance.now();
    run();
    return performance.now() - fStart;
}
function getMedian(aValues) {
    return aValues.toSorted((fA, fB) => fA - fB)[Math.floor(aValues.length / 2)];
}
const oTimes = { LocaleCompare: [], Collator: [] };
for (let i = 0; i < 30; i += 1) {
    for (const sWay of i % 2 ? ["LocaleCompare", "Collator"] : ["Collator", "LocaleCompare"]) {
        const fTime = measure(oWays[sWay]);
        if (i >= 10) {
            oTimes[sWay].push(fTime);
        }
    }
}
getMedian(oTimes.LocaleCompare) > 5 * getMedian(oTimes.Collator);  // => true
getMedian(oTimes.LocaleCompare) / getMedian(oTimes.Collator);      // => e.g. 25
