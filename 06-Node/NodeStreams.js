import { once } from "node:events";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable, Transform, Writable } from "node:stream";
import { text } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import { setTimeout as wait } from "node:timers/promises";
import { createGunzip, createGzip } from "node:zlib";

// Helper: Work in a New Temporary Folder and Remove It Afterwards
async function withFolder(work) {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "guide-"));
    try {
        return await work(sFolder);
    } finally {
        await rm(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}

// Helper: Destination That Needs a Moment for Each Chunk
function createSlowTarget(oOptions) {
    return new Writable({
        ...oOptions,
        write(xChunk, sEncoding, callback) {
            setTimeout(callback, 1);
        }
    });
}

// Read: A Large File in Portions, with for await
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "large.txt");
    await writeFile(sFile, "x".repeat(200_000));
    const aSizes = [];
    for await (const oChunk of createReadStream(sFile, { highWaterMark: 64 * 1024 })) {
        aSizes.push(oChunk.length);
    }
    return aSizes;
});  // => [65536, 65536, 65536, 3392]

// Copy: pipeline() Connects the Streams, Waits, and Reports Every Error
withFolder(async (sFolder) => {
    const [sText, sPacked, sCopy] = ["a.txt", "a.txt.gz", "b.txt"].map((sName) => path.join(sFolder, sName));
    await writeFile(sText, "order ".repeat(100_000));
    await pipeline(createReadStream(sText), createGzip(), createWriteStream(sPacked));
    await pipeline(createReadStream(sPacked), createGunzip(), createWriteStream(sCopy));
    const bSmaller = (await stat(sPacked)).size < (await stat(sText)).size / 100;
    return `${bSmaller}, ${await readFile(sText, "utf8") === await readFile(sCopy, "utf8")}`;
});  // => true, true (less than 1 %, and the same text again)

// Backpressure: write() Returns false When the Buffer Is Full
// NOTE: The chunk is accepted all the same. highWaterMark is a threshold, not a limit.
const oSmallTarget = createSlowTarget({ highWaterMark: 4 });

oSmallTarget.write("ab");     // => true
oSmallTarget.write("cd");     // => false (4 bytes reached)
oSmallTarget.write("ef");     // => false (still accepted)
oSmallTarget.writableLength;  // => 6

// Trap: Ignore false, and Everything Waits in Memory
async function writeWithoutWaiting(oTarget, iCount) {
    let iHighest = 0;
    for (let i = 0; i < iCount; i += 1) {
        oTarget.write("x".repeat(100));
        iHighest = Math.max(iHighest, oTarget.writableLength);
    }
    oTarget.end();
    await once(oTarget, "finish");
    return iHighest;
}
writeWithoutWaiting(createSlowTarget({ highWaterMark: 1000 }), 50);  // => 5000 (all 50 chunks)

// Wait for drain: The Buffer Stays Small
async function writeAndWait(oTarget, iCount) {
    let iHighest = 0;
    for (let i = 0; i < iCount; i += 1) {
        const bGoOn = oTarget.write("x".repeat(100));
        iHighest = Math.max(iHighest, oTarget.writableLength);
        if (!bGoOn) {
            await once(oTarget, "drain");  // rejects if the stream fails while it waits
        }
    }
    oTarget.end();
    await once(oTarget, "finish");
    return iHighest;
}
writeAndWait(createSlowTarget({ highWaterMark: 1000 }), 50);  // => 1000

// Source: A Generator Produces Only What Is Asked For
// NOTE: pipeline() pauses the generator, so there is no write() and no drain in your code.
async function countReadAhead() {
    let iProduced = 0;
    let iLargestLead = 0;
    let iConsumed = 0;
    function* produce() {
        for (let i = 0; i < 1000; i += 1) {
            iProduced += 1;
            yield { ID: i };
        }
    }
    await pipeline(Readable.from(produce()), async (oSource) => {
        for await (const oItem of oSource) {
            iLargestLead = Math.max(iLargestLead, iProduced - iConsumed);
            iConsumed += 1;
        }
    });
    return `${iConsumed} read, lead below 50: ${iLargestLead < 50}`;
}
countReadAhead();  // => 1000 read, lead below 50: true

// Trap: pipe() Does Not Pass On Errors: the Target Stays Open Forever
function createBrokenSource() {
    return Readable.from((function* () {
        yield "first";
        throw new Error("disk failed");
    })());
}
async function pipeBroken() {
    const oTarget = new Writable({ write: (xChunk, sEncoding, callback) => callback() });
    const oSource = createBrokenSource();
    oSource.on("error", () => {});  // without a listener, the process would end here
    oSource.pipe(oTarget);
    await wait(20);
    return `source closed: ${oSource.destroyed}, target closed: ${oTarget.destroyed}`;
}
pipeBroken();  // => source closed: true, target closed: false

// Errors: pipeline() Closes All Streams and Rejects
async function connectBroken() {
    const oTarget = new Writable({ write: (xChunk, sEncoding, callback) => callback() });
    const sError = await pipeline(createBrokenSource(), oTarget).catch((oError) => oError.message);
    return `${sError}, target closed: ${oTarget.destroyed}`;
}
connectBroken();  // => disk failed, target closed: true

// Trap: A Chunk Can End in the Middle of a Character or of a Line
const createCutText = () => Readable.from([Buffer.from([0x47, 0x72, 0xc3]), Buffer.from([0xbc, 0xc3, 0x9f, 0x65])]);

async function joinWrong() {
    let sText = "";
    for await (const oChunk of createCutText()) {
        sText += oChunk.toString();
    }
    return sText === "Grüße";
}
joinWrong();            // => false
text(createCutText());  // => Grüße (the consumer keeps the half character)

// Transform as a Generator: Split into Lines, Keep the Rest for the Next Chunk
async function* splitLines(oSource) {
    const oDecoder = new TextDecoder();
    let sRest = "";
    for await (const oChunk of oSource) {
        const aLines = (sRest + oDecoder.decode(oChunk, { stream: true })).split("\n");
        sRest = aLines.pop();
        yield* aLines;
    }
    sRest += oDecoder.decode();
    if (sRest) {
        yield sRest;
    }
}
async function readLines(aChunks) {
    const aLines = [];
    await pipeline(aChunks.map((sChunk) => Buffer.from(sChunk)), splitLines, async (oLines) => {
        for await (const sLine of oLines) {
            aLines.push(sLine);
        }
    });
    return aLines;
}
readLines(["An", "na\nJo", "hn\nMary"]);  // => ["Anna", "John", "Mary"]

// Transform as a Class: callback() for Every Chunk, with the Error as First Argument
// NOTE: Here it stops an input that is too large. The size named by the sender is not enough, count the bytes.
class SizeLimit extends Transform {
    #iLeft;

    constructor(iLimit) {
        super();
        this.#iLeft = iLimit;
    }

    _transform(oChunk, sEncoding, callback) {
        this.#iLeft -= oChunk.length;
        if (this.#iLeft < 0) {
            callback(new RangeError("input too large"));
        } else {
            callback(null, oChunk);
        }
    }
}
const readLimited = (aChunks, iLimit) =>
    pipeline(aChunks.map((sChunk) => Buffer.from(sChunk)), new SizeLimit(iLimit), text);

readLimited(["12345", "67890"], 10);                                    // => 1234567890
readLimited(["12345", "678901"], 10).catch((oError) => oError.message);  // => input too large

// Trap: A Transform That Forgets callback() Waits Forever, Without an Error
// NOTE: The time limit ends the example. Without it, await would never return.
async function waitForForgotten() {
    const oForgetful = new Transform({
        transform(oChunk, sEncoding, callback) {
            if (oChunk.length > 0) {
                this.push(oChunk);  // callback() is missing
            }
        }
    });
    const oController = new AbortController();
    setTimeout(() => oController.abort(), 30);
    return pipeline([Buffer.from("a"), Buffer.from("b")], oForgetful, text, { signal: oController.signal })
        .catch((oError) => oError.name);
}
waitForForgotten();  // => AbortError

// Stop Early: break Closes the Stream, and with It the File
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "log.txt");
    await writeFile(sFile, "x".repeat(200_000));
    const oFile = createReadStream(sFile);
    for await (const oChunk of oFile) {
        break;
    }
    return oFile.destroyed;
});  // => true

// Web Streams: Convert at the Border
// NOTE: fetch() returns a web stream. pipeline() accepts both kinds, so a conversion is often not needed.
const oWebStream = Readable.toWeb(Readable.from(["a", "b"]));

oWebStream instanceof ReadableStream;  // => true
text(Readable.fromWeb(oWebStream));    // => ab
