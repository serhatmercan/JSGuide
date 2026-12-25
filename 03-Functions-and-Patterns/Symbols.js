// Library Land
// Create a Symbol
const UID = Symbol('uid');

const oUser = {
    [UID]: 'PI',
    Name: 'John',
    Age: 30
};

// Change the Symbol Value
oUser[UID] = 'PII';
oUser[UID]; // => PII
Object.keys(oUser).join(', '); // => Name, Age (a symbol is not listed)

// Show Symbol
console.log(oUser); // => { Name: 'John', Age: 30, Symbol(uid): 'PII' }