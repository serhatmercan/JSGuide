// VERSION-DEPENDENT: async iteration of ReadableStream, Baseline newly available (2026-09-14)

// Helper: Settle After a Delay
const wait = (iDelay) => new Promise(resolve => setTimeout(resolve, iDelay));

// Helper: A Source That Counts and Logs What the Stream Asks For
function createCounter(iEnd, iHighWaterMark = 0) {
    let iCount = 0;
    return new ReadableStream({
        pull(oController) {
            if (iCount === iEnd) {
                return oController.close();
            }
            console.log(`pull ${++iCount}`);
            oController.enqueue(iCount);
        },
        cancel(xReason) {
            console.log(`cancel: ${xReason?.message ?? xReason}`);
        }
    }, { highWaterMark: iHighWaterMark });
}

async function collect(oStream) {
    const aChunks = [];
    for await (const xChunk of oStream) {
        aChunks.push(xChunk);
    }
    return aChunks;
}

// Readable: The Consumer Decides When the Source Works
async function readTwoChunks() {
    const oReader = createCounter(9).getReader();
    console.log(`read ${(await oReader.read()).value}`);
    console.log(`read ${(await oReader.read()).value}`);
}
readTwoChunks();  // => pull 1, read 1, pull 2, read 2

// Backpressure: Without a Reader the Source Stops at the High Water Mark
createCounter(9, 3);  // => pull 1, pull 2, pull 3

// Backpressure: desiredSize Is Only a Signal, enqueue() Never Refuses
function fillAtOnce() {
    new ReadableStream({
        start(oController) {
            for (const sChunk of ["A", "B", "C"]) {
                oController.enqueue(sChunk);
                console.log(oController.desiredSize);
            }
        }
    }, { highWaterMark: 1 });
}
fillAtOnce();  // => 0, -1, -2

// Lock: One Reader at a Time
function lockTwice() {
    const oStream = new ReadableStream();
    const oReader = oStream.getReader();
    try {
        oStream.getReader();
    } catch (oError) {
        console.log(oError.name);
    }
    oReader.releaseLock();
    console.log(oStream.locked);
}
lockTwice();  // => TypeError, false

// Lock: A Body Can Be Read Only Once, clone() Before Reading
async function readBodyTwice() {
    const oResponse = new Response("text");
    const oCopy = oResponse.clone();
    await oResponse.text();
    const sSecond = await oResponse.text().catch(oError => oError.name);
    return `${sSecond}, copy: ${await oCopy.text()}`;
}
readBodyTwice();  // => TypeError, copy: text

// For Await: break Cancels the Stream
async function stopAtTwo() {
    for await (const iChunk of createCounter(9)) {
        if (iChunk === 2) {
            break;
        }
    }
}
stopAtTwo();  // => pull 1, pull 2, cancel: undefined

// Transform: Keep the Incomplete Part, flush() Sends the Last One
function splitBy(sSeparator) {
    let sRest = "";
    return new TransformStream({
        transform(sChunk, oController) {
            const aParts = (sRest + sChunk).split(sSeparator);
            sRest = aParts.pop();
            aParts.forEach(sPart => oController.enqueue(sPart));
        },
        flush(oController) {
            if (sRest) {
                oController.enqueue(sRest);
            }
        }
    });
}

function createStream(aChunks) {
    return new ReadableStream({
        start(oController) {
            aChunks.forEach(xChunk => oController.enqueue(xChunk));
            oController.close();
        }
    });
}
collect(createStream(["first li", "ne\nsecond", " line"]).pipeThrough(splitBy("\n")));  // => ["first line", "second line"]

// For Await: Keep the Stream for a Second Reader w/ preventCancel
async function readHeaderThenRest() {
    const oStream = new Blob(["ID;Name"]).stream().pipeThrough(new TextDecoderStream()).pipeThrough(splitBy(";"));
    for await (const sHeader of oStream.values({ preventCancel: true })) {
        console.log(`header ${sHeader}`);
        break;
    }
    console.log(`rest ${await collect(oStream)}`);
}
readHeaderThenRest();  // => header ID, rest Name

// Text: A Character Can Be Split Between Two Chunks
const aBytes = new TextEncoder().encode("5 €");  // 5 bytes, the last 3 are the euro sign
const createParts = () => createStream([aBytes.slice(0, 3), aBytes.slice(3)]);
const decodeEach = (aParts) => aParts.map(aPart => new TextDecoder().decode(aPart)).join("");
collect(createParts().pipeThrough(new TextDecoderStream())).then(aTexts => aTexts.join(""));  // => 5 €
collect(createParts()).then(aParts => decodeEach(aParts).includes("\uFFFD"));                 // => true (replacement characters)

// Compression: gzip and Back
async function compress(sText) {
    const oZipped = new Blob([sText]).stream().pipeThrough(new CompressionStream("gzip"));
    const oBlob = await new Response(oZipped).blob();
    const oText = oBlob.stream().pipeThrough(new DecompressionStream("gzip"));
    return { Smaller: oBlob.size < sText.length, Same: await new Response(oText).text() === sText };
}
compress("JavaScript ".repeat(100));  // => { Smaller: true, Same: true }

// Pipe: A Slow Sink Slows the Source Down
async function pipeSlowly() {
    await createCounter(3).pipeTo(new WritableStream({
        async write(iChunk) {
            await wait(5);
            console.log(`written ${iChunk}`);
        }
    }, { highWaterMark: 1 }));
    console.log("done");
}
pipeSlowly();  // => pull 1, written 1, pull 2, written 2, pull 3, written 3, done

// Pipe: An Error in the Sink Cancels the Source
async function pipeToFullDisk() {
    const oDisk = new WritableStream({
        write() {
            throw new Error("disk full");
        }
    });
    await createCounter(1).pipeTo(oDisk).catch(oError => console.log(`caught: ${oError.message}`));
}
pipeToFullDisk();  // => pull 1, cancel: disk full, caught: disk full

// Pipe: An Error in the Source Aborts the Sink, close() Is Not Called
async function pipeFromBrokenSource() {
    const oSource = new ReadableStream({
        pull() {
            throw new Error("connection lost");
        }
    });
    const oSink = new WritableStream({
        close: () => console.log("close"),
        abort: oReason => console.log(`abort: ${oReason.message}`)
    });
    await oSource.pipeTo(oSink).catch(oError => console.log(`caught: ${oError.message}`));
}
pipeFromBrokenSource();  // => abort: connection lost, caught: connection lost

// Pipe: Stop w/ a Signal, Both Sides Are Informed
async function stopPipe() {
    const oController = new AbortController();
    const oSink = new WritableStream({ abort: oReason => console.log(`abort: ${oReason.message}`) });
    const oSource = new ReadableStream({ cancel: oReason => console.log(`cancel: ${oReason.message}`) });
    setTimeout(() => oController.abort(new Error("page left")), 5);
    await oSource.pipeTo(oSink, { signal: oController.signal }).catch(oError => console.log(`caught: ${oError.message}`));
}
stopPipe();  // => abort: page left, cancel: page left, caught: page left

// Writer: Wait for ready, Not for Each write()
async function writeAll(aChunks) {
    const oWriter = new WritableStream({ write: () => wait(5) }, { highWaterMark: 2 }).getWriter();
    const aSizes = [];
    for (const xChunk of aChunks) {
        await oWriter.ready;
        oWriter.write(xChunk).catch(() => {});  // the error also arrives at ready and close()
        aSizes.push(oWriter.desiredSize);
    }
    await oWriter.close();
    return aSizes;
}
writeAll(["A", "B", "C", "D"]);  // => [1, 0, 0, 0]

// Tee: The Fast Branch Sets the Speed, the Other One Fills the Memory
async function readOneBranch() {
    const [oFast, oSlow] = createCounter(3).tee();
    await collect(oFast);
    console.log("fast branch done");
    console.log(`waiting for the slow branch: ${await collect(oSlow)}`);
}
readOneBranch();  // => pull 1, pull 2, pull 3, fast branch done, waiting for the slow branch: 1,2,3

// Tee: The Source Stops Only When Both Branches Are Cancelled
async function cancelBranches() {
    const [oLeft, oRight] = createCounter(9).tee();
    const oLeftDone = oLeft.cancel("left").then(() => console.log("left settled"));
    await wait(5);
    console.log("right goes now");
    await Promise.all([oLeftDone, oRight.cancel("right")]);
}
cancelBranches();  // => pull 1, right goes now, cancel: left,right, left settled
