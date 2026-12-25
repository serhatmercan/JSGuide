// VERSION-DEPENDENT: Temporal, ES2027, Node.js 26+, Baseline newly available (2026-12-14)

const { Duration, Instant, PlainDate, PlainDateTime, PlainTime, ZonedDateTime } = Temporal;

function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Plain Date: A Day in the Calendar, w/out a Time and w/out a Zone
const oInvoiceDay = PlainDate.from("2026-01-31");
oInvoiceDay.month;                                             // => 1 (January is 1, not 0)
oInvoiceDay.dayOfWeek;                                         // => 6 (Monday is 1, Sunday is 7)
oInvoiceDay.toString();                                        // => 2026-01-31
PlainDate.from({ year: 2026, month: 1, day: 31 }).toString();  // => 2026-01-31

// Every Method Gives a New Object
oInvoiceDay.with({ day: 1 }).toString();  // => 2026-01-01
oInvoiceDay.toString();                   // => 2026-01-31 (unchanged)

// Trap: A Day That Does Not Exist
// NOTE: Text and constructor refuse it. An object w/ fields is moved to the last day, unless overflow is "reject".
const oNoSuchDay = { year: 2026, month: 2, day: 31 };
getErrorName(() => PlainDate.from("2026-02-31"));                        // => RangeError
PlainDate.from(oNoSuchDay).toString();                                   // => 2026-02-28
getErrorName(() => PlainDate.from(oNoSuchDay, { overflow: "reject" }));  // => RangeError

// Add a Month: The End of the Month Is Cut
oInvoiceDay.add({ months: 1 }).toString();                     // => 2026-02-28
oInvoiceDay.add({ months: 2 }).toString();                     // => 2026-03-31
oInvoiceDay.add({ months: 1 }).add({ months: 1 }).toString();  // => 2026-03-28 (always count from the first date)

// Difference: until() and since() Give a Duration
const oDueDay = PlainDate.from("2026-03-28");
oInvoiceDay.until(oDueDay).days;                                  // => 56
oInvoiceDay.until(oDueDay, { largestUnit: "month" }).toString();  // => P1M28D

// Plain Time and Plain Date Time: A Clock on the Wall
PlainTime.from("23:30").add({ hours: 2 }).toString();  // => 01:30:00 (the day is not counted)
PlainTime.from("09:00").until("17:45").toString();  // => PT8H45M
oDueDay.toPlainDateTime("08:30").toString();  // => 2026-03-28T08:30:00
PlainTime.from("10:07:31").round({ smallestUnit: "minute", roundingIncrement: 15 }).toString();  // => 10:15:00

// Instant: One Moment, the Same Everywhere
const oStart = Instant.from("2026-03-28T12:00+01:00");
oStart.toString();                                     // => 2026-03-28T11:00:00Z
oStart.epochMilliseconds;                              // => 1774695600000
oStart.toZonedDateTimeISO("Asia/Tokyo").toString();    // => 2026-03-28T20:00:00+09:00[Asia/Tokyo]
oStart.year;                                           // => undefined (a year needs a zone)
getErrorName(() => Instant.from("2026-03-28T12:00"));  // => RangeError (no offset, so no moment)

// Zoned Date Time: A Moment and Its Zone
// NOTE: The part in brackets comes from RFC 9557. Date cannot read it.
const oMeeting = ZonedDateTime.from("2026-03-28T12:00[Europe/Berlin]");
oMeeting.toString();                                                 // => 2026-03-28T12:00:00+01:00[Europe/Berlin]
oMeeting.withTimeZone("America/New_York").toPlainTime().toString();  // => 07:00:00
Number.isNaN(Date.parse(oMeeting.toString()));                       // => true

// Clock Change: A Calendar Day Is Not Always 24 Hours
// NOTE: Berlin moves the clock on 2026-03-29 from 02:00 to 03:00. Days keep the time on the clock, hours count time.
oMeeting.add({ days: 1 }).toPlainDateTime().toString();    // => 2026-03-29T12:00:00
oMeeting.add({ hours: 24 }).toPlainDateTime().toString();  // => 2026-03-29T13:00:00
oMeeting.until(oMeeting.add({ days: 1 })).toString();      // => PT23H

const countHours = (sDay) => PlainDate.from(sDay).toZonedDateTime("Europe/Berlin").hoursInDay;
["2026-03-28", "2026-03-29", "2026-10-25"].map(countHours);  // => [24, 23, 25]

// Skipped Local Time: 02:30 Does Not Exist on This Night
function showInBerlin(sLocalTime, sDisambiguation) {
    const oZoned = PlainDateTime.from(sLocalTime).toZonedDateTime("Europe/Berlin", { disambiguation: sDisambiguation });
    return oZoned.toString({ timeZoneName: "never" });
}
showInBerlin("2026-03-29T02:30", "compatible");  // => 2026-03-29T03:30:00+02:00 (the default, as Date does it)
showInBerlin("2026-03-29T02:30", "earlier");  // => 2026-03-29T01:30:00+01:00
showInBerlin("2026-03-29T02:30", "later");  // => 2026-03-29T03:30:00+02:00
getErrorName(() => showInBerlin("2026-03-29T02:30", "reject"));  // => RangeError

// Ambiguous Local Time: 02:30 Comes Twice on This Night
showInBerlin("2026-10-25T02:30", "compatible");                  // => 2026-10-25T02:30:00+02:00 (the first one)
showInBerlin("2026-10-25T02:30", "earlier");                     // => 2026-10-25T02:30:00+02:00
showInBerlin("2026-10-25T02:30", "later");                       // => 2026-10-25T02:30:00+01:00 (one hour later)
getErrorName(() => showInBerlin("2026-10-25T02:30", "reject"));  // => RangeError

// Stored Text: Offset and Zone Disagree
// NOTE: It happens when a country changes its rules after the text was stored. Here the offset is wrong on purpose.
const sStored = "2026-07-01T12:00+01:00[Europe/Berlin]";
const readStored = (sOffset) => ZonedDateTime.from(sStored, { offset: sOffset }).toPlainTime().toString();
getErrorName(() => readStored("reject"));  // => RangeError (the default)
readStored("ignore");                      // => 12:00:00 (keeps the time on the clock, for a meeting)
readStored("use");                         // => 13:00:00 (keeps the moment, for a machine)

// Duration: Units Stay as They Are Until round() or total()
const oMovie = Duration.from({ minutes: 90 });
oMovie.toString();                                 // => PT90M
oMovie.round({ largestUnit: "hour" }).toString();  // => PT1H30M
oMovie.total("hour");                              // => 1.5

// Duration: A Month Has No Fixed Length
const oOneMonth = Duration.from({ months: 1 });
getErrorName(() => oOneMonth.total("day"));                  // => RangeError
oOneMonth.total({ unit: "day", relativeTo: "2026-02-01" });  // => 28
oOneMonth.total({ unit: "day", relativeTo: "2026-03-01" });  // => 31

// Trap: The Singular Is Ignored When Another Unit Is Right
Duration.from({ hour: 1, minutes: 5 }).toString();  // => PT5M (it must be hours)
getErrorName(() => Duration.from({ hour: 1 }));     // => TypeError

// Compare: compare() and equals(), Never < or ===
getErrorName(() => oInvoiceDay < oDueDay);                  // => TypeError
PlainDate.compare(oInvoiceDay, oDueDay);                    // => -1
oDueDay === PlainDate.from("2026-03-28");                   // => false (two objects)
oDueDay.equals("2026-03-28");                               // => true
[oDueDay, oInvoiceDay].toSorted(PlainDate.compare).join();  // => 2026-01-31,2026-03-28

// Compare Zoned: compare() Looks at the Moment, equals() Also at the Zone
const oMeetingInTokyo = oMeeting.withTimeZone("Asia/Tokyo");
ZonedDateTime.compare(oMeeting, oMeetingInTokyo);  // => 0
oMeeting.equals(oMeetingInTokyo);                  // => false

// Key: Use the Text
new Set([oDueDay, PlainDate.from("2026-03-28")]).size;                               // => 2
new Set([oDueDay, PlainDate.from("2026-03-28")].map(oDay => oDay.toString())).size;  // => 1

// JSON: Text on the Way Out, from() on the Way In
JSON.stringify({ Day: oDueDay });                                        // => {"Day":"2026-03-28"}
PlainDate.from(JSON.parse('{"Day":"2026-03-28"}').Day).equals(oDueDay);  // => true

// Convert From Date: Choose the Zone, Then the Day
const oOldDate = new Date("2026-03-28T23:30:00Z");
const getDayIn = (oDate, sTimeZone) => oDate.toTemporalInstant().toZonedDateTimeISO(sTimeZone).toPlainDate().toString();
getDayIn(oOldDate, "UTC");            // => 2026-03-28
getDayIn(oOldDate, "Europe/Berlin");  // => 2026-03-29

// Convert to Date: Over the Milliseconds
new Date(oMeeting.epochMilliseconds).toISOString();  // => 2026-03-28T11:00:00.000Z
getErrorName(() => new Date(oMeeting));              // => TypeError

// Date Traps: What Temporal Does Differently
new Date(2026, 1, 1).getMonth();   // => 1 (this is February)
new Date(2026, 1, 31).getMonth();  // => 2 (31 February became 3 March, w/out an error)

const oOldDay = new Date(2026, 0, 31);
const oOldNextMonth = oOldDay;
oOldNextMonth.setMonth(1);
oOldDay.getMonth();  // => 2 (setMonth changed the original, and skipped February)

// NOTE: Date reads "2026-03-28" as midnight in UTC, and w/ a time as local time. A PlainDate has no zone at all.
getErrorName(() => PlainDate.from("2026-03-28T23:30:00Z"));  // => RangeError (first choose a zone, as above)

// Format: The Same Options as Intl.DateTimeFormat
oDueDay.toLocaleString("en-US", { dateStyle: "long" });  // => March 28, 2026
oDueDay.toLocaleString("de-DE");                         // => 28.3.2026

// Now: The Zone Is Part of the Call
Temporal.Now.plainDateISO("Asia/Tokyo").toString();  // => e.g. 2026-03-28
