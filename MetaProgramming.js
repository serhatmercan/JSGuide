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

// Iterator
const oPeople = {
    CurrentPerson: 0,
    Persons: ['John', 'Anna', 'Oliver'],
    next() {
        if (this.CurrentPerson >= this.Persons.length) {
            return { value: undefined, done: true };
        }

        const oValue = {
            value: this.Persons[this.CurrentPerson],
            done: false
        };

        this.CurrentPerson++;

        return oValue;
    },
    [Symbol.iterator]() {
        return {
            next: this.next.bind(this)
        };
    }
};

for (const sPerson of oPeople) {
    console.log(sPerson);
}

// Show Symbol
console.log(oUser);