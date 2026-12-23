// Call Parent
const oItem = this.byId("Item").getDomRef(); // => this.document.getElementById("Item").

// NOTE: optional chaining (?.) cannot be used as an assignment target (SyntaxError).
// Guard first, then assign.
if (oItem?.parentElement) {
  oItem.parentElement.style.width = "100%";
}

// Find HTML Elements
document.getElementById("Element");           // Find Element w/ ID	          => ID     = "Element"
document.getElementsByTagName("p")[0];        // Find Element w/ Tag          => Tag    =	<p>
document.getElementsByClassName("intro")[0];  // Find Element w/ Class	      => Class  =	intro
document.querySelectorAll("p.intro")[0];      // Find Element w/ Tag & Class	=> Tag		=	<p>		      Class =	intro
document.forms["Form"][0];                    // Find Element w/ Form			    => Form	  =	Form

// Changing HTML Style
/*
<div id="Div"> 
  <p id="Demo">Demo Paragraph</p>
</div>
*/

// NOTE: `?.` can only be used to READ safely, never as an assignment target - guard first instead.
const oDemoEl = this.document.getElementById("Demo");
if (oDemoEl) {
  oDemoEl.style.display = "none";            // Hide Element (fixed typo: dispaly -> display)
  oDemoEl.style.color = "blue";              // Change Element Text Color
  oDemoEl.style.backgroundColor = "#1ec5e5"; // Change Element Text Background Color
}

// HTML Events: click - change - focus - mouseover - mouseout - mousedown - mouseup - mousemove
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
const oParagraph = document.createElement("p");
const oNode = document.createTextNode("This is a new paragraph");
const oChild = document.getElementById("Demo");
let oParent = document.getElementById("Div"); // let: reassigned to null below, const would throw "Assignment to constant variable"

oParagraph.appendChild(oNode);            // Creating a New Nodes
oParent.appendChild(oParagraph);          // Add Node To Division Ending
oParent.insertBefore(oParagraph, oChild); // Add Node To Insert Before Child
oParent.replaceChild(oParagraph, oChild); // Replace Place Children
oParent.remove();                         // Remove Node From Page
oParent.removeChild(oParagraph);          // Remove Node From Parent (NOTE: oChild is no longer a child, replaceChild() removed it)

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
// <ul id="List"></ul>;

const aData = [
  { id: "X", title: "First Movie", rating: 4, URL: "https://example.com/first.jpg" },
  { id: "Y", title: "Second Movie", rating: 5, URL: "https://example.com/second.jpg" }
];

// eslint-disable-next-line no-unused-vars
const createElement = (oData) => {
  const oNewElement = document.createElement("li");
  const oImageBox = document.createElement("div");
  const oImage = document.createElement("img");
  const oInfoBox = document.createElement("div");
  const oTitle = document.createElement("h2");
  const oRating = document.createElement("p");

  // NOTE: textContent shows data as plain text - innerHTML would run markup that the data contains (XSS)
  oNewElement.className = "movie-element";
  oImageBox.className = "movie-element__image";
  oImage.src = oData.URL;
  oImage.alt = oData.title;
  oInfoBox.className = "movie-element__info";
  oTitle.textContent = oData.title;
  oRating.textContent = `${oData.rating}/5 stars`;

  oImageBox.append(oImage);
  oInfoBox.append(oTitle, oRating);
  oNewElement.append(oImageBox, oInfoBox);

  oNewElement.addEventListener("click", deleteElement.bind(null, oData.id));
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

// HTML DOM Audio Object
const onRecord = (oEvent) => {
  const oParent = oEvent?.getSource()?.getParent();
  const oContext = oParent?.getParent()?.getBindingContext()?.getObject();
  const oAudio = document.createElement("audio");
  const oSource = document.createElement("source");

  // NOTE: `?.` cannot be used as an assignment target (SyntaxError) - assign directly, elements exist here
  oSource.type = "audio/mpeg";
  oSource.src = oContext?.CallRecUrl;

  oAudio.appendChild(oSource);
  oAudio.controls = true;

  if (!oParent || !oAudio) return;

  oParent?.addItem(new HTML().setDOMContent(oAudio));
};