// VERSION-DEPENDENT: allocUnsafe() that returns old bytes, Node.js 24.11.1+ (24.0 to 24.11.0 cleared them by mistake)

import { Buffer, isUtf8 } from "node:buffer";
import { spawnSync } from "node:child_process";

// Length: Characters and Bytes Are Different Counts
// NOTE: Content-Length, limits and offsets count bytes. length of a string counts UTF-16 units.
"für".length;              // => 3
Buffer.byteLength("für");  // => 4
"👍".length;               // => 2
Buffer.byteLength("👍");   // => 4

// Encodings: The Same Three Bytes, Written Differently
const oText = Buffer.from("ü?", "utf8");

oText.toString("hex");        // => c3bc3f
oText.toString("base64");     // => w7w/
oText.toString("base64url");  // => w7w_ (safe in URLs and file names, no padding)
oText.toString("latin1");     // => Ã¼? (the usual sign of UTF-8 read as Latin-1)

// Trap: Wrong Input Is Cut or Changed, Without an Error
Buffer.from("abxx01", "hex").toString("hex");      // => ab (the rest is lost at the first wrong character)
Buffer.from("S*Gk!", "base64").toString();         // => Hi (wrong characters are skipped)
Buffer.from("€", "latin1").toString("hex");        // => ac (one byte is left of the character U+20AC)
Buffer.from([256, -1, 3.7, "x"]).toString("hex");  // => 00ff0300

const isHex = (sText) => sText.length % 2 === 0 && /^[0-9a-f]*$/i.test(sText);

isHex("abxx01");  // => false

// Trap: Binary Data Does Not Survive as Text
// NOTE: Every invalid byte becomes the character U+FFFD, and the original is gone. Use base64 or hex for a picture
//       in JSON, or keep the bytes.
const oPicture = Buffer.from([0xff, 0xd8, 0xff]);

Buffer.from(oPicture.toString("utf8"), "utf8").equals(oPicture);      // => false
Buffer.from(oPicture.toString("base64"), "base64").equals(oPicture);  // => true

// Check: Refuse Text That Is Not UTF-8
isUtf8(oPicture);  // => false

function decodeStrictly(oBytes) {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(oBytes);
    } catch (oError) {
        return oError.name;
    }
}
decodeStrictly(oText);     // => ü?
decodeStrictly(oPicture);  // => TypeError

// NOTE: TextDecoder drops a byte order mark at the start of a file, toString() keeps it. JSON.parse fails with it.
const oFile = Buffer.from("\uFEFF{}");

oFile.toString().length;                 // => 3
new TextDecoder().decode(oFile).length;  // => 2

// Trap: A Character Cut in Half
// NOTE: Data from files and sockets arrives in chunks, and a chunk can end inside a character.
const aChunks = [Buffer.from("für").subarray(0, 2), Buffer.from("für").subarray(2)];

aChunks.map((oChunk) => oChunk.toString()).join("") === "f\uFFFD\uFFFDr";  // => true (two replacement characters)

// Join the Bytes First, or Let a Decoder Remember the Rest
// NOTE: For the same problem in a stream see NodeStreams.js.
Buffer.concat(aChunks).toString();  // => für

function decodeChunks(aParts) {
    const oDecoder = new TextDecoder();
    const aTexts = aParts.map((oPart) => oDecoder.decode(oPart, { stream: true }));
    return aTexts.join("") + oDecoder.decode();  // the last call shows U+FFFD for an incomplete rest
}
decodeChunks(aChunks);  // => für

// Trap: subarray and slice Share Memory
// NOTE: slice() of a Buffer is deprecated, because slice() of every other typed array makes a copy.
//       See ../02-Data-and-Collections/TypedArrays.js.
const oOriginal = Buffer.from("Anna");
oOriginal.subarray(0, 1)[0] = 0x45;  // the letter E

oOriginal.toString();  // => Enna

const aNumbers = new Uint8Array([1, 2]);
aNumbers.slice(0, 1)[0] = 9;

aNumbers[0];  // => 1

// Copy: Buffer.from(Buffer) Has Its Own Bytes, Buffer.from(ArrayBuffer) Does Not
const oCopy = Buffer.from(oOriginal);
oCopy[0] = 0x41;  // the letter A

oOriginal.toString();  // => Enna

const aShared = new Uint8Array([1, 2]);
Buffer.from(aShared.buffer)[0] = 9;

aShared[0];  // => 9

// Trap: A Small Part Keeps the Whole Buffer in Memory
// NOTE: Copy the part if you keep it for long, for example in a cache.
const oUpload = Buffer.alloc(10_000_000);
const oHeader = oUpload.subarray(0, 4);

oHeader.buffer.byteLength;                           // => 10000000
Buffer.from(oHeader).buffer.byteLength < 1_000_000;  // => true

// Pool: Small Buffers Are Parts of One Large Block
// NOTE: from(), concat() and allocUnsafe() cut small buffers out of a block, alloc() never does. So .buffer contains
//       foreign bytes. This matters for typed arrays and for messages: see WorkerThreads.js and SharedMemory.md.
const oSmall = Buffer.from([0, 0, 1, 2]);

oSmall.buffer.byteLength > 1000;    // => true
Buffer.alloc(4).buffer.byteLength;  // => 4

// Views: Always Pass Offset and Length
new DataView(oSmall.buffer, oSmall.byteOffset, oSmall.length).getUint32(0);  // => 258
new DataView(oSmall.buffer).byteLength === oSmall.length;                    // => false (it starts in foreign bytes)

// alloc Against allocUnsafe: Old Bytes Can Come Back
// NOTE: allocUnsafe() is faster because it does not clear the memory. Use it only if you overwrite every byte at once.
//       If only a part is filled and all is sent, the receiver sees what was there before.
// NOTE: The second process fills buffers with a marker, drops them and looks for the marker in new ones. The size is
//       above half of the pool, so every buffer gets its own memory.
function findOldBytes() {
    const isOld = (oBuffer) => oBuffer.includes("OLD-DATA");
    const oFound = { AllocUnsafe: false, Alloc: false };
    for (let iRound = 0; iRound < 10; iRound += 1) {
        for (let i = 0; i < 300; i += 1) {
            Buffer.allocUnsafe(40_000).fill("OLD-DATA");
        }
        globalThis.gc();
        for (let i = 0; i < 300; i += 1) {
            oFound.AllocUnsafe ||= isOld(Buffer.allocUnsafe(40_000));
            oFound.Alloc ||= isOld(Buffer.alloc(40_000));
        }
    }
    console.log(`allocUnsafe: ${oFound.AllocUnsafe}, alloc: ${oFound.Alloc}`);
}
spawnSync(process.execPath, ["--expose-gc", "--eval", `(${findOldBytes})()`], { encoding: "utf8" }).stdout.trim();
// => allocUnsafe: true, alloc: false

// Numbers: Both Sides Must Agree on the Byte Order
// NOTE: Network protocols use big-endian (BE), most processors little-endian (LE).
const oRecord = Buffer.alloc(8);
oRecord.writeUInt16BE(1, 0);
oRecord.writeInt16BE(-2, 2);
oRecord.writeFloatBE(0.1, 4);

oRecord.toString("hex");  // => 0001fffe3dcccccd
oRecord.readUInt16BE(0);  // => 1
oRecord.readUInt16LE(0);  // => 256 (the wrong order gives a wrong number, not an error)
oRecord.readUInt16BE(2);  // => 65534 (the wrong type, too)
oRecord.readFloatBE(4);   // => 0.10000000149011612 (32 bits hold fewer digits than a number)

// Numbers: The Methods Check the Range, the Index Does Not
function getCode(work) {
    try {
        return work();
    } catch (oError) {
        return oError.code;
    }
}
getCode(() => oRecord.writeUInt8(300, 0));  // => ERR_OUT_OF_RANGE
getCode(() => oRecord.readUInt32BE(6));     // => ERR_OUT_OF_RANGE

const oByte = Buffer.alloc(1);
oByte[0] = 300;
oByte[5] = 1;

[oByte[0], oByte[5]];  // => [44, undefined]

// Numbers: 64 Bits Need a BigInt
const oID = Buffer.alloc(8);
oID.writeBigUInt64BE(2n ** 60n);

oID.readBigUInt64BE();  // => 1152921504606846976n

// Compare: The Content, Not the Object
// NOTE: For passwords and tokens use timingSafeEqual(): see Passwords.js.
Buffer.from("a") === Buffer.from("a");               // => false
Buffer.from("a").equals(Buffer.from("a"));           // => true
Buffer.compare(Buffer.from("a"), Buffer.from("b"));  // => -1 (for sort)
