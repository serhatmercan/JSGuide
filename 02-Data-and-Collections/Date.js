// Date
let oBirthDay = new Date("2001-01-15"); 		//  => e.g. Mon Jan 15 2001 02:00:00 GMT+0200 (GMT+03:00) 	=> YYYY-MM-DD: A date-only string is UTC

oBirthDay = new Date(2001, 0, 15);				//  Year, Month - 1, Day, Hour
oBirthDay = new Date("2001-01-15T01:00:00"); 	//  Year - Month - Day - Hour - Minute - Second

// Data Formatted
let oToday = new Date();			// => e.g. Sun Jun 28 2020 12:51:35 GMT+0300 (GMT+03:00)

oToday.toLocaleDateString("tr-TR");	// => e.g. "28.06.2020"	
oToday.toLocaleDateString("en-US");	// => e.g. "6/28/2020" 	

// Convert Date
const oTodayUTC = new Date(Date.UTC(oToday.getFullYear(), oToday.getMonth(), oToday.getDate())); // => e.g. Sun Jun 28 2020 03:00:00 GMT+0300 (GMT+03:00)

// Find Min Date From Array
const aDates = [
    { Tarih: "2020-01-01" },
    { Tarih: "2021-01-01" },
    { Tarih: "2019-01-01" }
];
const oMinDate = new Date(Math.min(...aDates.map(oDate => new Date(oDate.Tarih))));

// Get Year
const sYear = new Date().getUTCFullYear().toString(); // => current year, e.g. "2026"