// Using w/out Parameters
const arrow = () => "Hello World!";
arrow(); // => "Hello World!"

// Using w/ Parameter
const arrowParameter = sText => `Hello ${sText}`;
arrowParameter("John"); // => "Hello John"

// Using w/ Parameters
const arrowParameters = (sTextI, sTextII) => `Hello ${sTextI} ${sTextII}`;
arrowParameters("John", "Doe"); // => "Hello John Doe"

// Loop => FOR - EACH - Arrow Function
const aData = [{ Name: "John" }, { Name: "Anna" }];

aData.forEach(({ Name }) => console.log(Name)); // => John Anna

// Return Array Object
const getObject = () => ({ ID: "", Name: "" });
getObject(); // => { ID: "", Name: "" }