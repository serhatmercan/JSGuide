// VERSION-DEPENDENT: resizable ArrayBuffer, ES2024, Baseline newly available (2024-07-09); Float16Array, ES2025, Baseline newly available (2025-04-04)

function getErrorName(run) {
    try {
        run();
        return "no error";
    } catch (oError) {
        return oError.name;
    }
}

// Buffer and View: The Memory and a Way to Read It
// NOTE: An ArrayBuffer has only bytes. A view gives them a type. Several views can show the same bytes.
const oMemory = new ArrayBuffer(8);
const aBytes = new Uint8Array(oMemory);
const aNumbers = new Uint32Array(oMemory);
[oMemory.byteLength, aBytes.length, aNumbers.length];  // => [8, 8, 2]

aNumbers[0] = 0xffffffff;
Array.from(aBytes);  // => [255, 255, 255, 255, 0, 0, 0, 0]

// Not an Array: Fixed Length, Only Numbers, Filled w/ 0
const aSamples = new Int16Array(3);
Array.from(aSamples);     // => [0, 0, 0]
Array.isArray(aSamples);  // => false
typeof aSamples.push;     // => undefined
aSamples[5] = 7;                  // no error, and nothing is stored
aSamples[5];  // => undefined
aSamples[0] = "text";             // NaN becomes 0
aSamples[0];  // => 0

// NOTE: map() gives the same type again, so texts and fractions are lost. Array.from() gives a normal array.
Array.from(Uint8Array.of(1, 2).map(iByte => iByte / 2));  // => [0, 1]
Array.from(Uint8Array.of(1, 2), iByte => iByte / 2);      // => [0.5, 1]

// Sort: As Numbers, Not as Text
Array.from(Uint8Array.of(10, 9, 1).sort());  // => [1, 9, 10]
[10, 9, 1].sort();                           // => [1, 10, 9]

// Overflow: The Highest Bits Are Cut, w/out an Error
Array.from(Uint8Array.of(255, 256, -1, 3.9));  // => [255, 0, 255, 3]
Array.from(Int8Array.of(127, 128));            // => [127, -128]

// Clamped: The Value Stops at 0 and 255, and Is Rounded
// NOTE: Made for pixels. Exactly half goes to the even number.
Array.from(Uint8ClampedArray.of(255, 256, -1, 3.9));  // => [255, 255, 0, 4]
Array.from(Uint8ClampedArray.of(0.5, 1.5, 2.5));      // => [0, 2, 2]

// Precision: Float32 Has Fewer Digits
Float32Array.of(0.1)[0] === 0.1;               // => false
Float32Array.of(0.1)[0] === Math.fround(0.1);  // => true

// BigInt Views: 64 Bit Integers
BigUint64Array.of(2n ** 64n - 1n)[0];      // => 18446744073709551615n
getErrorName(() => BigUint64Array.of(1));  // => TypeError (a number is not a bigint)

// subarray() Shares, slice() Copies
// NOTE: slice() of a Buffer in Node.js shares too, see ../06-Node/Buffers.js.
const aOriginal = Uint8Array.of(1, 2, 3, 4);
const aShared = aOriginal.subarray(1, 3);
const aCopy = aOriginal.slice(1, 3);
aOriginal[1] = 99;
Array.from(aShared);        // => [99, 3]
Array.from(aCopy);          // => [2, 3]
aShared.buffer.byteLength;  // => 4 (the small view keeps the whole memory)
aShared.byteOffset;         // => 1

// Trap: buffer Is the Whole Memory, Not the Part
Array.from(new Uint8Array(aShared.buffer));                                          // => [1, 99, 3, 4]
Array.from(new Uint8Array(aShared.buffer, aShared.byteOffset, aShared.byteLength));  // => [99, 3]

// Trap: Another Typed Array Is Copied, a Buffer Is Shared
new Uint8Array(aOriginal).buffer === aOriginal.buffer;         // => false
new Uint8Array(aOriginal.buffer).buffer === aOriginal.buffer;  // => true

// Position: A Multiple of the Size of One Value
getErrorName(() => new Uint32Array(new ArrayBuffer(8), 1));  // => RangeError
getErrorName(() => new Uint32Array(new ArrayBuffer(7)));     // => RangeError

// DataView: Any Position, Any Type, a Known Byte Order
// NOTE: W/out the last argument DataView writes the highest byte first (big-endian), as most network formats do.
//       A typed array uses the order of the computer, so use DataView for files and protocols.
const oView = new DataView(new ArrayBuffer(4));
const listBytes = () => Array.from(new Uint8Array(oView.buffer));
oView.setUint16(1, 0x0102);
listBytes();  // => [0, 1, 2, 0]
oView.setUint16(1, 0x0102, true);
listBytes();               // => [0, 2, 1, 0]
oView.getUint16(1);        // => 513 (read in the wrong order)
oView.getUint16(1, true);  // => 258

// DataView: Write and Read a Record
function writeRecord({ ID: iID, Price: fPrice }) {
    const oRecord = new DataView(new ArrayBuffer(12));
    oRecord.setUint32(0, iID);
    oRecord.setFloat64(4, fPrice);
    return oRecord.buffer;
}

function readRecord(oBuffer) {
    const oRecord = new DataView(oBuffer);
    return { ID: oRecord.getUint32(0), Price: oRecord.getFloat64(4) };
}
readRecord(writeRecord({ ID: 7, Price: 9.99 }));     // => { ID: 7, Price: 9.99 }
getErrorName(() => readRecord(new ArrayBuffer(8)));  // => RangeError (too short)

// Resizable Buffer: A View w/out a Length Grows Too
const oGrowing = new ArrayBuffer(4, { maxByteLength: 8 });
const aTracking = new Uint8Array(oGrowing);
const aFixed = new Uint8Array(oGrowing, 0, 4);
oGrowing.resize(8);
[aTracking.length, aFixed.length];  // => [8, 4]
oGrowing.resize(2);
[aTracking.length, aFixed.length];  // => [2, 0] (the fixed view no longer fits)
oGrowing.resize(4);
[aTracking.length, aFixed.length];                 // => [4, 4] (and it comes back)
getErrorName(() => oGrowing.resize(9));            // => RangeError (more than maxByteLength)
getErrorName(() => new ArrayBuffer(4).resize(8));  // => TypeError (not resizable)

// Transfer: A New Owner, the Old Buffer Is Empty
// NOTE: A buffer for a worker is moved in the same way, see ../04-Async-and-Concurrency/SharedMemory.js.
const oOldBuffer = Uint8Array.of(1, 2, 3).buffer;
const aOldView = new Uint8Array(oOldBuffer);
const oNewBuffer = oOldBuffer.transfer(5);
Array.from(new Uint8Array(oNewBuffer));        // => [1, 2, 3, 0, 0]
[oOldBuffer.detached, oOldBuffer.byteLength];  // => [true, 0]
aOldView[0];                                   // => undefined
getErrorName(() => oOldBuffer.slice(0));       // => TypeError
getErrorName(() => aOldView.fill(0));          // => TypeError

// Float16Array: Two Bytes per Number, About Three Digits
Float16Array.BYTES_PER_ELEMENT;             // => 2
Float16Array.of(3.14159)[0];                // => 3.140625
Array.from(Float16Array.of(65504, 70000));  // => [65504, Infinity] (65504 is the largest value)
Float16Array.of(2049)[0];                   // => 2048 (whole numbers are safe up to 2048)

// Compare: Value by Value
// NOTE: === compares the two objects. In Node.js, Buffer has equals(), see ../06-Node/Buffers.js.
function isSameContent(aFirst, aSecond) {
    return aFirst.length === aSecond.length && aFirst.every((xValue, i) => xValue === aSecond[i]);
}
isSameContent(Uint8Array.of(1, 2), Uint8Array.of(1, 2));  // => true

// Join Two Lists: set() w/ a Position
const aJoined = new Uint8Array(4);
aJoined.set([1, 2]);
aJoined.set([3, 4], 2);
Array.from(aJoined);  // => [1, 2, 3, 4]

// Base64: toBase64() and fromBase64() of Uint8Array
// NOTE: ES2026, Baseline newly available (2025-09-05), Node.js 26 but not 24, so only named here. In Node.js 24
//       Buffer does the same, see ../06-Node/Buffers.js.
