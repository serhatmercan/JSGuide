// Required HTML
/*
<div><div id="Item"></div></div>
<p id="Element" class="intro">Intro</p>
<form name="Form"><input name="Email"></form>
<button id="Button">Say Hello</button>
<div id="Div">
  <p id="Demo">Demo Paragraph</p>
</div>
<ul id="List"></ul>
*/

// Call Parent
const oItem = document.getElementById("Item");

// NOTE: optional chaining (?.) cannot be used as an assignment target (SyntaxError).
// Guard first, then assign.
if (oItem?.parentElement) {
  oItem.parentElement.style.width = "100%";
}

// Find HTML Elements
document.getElementById("Element");           // => <p id="Element" class="intro">Intro</p> (ID)
document.getElementsByTagName("p")[0];        // => <p id="Element" class="intro">Intro</p> (Tag)
document.getElementsByClassName("intro")[0];  // => <p id="Element" class="intro">Intro</p> (Class)
document.querySelectorAll("p.intro")[0];      // => <p id="Element" class="intro">Intro</p> (Tag & Class)
document.forms["Form"][0];                    // => <input name="Email"> (the first field of the form)

// Changing HTML Style
// NOTE: `?.` can only be used to READ safely, never as an assignment target - guard first instead.
const oDemoEl = document.getElementById("Demo");
if (oDemoEl) {
  oDemoEl.style.display = "none";            // Hide Element
  oDemoEl.style.color = "blue";              // Change Element Text Color
  oDemoEl.style.backgroundColor = "#1ec5e5"; // Change Element Text Background Color
}

// HTML Events: click - change - focus - mouseover - mouseout - mousedown - mouseup - mousemove
// More: ./EventModel.js, also for one listener instead of one per row
// Click - 1
document.getElementById("Demo")?.addEventListener("click", () => {
  alert("Hello World!");
});
// Click - 2
document.getElementById("Button").addEventListener("click", sayHello);

function sayHello() {
  alert("Hello World!");
}

// Nodes
// More: ./DOMUpdates.js, also templates, copies, moves and lists that keep focus and input
const oParagraph = document.createElement("p");
const oNode = document.createTextNode("This is a new paragraph");
const oChild = document.getElementById("Demo");
// NOTE: let, because it is set to null below. With const that is a TypeError
let oParent = document.getElementById("Div");

oParagraph.appendChild(oNode);            // Creating a New Nodes
oParent.appendChild(oParagraph);          // Add Node To Division Ending
oParent.insertBefore(oParagraph, oChild); // Add Node To Insert Before Child
oParent.replaceChild(oParagraph, oChild); // Replace Place Children
oParent.textContent.trim();               // => This is a new paragraph
oParent.remove();                         // Remove Node From Page
oParent.removeChild(oParagraph);          // Remove Node From Parent (oChild is no longer a child after replaceChild())

document.body.insertAdjacentElement("afterbegin", oParent); // Add Item to Body
document.body.removeChild(oParent);                         // Remove Item From Body
oParent.remove();                                           // Remove Item From Body
oParent = null;                                             // Clear Item

// Collection: getElementsByTagName() returns an HTMLCollection - it has NO forEach, convert it first
const aCollections = document.getElementsByTagName("p");

Array.from(aCollections).forEach(oCollection => {
  oCollection.style.color = "red";
});

// Nodes List: querySelectorAll() returns a NodeList, which DOES support forEach directly
const aNodes = document.querySelectorAll("p");

aNodes.forEach(oNode => {
  oNode.style.color = "red";
});

// Create Element in HTML
// <ul id="List"></ul>

const aData = [
  { id: "X", title: "First Movie", rating: 4, URL: "https://example.com/first.jpg" },
  { id: "Y", title: "Second Movie", rating: 5, URL: "https://example.com/second.jpg" }
];

const createElement = (oData) => {
  const oNewElement = document.createElement("li");
  const oImageBox = document.createElement("div");
  const oImage = document.createElement("img");
  const oInfoBox = document.createElement("div");
  const oTitle = document.createElement("h2");
  const oRating = document.createElement("p");
  const oDeleteButton = document.createElement("button");

  // NOTE: textContent shows data as plain text - innerHTML would run markup that the data contains (XSS)
  oNewElement.className = "movie-element";
  oImageBox.className = "movie-element__image";
  oImage.src = oData.URL;
  oImage.alt = oData.title;
  oInfoBox.className = "movie-element__info";
  oTitle.textContent = oData.title;
  oRating.textContent = `${oData.rating}/5 stars`;

  oDeleteButton.type = "button";
  oDeleteButton.textContent = `Delete ${oData.title}`;

  oImageBox.append(oImage);
  oInfoBox.append(oTitle, oRating, oDeleteButton);
  oNewElement.append(oImageBox, oInfoBox);

  // NOTE: Use a button for an action. A click listener on the <li> does not work with the keyboard.
  oDeleteButton.addEventListener("click", deleteElement.bind(null, oData.id));
  document.getElementById("List").append(oNewElement);
};

// Delete Element in HTML
const deleteElement = (sID) => {
  const iDataIndex = aData.findIndex(oData => oData.id === sID); // NOTE: property is `id`, not `sID`

  if (iDataIndex === -1) return; // NOTE: splice(-1, 1) would remove the last item

  aData.splice(iDataIndex, 1); // NOTE: splice() takes an index, not the id itself
  document.getElementById("List")?.children[iDataIndex]?.remove();
};

// Create Elements
aData.forEach(oData => createElement(oData));

// Delete Element
deleteElement("X");
document.querySelector("#List h2").textContent; // => Second Movie
document.querySelectorAll("#List li").length;   // => 1

// HTML DOM Audio Object
const addAudio = (sURL) => {
  const oAudio = document.createElement("audio");
  const oSource = document.createElement("source");

  oSource.type = "audio/mpeg";
  oSource.src = sURL;

  oAudio.appendChild(oSource);
  oAudio.controls = true;

  document.body.append(oAudio);
};

addAudio("https://example.com/record.mp3");
