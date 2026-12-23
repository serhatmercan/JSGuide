// The Arguments Object
const calculateTotal = (...args) => args.reduce((iSum, iValue) => iSum + iValue, 0);

calculateTotal(5, 10, 15, 20); // => 50

// Call & Apply
const oPerson = {
  FullName(sCity, sCountry) {
    return `${this.FirstName} ${this.LastName}, ${sCity}, ${sCountry}`;
  }
};
const oPersonX = {
  FirstName: "John",
  LastName: "Doe",
};

oPerson.FullName.call(oPersonX, "İstanbul", "Turkey");    // => "John Doe, İstanbul, Turkey"
oPerson.FullName.apply(oPersonX, ["İstanbul", "Turkey"]); // => "John Doe, İstanbul, Turkey"

// Function Binding
const oUser = {
  Name: "John",
};

// NOTE: arrow functions have no own `this`, so .bind() cannot rebind it - use a regular function instead
function sayHello(sValue) {
  console.log(sValue + " " + this.Name);
}

sayHello.bind(oUser)("Hello"); // => Hello John

// Default Parameters
const getPersonInformations = (sFirstName, sLastName, sUserName = "JDOE") => console.log(`${sFirstName} ${sLastName} ${sUserName}`);
getPersonInformations("John", "Doe");             // => John Doe JDOE             
getPersonInformations("John", "Doe", "XJDOE");    // => John Doe XJDOE

// Rest Operator
const sumUp = (iValueI, iValueII, ...aNumbers) => aNumbers.reduce((iSum, iValue) => iSum + iValue, iValueI + iValueII);

sumUp(1, 2, 3, 4, 5, 6); // => 21

// Recursion
const powerOf = (x, n) => n === 1 ? x : x * powerOf(x, n - 1);

console.log(powerOf(2, 3)); // => 8

// Automatic Function
((x, y) => console.log(x * y))(5, 10); // => 50