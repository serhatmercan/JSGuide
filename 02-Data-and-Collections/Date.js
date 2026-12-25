// Date
// NOTE: Temporal is the newer way, without month 0 and with named time zones, see ./Temporal.js (Node.js 26+).
// NOTE: YYYY-MM-DD is read as UTC, w/ a time but w/out a zone the text is read as local time.
let oBirthDay = new Date("2001-01-15"); 		// => e.g. Mon Jan 15 2001 02:00:00 GMT+0200
oBirthDay.toISOString();						// => 2001-01-15T00:00:00.000Z

oBirthDay = new Date(2001, 0, 15);				//  Year, Month - 1, Day, Hour
oBirthDay.getMonth();							// => 0
oBirthDay = new Date("2001-01-15T01:00:00"); 	//  Year - Month - Day - Hour - Minute - Second
oBirthDay.getHours();							// => 1
oBirthDay = new Date("2001-01-15T01:00:00+02:00");	//  w/ an offset: the same moment everywhere
oBirthDay.toISOString();						// => 2001-01-14T23:00:00.000Z

// Data Formatted
// NOTE: W/out timeZone the result depends on the computer.
let oToday = new Date();			// => e.g. Sun Jun 28 2020 12:51:35 GMT+0300 (GMT+03:00)
oToday = new Date("2020-06-28T22:30:00Z");

oToday.toLocaleDateString("tr-TR", { timeZone: "UTC" });				// => 28.06.2020
oToday.toLocaleDateString("en-US", { timeZone: "UTC" });				// => 6/28/2020
oToday.toLocaleDateString("en-US", { timeZone: "Europe/Istanbul" });	// => 6/29/2020 (already the next day)

// Convert Date
// Local Day As Midnight In UTC
const oLocalDay = new Date(2020, 5, 28, 12, 51);
const oTodayUTC = new Date(Date.UTC(oLocalDay.getFullYear(), oLocalDay.getMonth(), oLocalDay.getDate()));
oTodayUTC.toISOString(); // => 2020-06-28T00:00:00.000Z

// Find Min Date From Array
const aDates = [
    { Day: "2020-01-01" },
    { Day: "2021-01-01" },
    { Day: "2019-01-01" }
];
const oMinDate = new Date(Math.min(...aDates.map(oDate => new Date(oDate.Day))));
oMinDate.toISOString(); // => 2019-01-01T00:00:00.000Z

// Get Year
// NOTE: getFullYear() gives the local year, getUTCFullYear() the year in UTC. They differ around New Year.
const sYear = new Date().getFullYear().toString(); // => e.g. "2026"

const oNewYearsEve = new Date("2026-12-31T22:00:00-05:00"); // 10 PM in New York
oNewYearsEve.toLocaleDateString("en-US", { timeZone: "America/New_York", year: "numeric" }); // => 2026
oNewYearsEve.getUTCFullYear(); // => 2027
