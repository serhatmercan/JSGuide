/* eslint-disable no-unused-vars */
// Date
var birthDay = new Date("01/15/2001"); //=> Mon Jan 15 2001 00:00:00 GMT+0200 (GMT+03:00) 	=> MM/DD/YYYY

birthDay = new Date(2001, 0, 15); // => Year, Month - 1, Day, Hour
console.log(birthDay); // => Mon Jan 15 2001 01:00:00 GMT+0200 (GMT+03:00)

birthDay = new Date("2001-01-15T01:00:00"); // => Year - Month - Day - Hour - Minute - Second
console.log(birthDay); // => Mon Jan 15 2001 01:00:00 GMT+0200 (GMT+03:00)

// Data Formatted
let today = new Date(),								
	todayTR = today.toLocaleDateString("tr-TR"),	
	todayEN = today.toLocaleDateString("en-US");	

console.log(today);		// Sun Jun 28 2020 12:51:35 GMT+0300 (GMT+03:00)
console.log(todayTR);	// "28.06.2020"	
console.log(todayEN);	// "6/28/2020"

// Convert Date
var dateUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
console.log(dateUTC); // Tue Jun 01 2021 03:00:00 GMT+0300 (GMT+03:00)

// Convert Locale Date String
item.Date.toLocaleDateString("tr-TR");

// Find Min Date From Array
const minDate = new Date(Math.min(...aData.map(e => new Date(e.Tarih))));