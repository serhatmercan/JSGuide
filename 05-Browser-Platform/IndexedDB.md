# IndexedDB

Examples: [IndexedDB.js](IndexedDB.js)

## What it is

IndexedDB is a database in the browser, one set of databases per origin. A database has **stores**, a store holds
records under a key, and an **index** finds records by another field. All work happens in **transactions**: either
everything in one is saved or nothing.

The API is older than promises and works with events. Two small functions make it fit for `await`: one waits for a
request, the other for the end of a transaction.

## When to use it

| Data | Place |
|---|---|
| a few short settings | `localStorage`, see [Storage.js](Storage.js) |
| many records, search by a field, files, work without a network | IndexedDB |
| answers of the server, stored under their address | Cache API, see [ServiceWorker.md](ServiceWorker.md) |
| large files that change in parts | origin private file system |
| tokens and sessions | none of these, see [TokenStorage.md](../07-Security/TokenStorage.md) |
| data that must not get lost | the server. The browser holds a copy |

`localStorage` stores only text, about 5 MB, and stops the page while it reads and writes. IndexedDB works in the
background, also in workers. The choice between them is *team advice*.

## How it works

**"Saved" means `complete`.** The `success` event of a request says that the change is done *inside* the transaction.
An error in a later request, `abort()` or a full disk still takes it back. Tell the user "saved" after `complete`.

**A transaction ends by itself** when it has no open request and your code gives it no new one. While you wait for
`fetch()` or a timer it has nothing to do, so it is completed. The next request then throws a
`TransactionInactiveError`. The order that works:

1. load everything from outside
2. open the transaction, read and write, and wait only for its own requests
3. wait for `complete`

```js
const oPrice = await loadPrice();                                 // outside first
const oTransaction = oDB.transaction("Orders", "readwrite");
oTransaction.objectStore("Orders").put({ ID: 1, ...oPrice });
await waitForTransaction(oTransaction);                           // now it is saved
```

**Modes.** `readonly` transactions run side by side. `readwrite` transactions that share a store run one after the
other. A transaction reaches only the stores that you name when you open it.

**Errors go up** from the request to the transaction and cancel it. Only `preventDefault()` in the `error` listener of
the request lets the transaction go on. A `catch()` on your promise does not.

**Versions.** The structure changes only in the `upgradeneeded` event. `oldVersion` says where this user stands, so run
every step from there on. If a step throws, the database stays as it was.

**Several tabs.** An upgrade needs the database alone.

| Tab | Event | What to do |
|---|---|---|
| old | `versionchange` | close the connection, and say "Please reload the page" |
| new | `blocked`, if another tab does not close | say "Please close the other tabs"; the request goes on by itself |
| old page after the upgrade | `VersionError` when it opens the database | say "Please reload the page" |

**Keys** are numbers, dates, texts, binary data and arrays of them, sorted in this order. `true`, `null` and objects are
not keys. **Values** are copied as with `structuredClone()`: `Map`, `Date` and `File` stay, functions throw, classes are
lost. See [Cloning.md](../02-Data-and-Collections/Cloning.md).

**Room.** The limit is far above `localStorage`, and it belongs to the origin, not to one database. By default the data
is "best effort": when the disk is full, the browser deletes *all* data of the origins that were not used for the
longest time. `navigator.storage.persist()` asks for an exception. According to MDN, Safari also deletes data that
scripts have stored after seven days of browser use without a click or tap on your site, and private windows usually
lose it when they are closed.

## Trade-offs

- **Own functions or a library.** The two functions have about ten lines and no dependency. A library such as `idb`
  *(third-party)* wraps the complete API, including cursors. Take one if you use more than a handful of requests. It
  does not change the rules: a transaction also ends there during a `fetch()` *(team advice)*.
- **`getAll()` or a cursor.** `getAll()` needs one request for many records, but holds all of them in memory; give it a
  limit. A cursor holds one record and needs a request for each. Take it to stop early, or to change records.
- **Index.** It makes a search fast, and every write slower. A record without the field is not in the index.
- **`durability`.** `"strict"` waits for the disk, `"relaxed"` only for the operating system. It is only a wish.
- **Large values.** A read always gives the complete record. Put a picture and the data for the list into two stores.

## Common mistakes

- **No `versionchange` listener.** One forgotten tab with an open connection blocks the next upgrade in all other tabs,
  and the new page waits without an error.
- **A connection used after `close()`**, for example after `versionchange`. `transaction()` throws an
  `InvalidStateError`. Open it again, or ask for a reload.
- **An old upgrade step changed.** Users who have done it do not run it again. Add a new step.
- **`await fetch()` in `upgradeneeded`.** The upgrade ends before the answer arrives.
- **`add()` for data that may exist.** It fails with a `ConstraintError` and cancels everything. `put()` replaces.
- **Only `oRequest.onerror` for a full disk.** Chrome and Edge 159 report `success` for the request and the
  `QuotaExceededError` only in the `abort` event of the transaction; Firefox 162 reports it at the request. After that,
  the next `put()` in Firefox throws an `InvalidStateError` once, and the one after it works (own test with a small
  limit).
- **`instanceof QuotaExceededError`.** The class does not exist in Firefox 162. Compare `oError.name`.
- **Trusted because it is local.** The user and every script of the origin can change the data. Check it when you read
  it, and write it into the page with `textContent`.

## Version

- IndexedDB with `getAll()` and compound keys is widely available since 2024-03-20, `estimate()` and `persist()` since
  2026-03-18. The option `durability` came to Firefox last, with version 126.
- `getAllRecords()` gives keys and values in one request and can go backwards: Chrome 141, Firefox 153, Safari 27.3
  (read 2026-12-29).

## Sources

- W3C: [Indexed Database API](https://w3c.github.io/IndexedDB/) (life of a transaction, order of keys, upgrade)
- MDN: [Using IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB),
  [`IDBTransaction`](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction),
  [`durability`](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability),
  [`versionchange`](https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event),
  [`blocked`](https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event),
  [Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria),
  [`persist()`](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)

## Related files

- [Storage.js](Storage.js): `localStorage`, cookies and the first steps with events
- [ServiceWorker.md](ServiceWorker.md): the Cache API, and work without a network
- [Cloning.md](../02-Data-and-Collections/Cloning.md): what a copy keeps
- [TokenStorage.md](../07-Security/TokenStorage.md): what must not be stored in the page
- [Sqlite.js](../06-Node/Sqlite.js): a database in Node.js
