function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Three Ways to Count: Code Units, Code Points, Graphemes
// NOTE: Emoji and combined letters are written as escapes here, so that every code point is visible.
const sFamily = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";  // man, joiner, woman, joiner, girl: one picture
const oSegmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const getGraphemes = (sText) => Array.from(oSegmenter.segment(sText), ({ segment: sPart }) => sPart);
const countAll = (sText) => [sText.length, [...sText].length, getGraphemes(sText).length];
countAll("abc");                 // => [3, 3, 3]
countAll("\u{1F600}");           // => [2, 1, 1] (a smiley)
countAll("e\u0301");             // => [2, 2, 1] (e and an accent)
countAll("\u{1F1F9}\u{1F1F7}");  // => [4, 2, 1] (a flag is two letters)
countAll(sFamily);               // => [8, 5, 1]

// Which Methods Count What
const sSmile = "\u{1F600}!";
sSmile.length;                       // => 3
sSmile.indexOf("!");                 // => 2 (code units)
sSmile.split("").length;             // => 3 (cuts the smiley in two)
Array.from(sSmile).length;           // => 2 (code points, as in for...of and spread)
sSmile.codePointAt(0).toString(16);  // => 1f600
sSmile.charCodeAt(0).toString(16);   // => d83d (only the first half)
String.fromCodePoint(0x1F600) === "\u{1F600}";  // => true

// Trap: Cutting at an Index Leaves Half a Character
const sCut = sSmile.slice(0, 1);
sCut.isWellFormed();          // => false
JSON.stringify(sCut);         // => "\ud83d"

// Trap: Reverse Tears Combined Letters Apart
const sName = "Zoe\u0301";
[...sName].reverse().join("") === "\u0301eoZ";            // => true (the accent now stands alone at the start)
getGraphemes(sName).reverse().join("") === "e\u0301oZ";  // => true

// Safe Cutting: By Graphemes
// NOTE: The segments come one by one, so the loop ends at the limit.
function cutText(sText, iMaximum) {
    let iCount = 0;
    for (const { index: iIndex } of oSegmenter.segment(sText)) {
        if (iCount === iMaximum) {
            return `${sText.slice(0, iIndex)}…`;
        }
        iCount += 1;
    }
    return sText;
}
cutText("Hello", 3);                             // => Hel…
cutText("Hello", 5);                             // => Hello
cutText(`${sFamily}ab`, 1) === `${sFamily}…`;  // => true

// Safe Cutting: At Most n Code Units, for a Field w/ a Limit in length
function cutToLength(sText, iLength) {
    const oNext = oSegmenter.segment(sText).containing(iLength);
    return sText.slice(0, oNext?.index ?? sText.length);
}
cutToLength("abc", 2);                    // => ab
cutToLength("abc", 9);                    // => abc
cutToLength(`a${sFamily}`, 5);            // => a (the picture does not fit, so it is left out)
// NOTE: A limit in bytes, for example in a database, is another count, see ./Buffers.js in 06.

// Words: Not Every Language Has Spaces
const oWords = new Intl.Segmenter("en", { granularity: "word" });
Array.from(oWords.segment("Hi, John!")).filter((oPart) => oPart.isWordLike).map((oPart) => oPart.segment);
// => ["Hi", "John"]

// Normalize: The Same Letter Written in Two Ways
const sOne = "\u00E9";   // é as one code point
const sTwo = "e\u0301";  // e and the accent
sOne === sTwo;                                    // => false
sOne === sTwo.normalize("NFC");                   // => true
sOne.normalize("NFD") === sTwo;                   // => true
[sOne, sTwo].map((s) => s.normalize("NFC").length);  // => [1, 1]
new Set([sOne, sTwo]).size;                       // => 2 (also two keys in an object or a Map)

// Normalize: Compare and Search
const isSameText = (sA, sB) => sA.normalize("NFC") === sB.normalize("NFC");
isSameText("Caf\u00E9", "Cafe\u0301");                                // => true
"Cafe\u0301 Roma".includes("Caf\u00E9");                              // => false
"Cafe\u0301 Roma".normalize("NFC").includes("Caf\u00E9".normalize("NFC"));  // => true

// Trap: Two Normalized Parts Joined Are Not Always Normalized
const sJoined = "e".normalize("NFC") + "\u0301".normalize("NFC");
sJoined === sJoined.normalize("NFC");  // => false

// NFKC: Also Replaces Look-Alikes, and Loses Information
"\uFB01le".normalize("NFKC");   // => file (the ligature fi becomes two letters)
"x\u00B2".normalize("NFKC");    // => x2 (squared becomes the digit 2)
"\uFB01le".normalize("NFC").length;  // => 3 (NFC keeps it)

// Search w/out Accents: Split the Letters, Then Remove the Marks
// NOTE: Only for searching. It changes the meaning in many languages, and some letters are no letter plus mark.
const removeMarks = (sText) => sText.normalize("NFD").replace(/\p{M}/gu, "");
removeMarks("Çelik");   // => Celik
removeMarks("Łódź");    // => Łodz (Ł stays)
// NOTE: To compare, a collator w/ sensitivity "base" is better, see ./Sorting.js.

// Lone Surrogates: Half a Character Is Not Valid Outside of JavaScript
const sBroken = "a\uD83D";
sBroken.isWellFormed();                           // => false
getErrorName(() => encodeURIComponent(sBroken));  // => URIError
sBroken.toWellFormed() === "a\uFFFD";             // => true (the replacement character)
encodeURIComponent(sBroken.toWellFormed());       // => a%EF%BF%BD
new TextDecoder().decode(new TextEncoder().encode(sBroken)) === "a\uFFFD";  // => true (replaced w/out an error)

// Case: The Length Can Change
"straße".toUpperCase();         // => STRASSE
"straße".toUpperCase().length;  // => 7
"ß".toUpperCase().toLowerCase();  // => ss (there is no way back)
"İ".toLowerCase().length;       // => 2 (i and a dot above)

// Trap: An Index from the Changed Text Used on the Original
const sCity = "İstanbul";
const iFound = sCity.toLowerCase().indexOf("bul");
sCity.slice(iFound);                 // => ul
sCity.slice(sCity.indexOf("bul"));  // => bul

// Case: Turkish Has Two Letters i
"I".toLowerCase();              // => i
"I".toLocaleLowerCase("tr");    // => ı
"i".toLocaleUpperCase("tr");    // => İ
// NOTE: For keys, commands and file types use toLowerCase, w/out a language. For text for people name the language.

// Compare w/out Case: A Collator, Not toLowerCase
"STRASSE".toLowerCase() === "straße".toLowerCase();  // => false
const oBase = new Intl.Collator("de", { sensitivity: "base" });
oBase.compare("STRASSE", "straße");  // => 0
oBase.compare("resume", "résumé");   // => 0 (accents do not count either)

// Patterns: w/out the u or v Flag a Dot Matches a Code Unit
/^.$/.test("\u{1F600}");   // => false
/^.$/u.test("\u{1F600}");  // => true
// NOTE: \p{…}, whole emoji and the difference between u and v are in ./RegExpAdvanced.js.
