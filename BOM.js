// WINDOW
screen.width || window.innerWidth; // Screen | Window Width
screen.height || window.innerHeight; // Screen | Window Height

// SCREEN
window.open(); // Open a New Window
window.close(); // Close the Current Window

// LOCATION
location.href = "https://google.com.tr"; // Go To The Page

window.location.href; // "https://example.com/"
window.location.hostname; // "example.com"
window.location.pathname; // "/W3/Index.html"
window.location.protocol; // "https:"
window.location.port; // ""
window.location.assign("https://www.w3schools.com"); // Open Page in Current Page

// HISTORY
window.history.back(); // Go To The Previous Page
window.history.forward(); // Go To The Forward Page

// NAVIGATOR
navigator.cookieEnabled; // True
navigator.appName; // "Netscape"
navigator.appCodeName; // Mozilla
navigator.product; // "Gecko"
navigator.appVersion; // "5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0.3987.149 Safari/537.36"
navigator.userAgent; // "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0.3987.149 Safari/537.36"
navigator.platform; // "Win32"
navigator.language; // "en-US"
navigator.onLine; // true
navigator.javaEnabled(); // false

// NAVIGATOR Metot - Clipboard => Copy Text
const oButton = document.querySelector("button");
const oTextParagraph = document.querySelector("p");

oButton.addEventListener("click", () => {
	const sText = oTextParagraph.textContent;

	if (navigator.clipboard) {
		navigator.clipboard
			.writeText(sText)
			.then(oResult => {
				console.log(oResult);
			})
			.catch(oError => {
				console.log(oError);
			});
	}
});

// POPUP ALERT
window.alert("XJDOE"); // Popup Alert
window.alert("Hello\nHow are you?"); // Popup Alert w/ New Line

// POPUP ALERT w/ Return
let xResult = window.confirm("Are you Serhat"); // Yes or No Question Alert

xResult = window.prompt("Please Enter Your Name:", "Serhat Mercan"); // Input Alert w/ Hint

console.log(xResult);

// VARIABLE
if (window.iCount !== 0) {
	this.byId("Table").getBinding("items").refresh(true);
} else {
	window.iCount++;
}

// TIMING
// Create a Timer
const oTime = setTimeout(() => {
	alert("Hello");
}, 5000); // 5000 msec => 5 seconds 
// Stop a Time
clearTimeout(oTime);

// Create & Stop Current Time
// HTML = <p id="demo"/>
const oIntervalTime = setInterval(() => {
	document.getElementById("demo").innerHTML = new Date().toLocaleTimeString();
}, 1000);

clearInterval(oIntervalTime);