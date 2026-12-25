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

// Iterator
// NOTE: the position belongs to the iterator - when it was kept in the object, a second for...of found nothing
const oPeople = {
    Persons: ['John', 'Anna', 'Oliver'],
    [Symbol.iterator]() {
        let iCurrentPerson = 0;

        return {
            next: () => {
                if (iCurrentPerson >= this.Persons.length) {
                    return { value: undefined, done: true };
                }

                const oValue = {
                    value: this.Persons[iCurrentPerson],
                    done: false
                };

                iCurrentPerson++;

                return oValue;
            }
        };
    }
};

for (const sPerson of oPeople) {
    console.log(sPerson); // => John, Anna, Oliver
}

// Second Loop: A New Iterator Starts At The First Person
[...oPeople].length; // => 3

// Show Symbol
console.log(oUser); // => { Name: 'John', Age: 30, Symbol(uid): 'PII' }