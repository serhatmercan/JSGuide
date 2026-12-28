// More: ./EventModel.js for the order of listeners, delegation and the options
// <button>Click</button>
// Reach Button
const oButton = document.querySelector("button");

// Function
const onClickButton = oEvent => console.log(oEvent.type);

// Add Event to Button - I
oButton.addEventListener("click", onClickButton);
oButton.click(); // => click

// Remove Event from Button
// NOTE: It needs the same function and the same capture value as addEventListener(), otherwise nothing is removed and
// there is no error. once and passive do not matter.
oButton.removeEventListener("click", oEvent => console.log(oEvent.type)); // Another Function
oButton.removeEventListener("click", onClickButton, true);                // Another capture Value
oButton.click(); // => click

oButton.removeEventListener("click", onClickButton);
oButton.click(); // => undefined (nothing is printed)

// Add Event to Button - II
// NOTE: The property holds one function only. The second one replaces the first.
oButton.onclick = () => console.log("First");
oButton.onclick = () => console.log("Second");
oButton.click(); // => Second
oButton.onclick = null;

// Add Anonymous Function to Button
// NOTE: Nobody can remove it with removeEventListener(). When that matters: ./MemoryLeaks.js in
// 08-Performance-and-Memory.
oButton.addEventListener("click", oEvent => console.log(oEvent.target.tagName));
oButton.click(); // => BUTTON

// Window Event
const onWindowClick = () => console.count("clicked");

const addWindowClick = () => window.addEventListener("click", onWindowClick);

const removeWindowClick = () => window.removeEventListener("click", onWindowClick);

addWindowClick();
oButton.click(); // => BUTTON clicked: 1 (the click also reaches the window)
removeWindowClick();
oButton.click(); // => BUTTON
