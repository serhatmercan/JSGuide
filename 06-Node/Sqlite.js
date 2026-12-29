// VERSION-DEPENDENT: node:sqlite, release candidate (stability 1.2); boolean parameters, Node.js 24.21+

import { DatabaseSync } from "node:sqlite";
import { setTimeout as wait } from "node:timers/promises";

// Open: A Small Database in Memory
// NOTE: node:sqlite is a release candidate (stability 1.2). Node.js 26.11 renamed DatabaseSync to Database
//       and keeps the old name as a deprecated alias (DEP0210). Node.js 24 has only the old name.
// NOTE: STRICT makes SQLite check the type of every column. Without it, a type is only a preference (see below).
const oDatabase = new DatabaseSync(":memory:");
oDatabase.exec(`
    CREATE TABLE Products (
        ID    INTEGER PRIMARY KEY,
        Name  TEXT NOT NULL UNIQUE,
        Stock INTEGER NOT NULL CHECK (Stock >= 0)
    ) STRICT;
    CREATE TABLE Orders (
        ID        INTEGER PRIMARY KEY,
        ProductID INTEGER NOT NULL REFERENCES Products (ID),
        Amount    INTEGER NOT NULL
    ) STRICT;
`);

// Prepared Statements: Compile Once, Run Often
// NOTE: Values always go through placeholders, never into the SQL text: see Injection.js in 07-Security.
const oInsert = oDatabase.prepare("INSERT INTO Products (Name, Stock) VALUES (:Name, :Stock)");

oInsert.run({ Name: "Pen", Stock: 10 });  // => { changes: 1, lastInsertRowid: 1 }
oInsert.run({ Name: "Ink", Stock: 2 });   // => { changes: 1, lastInsertRowid: 2 }

// Read: One Row, All Rows, Row by Row
// NOTE: A row is an object without a prototype. The spread makes a usual object, for example to compare it in a test.
// NOTE: all() keeps the whole result in memory. iterate() reads on demand, so a loop can stop early.
const oFindProduct = oDatabase.prepare("SELECT Name, Stock FROM Products WHERE ID = ?");

({ ...oFindProduct.get(1) });  // => { Name: "Pen", Stock: 10 }
oFindProduct.get(99);          // => undefined
oDatabase.prepare("SELECT Name FROM Products ORDER BY Name").all().map((oRow) => oRow.Name);  // => ["Ink", "Pen"]

function findFirstBelow(iStock) {
    for (const oRow of oDatabase.prepare("SELECT Name, Stock FROM Products ORDER BY ID").iterate()) {
        if (oRow.Stock < iStock) {
            return oRow.Name;
        }
    }
    return null;
}
findFirstBelow(5);  // => Ink

// Constraints: The Database Refuses Wrong Data, Whatever the Code Forgot
// NOTE: For an error from SQLite, oError.code is always ERR_SQLITE_ERROR, and the number in errcode tells which rule
// failed. Other codes come from Node.js itself and have no errcode, see ERR_OUT_OF_RANGE below.
function getProblem(work) {
    try {
        return work();
    } catch (oError) {
        return `${oError.errcode ?? oError.code}: ${oError.message}`;
    }
}
getProblem(() => oInsert.run({ Name: "Pen", Stock: 1 }));      // => 2067: UNIQUE constraint failed: Products.Name
getProblem(() => oInsert.run({ Name: "Cap", Stock: -1 }));     // => 275: CHECK constraint failed: Stock >= 0
getProblem(() => oInsert.run({ Name: null, Stock: 1 }));       // => 1299: NOT NULL constraint failed: Products.Name
getProblem(() => oInsert.run({ Name: "Cap", Stock: "few" }));
// => 3091: cannot store TEXT value in INTEGER column Products.Stock

// NOTE: SQLite itself checks foreign keys only after PRAGMA foreign_keys = ON. node:sqlite switches it on.
getProblem(() => oDatabase.prepare("INSERT INTO Orders (ProductID, Amount) VALUES (?, ?)").run(99, 1));
// => 787: FOREIGN KEY constraint failed

// Transaction: Both Changes or None
// NOTE: An error in one statement undoes only this statement. The transaction stays open until your ROLLBACK.
//       Some errors (a full disk, for example) can end it by themselves, so check isTransaction first.
// NOTE: If several processes write to one file, use BEGIN IMMEDIATE and the option timeout. A transaction that reads
//       first and writes later can fail with "database is locked".
function runInTransaction(work) {
    oDatabase.exec("BEGIN");
    try {
        const xResult = work();
        oDatabase.exec("COMMIT");
        return xResult;
    } catch (oError) {
        if (oDatabase.isTransaction) {
            oDatabase.exec("ROLLBACK");
        }
        throw oError;
    }
}
function orderProduct(iProductID, iAmount) {
    return runInTransaction(() => {
        oDatabase.prepare("INSERT INTO Orders (ProductID, Amount) VALUES (?, ?)").run(iProductID, iAmount);
        oDatabase.prepare("UPDATE Products SET Stock = Stock - ? WHERE ID = ?").run(iAmount, iProductID);
        return "ordered";
    });
}
const countOrders = () => oDatabase.prepare("SELECT count(*) AS Orders FROM Orders").get().Orders;

getProblem(() => orderProduct(1, 4));   // => ordered
getProblem(() => orderProduct(1, 50));  // => 275: CHECK constraint failed: Stock >= 0
countOrders();                          // => 1 (the order for 50 is gone, too)

// Trap: await Inside a Transaction
// NOTE: A transaction belongs to the connection, not to your function. While A waits, B writes into the transaction
//       of A, and the ROLLBACK of A removes the row of B. Prepare everything first, then run the transaction without
//       await.
async function loseRow() {
    const oShared = new DatabaseSync(":memory:");
    oShared.exec("CREATE TABLE Notes (Author TEXT) STRICT");
    const oWrite = oShared.prepare("INSERT INTO Notes VALUES (?)");
    const importNotes = async () => {
        oShared.exec("BEGIN");
        oWrite.run("A");
        await wait(20);  // for example a request that fails
        oShared.exec("ROLLBACK");
    };
    const oImport = importNotes();
    const iChanges = oWrite.run("B").changes;
    await oImport;
    const iRows = oShared.prepare("SELECT count(*) AS Total FROM Notes").get().Total;
    oShared.close();
    return `B wrote ${iChanges} row, rows found later: ${iRows}`;
}
loseRow();  // => B wrote 1 row, rows found later: 0

// Types: What Arrives in the Database
// NOTE: SQLite has five types and none for boolean or date. A number is always REAL, a BigInt is INTEGER.
//       An INTEGER column turns 3.0 into 3 by itself, so you notice this only in other places.
// NOTE: Use null, not undefined: before Node.js 26.10 undefined throws, since then it is stored as NULL.
const getType = (xValue) => oDatabase.prepare("SELECT typeof(?) AS Type").get(xValue).Type;

[3, 3n, "3", true, null, new Uint8Array(2)].map(getType);
// => ["real", "integer", "text", "integer", "null", "blob"]

// Trap: A Number Compared with a TEXT Column
oDatabase.exec("CREATE TABLE Codes (Code TEXT); INSERT INTO Codes VALUES ('3');");
const oFindCode = oDatabase.prepare("SELECT count(*) AS Found FROM Codes WHERE Code = ?");

oFindCode.get(3).Found;    // => 0 (it looks for "3.0")
oFindCode.get("3").Found;  // => 1

// Trap: Without STRICT, an INTEGER Column Takes Any Text
oDatabase.exec("CREATE TABLE Loose (Stock INTEGER)");
oDatabase.prepare("INSERT INTO Loose VALUES (?)").run("few");

oDatabase.prepare("SELECT typeof(Stock) AS Type FROM Loose").get().Type;  // => text

// Trap: A Date as the First Argument Is Lost Without an Error
// NOTE: An object in the first place is read as named parameters. A date has no own keys, so the value stays NULL.
oDatabase.exec("CREATE TABLE Visits (VisitedAt TEXT)");
const oVisit = oDatabase.prepare("INSERT INTO Visits VALUES (?) RETURNING VisitedAt");

oVisit.get(new Date(0)).VisitedAt;                // => null
oVisit.get(new Date(0).toISOString()).VisitedAt;  // => 1970-01-01T00:00:00.000Z

// BigInt: An INTEGER Has 64 Bits, a Number Is Exact Only up to 2 ** 53 - 1
// NOTE: node:sqlite throws instead of rounding. The error comes when you read, long after the value was stored.
oDatabase.exec("CREATE TABLE Accounts (ID INTEGER) STRICT");
oDatabase.prepare("INSERT INTO Accounts VALUES (?)").run(2n ** 60n);
const oReadAccount = oDatabase.prepare("SELECT ID FROM Accounts");

getProblem(() => oReadAccount.get().ID);
// => ERR_OUT_OF_RANGE: Value is too large to be represented as a JavaScript number: 1152921504606846976

oReadAccount.setReadBigInts(true);  // from now on every INTEGER of this statement is a BigInt
oReadAccount.get().ID;              // => 1152921504606846976n

// Trap: Every Call Blocks the Thread
// NOTE: There is no async version. A slow query stops all requests of this process. Keep queries short with an index
//       and LIMIT, or run the slow ones in a worker thread with its own connection: see WorkerThreads.js.
const sSlowQuery = `
    WITH RECURSIVE Counter (N) AS (SELECT 1 UNION ALL SELECT N + 1 FROM Counter WHERE N < 300000)
    SELECT count(*) AS Rows FROM Counter`;

async function measureBlocking() {
    const oOwn = new DatabaseSync(":memory:");
    const fStart = performance.now();
    const oTimer = wait(1).then(() => performance.now() - fStart);
    oOwn.prepare(sSlowQuery).get();
    const fQuery = performance.now() - fStart;
    const fTimer = await oTimer;
    oOwn.close();
    return { WaitedForQuery: fTimer >= fQuery, TenTimesTooLate: fTimer > 10 };
}
measureBlocking();  // => { WaitedForQuery: true, TenTimesTooLate: true } (the timer was set to 1 ms)

// Close: Statements of a Closed Database Cannot Run
oDatabase.close();

getProblem(() => oInsert.run({ Name: "Cap", Stock: 1 }));  // => ERR_INVALID_STATE: statement has been finalized
