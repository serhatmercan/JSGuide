// jQuery
// Import HTML Page
// NOTE: Use 3.5.0 or later. Up to 3.4.1, html() and similar methods rewrote the markup with a regular expression, and
// that could turn harmless text into code (XSS).
/*
<head>
	<script src="https://ajax.googleapis.com/ajax/libs/jquery/3.7.1/jquery.min.js"></script>
</head>
<body>
	<div id="Div">
		<p id="Demo" class="Intro">Demo Paragraph</p>
	</div>
</body>
*/
// Finding HTML Element(s);
const oDemo = $("#Demo");				// by ID
const aParagraphs = $("p");				// by Tag Name
const oClass = $(".Intro");				// by Class Name
const oClassParagraphs = $("p.Intro");	// by CSS Selectors

// Text Content
oDemo.text();			// => Demo Paragraph
oDemo.text("John");		// SET

// HTML Content
// NOTE: html() runs markup. For data from a server or a user take text(): ./XSS.md in 07-Security.
const oDiv = $("#Div");

oDiv.html();						// => <p id="Demo" class="Intro">John</p>
oDiv.html("<p>Hello World!</p>");	// SET

// CSS: HTML Elements
oDemo.hide();					// Hiding
oDemo.show();					// Showing
oDemo.css("font-size","35px");	// Styling

// DOM
// NOTE: html() above replaced the content of oDiv - add oDemo again, an element outside the page has no parent
oDiv.append(oDemo);					// Adding Elements
oDemo.parent();						// Get Parent Element
oDemo.parent().prop("nodeName");	// => "DIV" (Parent Element Name)
oDemo.remove();						// Removing Elements

// AJAX
// NOTE: dataType asks for JSON and parses the answer. contentType describes a body, so a GET request needs none.
// NOTE: The path is a placeholder. Without that service on your server, the error function runs.
const loadItems = () => $.ajax({
	cache: false,	// Adds "_=<time>" to the URL, So the Browser Does Not Take an Old Answer
	type: "GET",
	url: "/api/items",
	dataType: "json",
	success: (aItems) => {
		console.log(aItems);
	},
	error: (oXHR) => {
		// NOTE: status is 0 when there is no answer. responseJSON is there only when the error answer is JSON.
		console.error(oXHR.status, oXHR.responseJSON?.message ?? oXHR.statusText);
	}
});
