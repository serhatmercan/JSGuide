// Date
let birthDay = new Date("01/15/2001"); //=> Mon Jan 15 2001 00:00:00 GMT+0200 (GMT+03:00) 	=> MM/DD/YYYY

var birthDay = new Date(2001, 0, 15, 01); // => Year, Month - 1, Day, Hour
console.log(birthDay); // => Mon Jan 15 2001 01:00:00 GMT+0200 (GMT+03:00)

var birthDay = new Date("2001-01-15T01:00:00"); // => Year - Month - Day - Hour - Minute - Second
console.log(birthDay); // => Mon Jan 15 2001 01:00:00 GMT+0200 (GMT+03:00)

// Data Formatted
let oToday = new Date(),							// Sun Jun 28 2020 12:51:35 GMT+0300 (GMT+03:00)
	oTodayTR = oToday.toLocaleDateString("tr-TR"),	// "28.06.2020"
	oTodayEN = oToday.toLocaleDateString("en-US");	// "6/28/2020"