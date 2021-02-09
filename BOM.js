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
const button = document.querySelector("button");
const textParagraph = document.querySelector("p");

button.addEventListener("click", () => {
	const text = textParagraph.textContent;
	if (navigator.clipboard) {
		navigator.clipboard
			.writeText(text)
			.then(result => {
				console.log(result);
			})
			.catch(error => {
				console.log(error);
			});
	}
});

// POPUP ALERT
window.alert("XJDOE"); // Popup Alert
window.alert("Hello\nHow are you?"); // Popup Alert w/ New Line
var result = window.confirm("Are you Serhat"); // Yes or No Question Alert
result = window.prompt("Please Enter Your Name:", "Serhat Mercan"); // Input Alert w/ Hint
console.log(result);

// TIMING
// Create a Timer
var time = setTimeout(function fnHello() {
	alert("Hello");
}, 5000); // 5000 msec => 5 seconds 
// Stop a Time
clearTimeout(time);

// Create & Stop Current Time
// HTML = <p id="demo"/>
time = setInterval(function fnTime() {
	var date = new Date();
	document.getElementById("demo").innerHTML = date.toLocaleTimeString();
}, 1000);

clearInterval(time);