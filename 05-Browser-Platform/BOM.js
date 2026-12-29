// SCREEN & WINDOW Size
// NOTE: screen is the whole display, window.inner* is the area of the page. For a layout only the area of the page
// counts.
const iScreenWidth = screen.width; // => e.g. 1920
const iScreenHeight = screen.height; // => e.g. 1080
const iWindowWidth = window.innerWidth; // => e.g. 1280
const iWindowHeight = window.innerHeight; // => e.g. 720

// WINDOW
// NOTE: The functions of this file that open, close or leave a page, or open a dialog, do nothing until you call them.
// NOTE: Without a click of the user, the pop-up blocker can stop open(). Then the result is null.
const openWindow = () => window.open("https://example.com"); // Open a New Window

// NOTE: close() is for windows that a script has opened. In other windows the browser usually ignores it.
const closeWindow = () => window.close(); // Close the Current Window

// LOCATION
// NOTE: With an address from outside, check it first: ./UrlValidation.js in 07-Security.
const goToPage = () => { location.href = "https://example.com"; }; // Go To The Page
const assignPage = () => window.location.assign("https://example.com"); // Open Page in Current Page

const sCurrentHref = window.location.href; // => e.g. "https://example.com/Index.html?param=value"
const sCurrentHostname = window.location.hostname; // => e.g. "example.com"
const sCurrentPathname = window.location.pathname; // => e.g. "/Index.html"
const sCurrentProtocol = window.location.protocol; // => e.g. "https:"
const sCurrentPort = window.location.port; // => e.g. "" (empty for the default port)

// HISTORY
// More: ./Navigation.js, also for a page that changes its view without loading
const goBack = () => window.history.back(); // Go To The Previous Page
const goForward = () => window.history.forward(); // Go To The Forward Page

// NAVIGATOR
const bCookieEnabled = navigator.cookieEnabled; // => e.g. true
const sLanguage = navigator.language; // => e.g. "en-US"
const bOnline = navigator.onLine; // => e.g. true (a network is there, the internet may still be out of reach)

// NAVIGATOR Legacy
// NOTE: Kept for old code. The first three and javaEnabled() are the same in every browser, and the others do not tell
// reliably which browser it is. Test for the feature instead.
const sAppName = navigator.appName; // => "Netscape"
const sAppCodeName = navigator.appCodeName; // => "Mozilla"
const sProduct = navigator.product; // => "Gecko"
const bJavaEnabled = navigator.javaEnabled(); // => false
const sAppVersion = navigator.appVersion; // => e.g. "5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ..."
const sUserAgent = navigator.userAgent; // => e.g. "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ..."
const sPlatform = navigator.platform; // => e.g. "Win32"

const bClipboard = "clipboard" in navigator; // => e.g. true (test for the feature)

// NAVIGATOR Method - Clipboard => Copy Text
// <button>Copy</button><p>Text to copy</p>
// NOTE: Reading, pictures and the rules of each browser: ./Files.js.
// NOTE: navigator.clipboard exists only on HTTPS and localhost. Without a click or a permission, writeText() can reject
// with a NotAllowedError. Its promise has no value.
const copyText = async (sText) => {
	try {
		await navigator.clipboard.writeText(sText);
		console.log("Copied");
	} catch (oError) {
		console.log(`Not copied: ${oError.name}`);
	}
};

const oButton = document.querySelector("button");
const oTextParagraph = document.querySelector("p");

oButton?.addEventListener("click", () => copyText(oTextParagraph?.textContent ?? ""));

// POPUP
// NOTE: alert, confirm and prompt block the page until the user answers. A <dialog> element does not:
// ./UIPrimitives.js.
const showAlert = () => window.alert("Hello\nHow are you?"); // Popup Alert w/ New Line
const askYesOrNo = () => window.confirm("Are you John"); // Yes or No Question Alert: true or false
const askName = () => window.prompt("Please Enter Your Name:", "John Doe"); // Input Alert w/ Hint, null after Cancel

// VARIABLE
// NOTE: Every script of the page can read and change it. It is gone after a reload.
window.iCount = (window.iCount ?? -1) + 1;
window.iCount; // => 0

// TIMING
// More: ./Time.js in 04-Async-and-Concurrency
// Create a Timer
const oTimeoutID = setTimeout(() => console.log("Never shown"), 5000); // 5000 msec => 5 seconds
// Stop the Timer Before It Runs
clearTimeout(oTimeoutID);

// Create a Timer That Runs
setTimeout(() => console.log("Hello"), 100); // => Hello

// Show the Current Time & Stop After 3 Seconds
// <p id="demo"></p>
const oIntervalID = setInterval(() => {
	const oDemo = document.getElementById("demo");
	if (oDemo) oDemo.textContent = new Date().toLocaleTimeString(); // NOTE: `?.` cannot be used as an assignment target
}, 1000);

setTimeout(() => clearInterval(oIntervalID), 3500);
