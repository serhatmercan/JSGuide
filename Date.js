/* eslint-disable no-unused-vars */
// Date
let dBirthDay = new Date("01/15/2001"); 		//=> Mon Jan 15 2001 00:00:00 GMT+0200 (GMT+03:00) 	=> MM/DD/YYYY

dBirthDay = new Date(2001, 0, 15);				// => Year, Month - 1, Day, Hour
dBirthDay = new Date("2001-01-15T01:00:00"); 	// => Year - Month - Day - Hour - Minute - Second

// Data Formatted
let dToday = new Date();			// Sun Jun 28 2020 12:51:35 GMT+0300 (GMT+03:00)

dToday.toLocaleDateString("tr-TR");	// "28.06.2020"	
dToday.toLocaleDateString("en-US");	// "6/28/2020" 	

// Convert Date
new Date(Date.UTC(dToday.getFullYear(), dToday.getMonth(), dToday.getDate()));	// Tue Jun 01 2021 03:00:00 GMT+0300 (GMT+03:00)
console.log(dateUTC);

// Find Min Date From Array
new Date(Math.min(...aData.map(e => new Date(e.Tarih))));

// Get Year
new Date().getUTCFullYear().toString(); // "2023"