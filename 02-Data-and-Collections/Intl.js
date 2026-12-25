// VERSION-DEPENDENT: Intl.DurationFormat, ECMA-402, Baseline newly available (2025-03-04)

// NOTE: The texts come from ICU and its language data (CLDR) and may change with a new version. These results are
//       equal with ICU 77.1 (Node.js 24.0.0) and 78.3 (24.24 and 26.15). Never compare a formatted text in a program
//       and never read a value back from it: use the value itself or formatToParts().
function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Number: The Same Value in Three Languages
new Intl.NumberFormat("en-US").format(1234567.891);  // => 1,234,567.891
new Intl.NumberFormat("de-DE").format(1234567.891);  // => 1.234.567,891
new Intl.NumberFormat("en-IN").format(1234567.891);  // => 12,34,567.891

// Currency: The Currency Decides the Decimal Places, the Language the Look
function formatMoney(sLocale, sCurrency, fValue) {
    return new Intl.NumberFormat(sLocale, { style: "currency", currency: sCurrency }).format(fValue);
}
formatMoney("en-US", "USD", 1234.5);  // => $1,234.50
formatMoney("tr-TR", "TRY", 1234.5);  // => ₺1.234,50
formatMoney("en-US", "JPY", 1234.5);  // => ¥1,235 (the yen has no decimal places)

// NOTE: A language does not contain a currency. "de-DE" w/out currency is an error, not a guess of euros.
getErrorName(() => new Intl.NumberFormat("de-DE", { style: "currency" }));  // => TypeError

// Trap: The Space Before the Sign Is a No-Break Space
const sEuro = formatMoney("de-DE", "EUR", 1234.5);
sEuro === "1.234,50 €";                      // => false (typed w/ a normal space)
sEuro === "1.234,50\u00a0€";                 // => true
sEuro.replace(/\s/g, " ") === "1.234,50 €";  // => true (\s also finds the no-break space)

// Unit: Only Names From a Fixed List
new Intl.NumberFormat("en", { style: "unit", unit: "kilometer-per-hour" }).format(50);          // => 50 km/h
new Intl.NumberFormat("en", { style: "unit", unit: "megabyte" }).format(12.5);                  // => 12.5 MB
new Intl.NumberFormat("en", { style: "unit", unit: "liter", unitDisplay: "long" }).format(16);  // => 16 liters
getErrorName(() => new Intl.NumberFormat("en", { style: "unit", unit: "lightyear" }));          // => RangeError

// Compact: Short Texts for Large Numbers
new Intl.NumberFormat("en", { notation: "compact" }).format(1234567);                          // => 1.2M
new Intl.NumberFormat("en", { notation: "compact", compactDisplay: "long" }).format(1234567);  // => 1.2 million

// Percent: The Value Is Multiplied by 100, w/out Decimal Places by Default
new Intl.NumberFormat("en", { style: "percent" }).format(0.256);                            // => 26%
new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 }).format(0.256);  // => 25.6%
new Intl.NumberFormat("tr", { style: "percent" }).format(0.25);                             // => %25

// Sign: Show a Change
function formatChange(sSignDisplay) {
    const oFormat = new Intl.NumberFormat("en", { signDisplay: sSignDisplay });
    return [5, 0, -5].map(iValue => oFormat.format(iValue));
}
formatChange("auto");        // => ["5", "0", "-5"]
formatChange("always");      // => ["+5", "+0", "-5"]
formatChange("exceptZero");  // => ["+5", "0", "-5"]
formatChange("never");       // => ["5", "0", "5"]

// NOTE: A small negative value is rounded to -0 and keeps its sign. "negative" removes it.
new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(-0.4);                           // => -0
new Intl.NumberFormat("en", { maximumFractionDigits: 0, signDisplay: "negative" }).format(-0.4);  // => 0

// Parts: Find a Piece w/out Reading the Text
const oEuroFormat = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const getPart = (aParts, sType) => aParts.find(oPart => oPart.type === sType)?.value;
getPart(oEuroFormat.formatToParts(1234.5), "decimal");   // => ,
getPart(oEuroFormat.formatToParts(1234.5), "currency");  // => €

// Date: One Moment, Two Days
// NOTE: W/out timeZone the zone of the computer counts: the server and the browser then show different days.
const oMoment = new Date("2026-03-05T22:30:00Z");
function formatDay(sLocale, sTimeZone) {
    return new Intl.DateTimeFormat(sLocale, { dateStyle: "long", timeZone: sTimeZone }).format(oMoment);
}
formatDay("en-US", "America/New_York");                    // => March 5, 2026
formatDay("en-US", "Europe/Istanbul");                     // => March 6, 2026
formatDay("tr-TR", "Europe/Istanbul");                     // => 6 Mart 2026
getErrorName(() => formatDay("en-US", "Europe/Nowhere"));  // => RangeError

// Date: Styles or Single Fields, Not Both
const oClock = { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" };
new Intl.DateTimeFormat("en-GB", oClock).format(oMoment);                                 // => 07:30
getErrorName(() => new Intl.DateTimeFormat("en-GB", { ...oClock, dateStyle: "short" }));  // => TypeError

// Trap: A Date w/out a Time Is Midnight in UTC
const oDayOnly = new Date("2026-03-05");
new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York" }).format(oDayOnly);  // => 3/4/2026 (the day before)
new Intl.DateTimeFormat("en-US", { timeZone: "UTC" }).format(oDayOnly);               // => 3/5/2026

// Date Parts: Build an Own Format, or Read the Local Date of a Zone
// NOTE: The text between the parts differs too. Before "PM", 24.24 writes a narrow no-break space (U+202F) and
//       26.15 a normal space, w/ the same ICU version. Values by type do not depend on it.
function getLocalDate(oDate, sTimeZone) {
    const oOptions = { year: "numeric", month: "2-digit", day: "2-digit", timeZone: sTimeZone };
    const aParts = new Intl.DateTimeFormat("en-US", oOptions).formatToParts(oDate);
    const oParts = Object.fromEntries(aParts.map(oPart => [oPart.type, oPart.value]));
    return `${oParts.year}-${oParts.month}-${oParts.day}`;
}
getLocalDate(oMoment, "America/New_York");  // => 2026-03-05
getLocalDate(oMoment, "Europe/Istanbul");   // => 2026-03-06

// Relative Time: It Formats, but Does Not Calculate
const oRelative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
oRelative.format(-1, "day");  // => yesterday
oRelative.format(3, "week");  // => in 3 weeks
oRelative.format(90, "minute");  // => in 90 minutes (the unit is never changed)
new Intl.RelativeTimeFormat("en").format(-1, "day");  // => 1 day ago
new Intl.RelativeTimeFormat("de", { numeric: "auto" }).format(2, "day");  // => übermorgen

// Plural: The Category of a Number, Not the Word
const oEnglishPlural = new Intl.PluralRules("en");
[0, 1, 2, 1.5].map(fCount => oEnglishPlural.select(fCount));  // => ["other", "one", "other", "other"]

const oPolishPlural = new Intl.PluralRules("pl");
[1, 2, 5, 12, 22].map(iCount => oPolishPlural.select(iCount));  // => ["one", "few", "many", "many", "few"]
oPolishPlural.resolvedOptions().pluralCategories.toSorted();    // => ["few", "many", "one", "other"]

// Plural: One Text per Category
// NOTE: iCount === 1 ? "file" : "files" works for English only.
const oFileTexts = {
    en: { one: "file", other: "files" },
    pl: { one: "plik", few: "pliki", many: "plików", other: "pliku" }
};
function countFiles(sLocale, iCount) {
    const sCategory = new Intl.PluralRules(sLocale).select(iCount);
    return `${iCount} ${oFileTexts[sLocale][sCategory]}`;
}
countFiles("en", 2);   // => 2 files
countFiles("pl", 2);   // => 2 pliki
countFiles("pl", 12);  // => 12 plików

// Plural: Order Numbers
const oEndings = { one: "st", two: "nd", few: "rd", other: "th" };
const oOrdinal = new Intl.PluralRules("en", { type: "ordinal" });
const formatRank = (iRank) => `${iRank}${oEndings[oOrdinal.select(iRank)]}`;
[1, 2, 3, 4, 11, 21].map(formatRank);  // => ["1st", "2nd", "3rd", "4th", "11th", "21st"]

// List: Commas and the Last Word
const aNames = ["Ada", "Bob", "Cem"];
new Intl.ListFormat("en").format(aNames);                           // => Ada, Bob, and Cem
new Intl.ListFormat("de").format(aNames);                           // => Ada, Bob und Cem
new Intl.ListFormat("en", { type: "disjunction" }).format(aNames);  // => Ada, Bob, or Cem
getErrorName(() => new Intl.ListFormat("en").format([1, 2]));       // => TypeError (texts only)

// Display Names: Codes Become Words
new Intl.DisplayNames("en", { type: "region" }).of("DE");       // => Germany
new Intl.DisplayNames("tr", { type: "region" }).of("DE");       // => Almanya
new Intl.DisplayNames("en", { type: "currency" }).of("JPY");    // => Japanese Yen
new Intl.DisplayNames("en", { type: "language" }).of("pt-BR");  // => Brazilian Portuguese

// Display Names: An Unknown Code Comes Back as It Is
new Intl.DisplayNames("en", { type: "region" }).of("QX");                           // => QX
new Intl.DisplayNames("en", { type: "region", fallback: "none" }).of("QX");         // => undefined
getErrorName(() => new Intl.DisplayNames("en", { type: "region" }).of("Germany"));  // => RangeError (not a code)

// Duration: Several Units in One Text
const oTrip = { hours: 1, minutes: 5, seconds: 9 };
new Intl.DurationFormat("en", { style: "long" }).format(oTrip);     // => 1 hour, 5 minutes, 9 seconds
new Intl.DurationFormat("en", { style: "digital" }).format(oTrip);  // => 1:05:09

// Trap: Duration Does Not Convert Units, and Zero Disappears
new Intl.DurationFormat("en", { style: "digital" }).format({ seconds: 125 });                       // => 0:00:125
new Intl.DurationFormat("en", { style: "long" }).format({ seconds: 0 }) === "";                     // => true
new Intl.DurationFormat("en", { style: "long", secondsDisplay: "always" }).format({ seconds: 0 });  // => 0 seconds
getErrorName(() => new Intl.DurationFormat("en").format({ hours: 1.5 }));                           // => RangeError

// Supported Values: Fill or Check a List
Intl.supportedValuesOf("currency").includes("EUR");              // => true
Intl.supportedValuesOf("timeZone").includes("Europe/Istanbul");  // => true
Intl.supportedValuesOf("timeZone").includes("UTC");              // => false (accepted all the same)
getErrorName(() => Intl.supportedValuesOf("language"));          // => RangeError

// Fallback: A Missing Language Gives No Error
const getLocale = (xLocales) => new Intl.NumberFormat(xLocales).resolvedOptions().locale;
getLocale("de-XX");                                   // => de (an unknown region: the language stays)
getLocale(["tlh", "tr"]);                             // => tr (no Klingon: the next one in the list)
getLocale("tlh") === getLocale();                     // => true (nothing fits: the language of the computer)
Intl.NumberFormat.supportedLocalesOf(["tlh", "tr"]);  // => ["tr"]
getErrorName(() => getLocale("de_DE"));               // => RangeError (an underscore is not valid)

// Resolved Options: What the Formatter Really Uses
const oYenOptions = new Intl.NumberFormat("ja", { style: "currency", currency: "JPY" }).resolvedOptions();
oYenOptions.maximumFractionDigits;  // => 0
oYenOptions.roundingMode;           // => halfExpand

// Reuse: Create the Formatter Once
// NOTE: A new formatter for every value took 39 to 57 times as long as one that is reused (currency and date format,
//       five starts each with Node.js 24.24 and 26.15 on Windows 11). toLocaleString() w/ options was as slow as a
//       new formatter. For a single value it does not matter.
const oPriceFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
[5, 12.5].map(fPrice => oPriceFormat.format(fPrice));  // => ["$5.00", "$12.50"]

// Order and Comparison of Texts: See ./Sorting.js, Characters and Words: See ./Unicode.js
