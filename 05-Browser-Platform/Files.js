// VERSION-DEPENDENT: createWritable, Baseline newly available (2025-09-15)
// VERSION-DEPENDENT: ClipboardItem.supports, Baseline newly available (2025-03-31)

// NOTE: A file from a user is data from outside. Name and type are only claims, and an SVG or HTML file is code when it
// is opened in your origin: ./XSS.md in 07-Security.

// BLOB AND FILE

// Blob: Bytes w/ a Type, File: A Blob w/ a Name
const oText = new Blob(["Tea: 20 €\n", "Milk: 5 €\n"], { type: "text/plain" });
const oFile = new File([oText], "prices.txt", { type: "text/plain", lastModified: Date.UTC(2026, 0, 5) });

oText.size;                                       // => 24 (bytes; "€" has three)
[oFile.name, oFile.size, oFile instanceof Blob];  // => ["prices.txt", 24, true]

// Read: Everything at Once
oFile.text().then((sText) => sText.split("\n"));                    // => ["Tea: 20 €", "Milk: 5 €", ""]
oFile.arrayBuffer().then((oBuffer) => new Uint8Array(oBuffer)[0]);  // => 84 (the letter "T")

// Slice: A Part w/out Reading the Rest
// NOTE: slice() counts bytes, so a cut can go through a character. The part has no type unless you give one.
oFile.slice(0, 3).text();                                       // => Tea
oFile.slice(-12, -1).text();                                    // => Milk: 5 €
oFile.slice(0, 9).text().then((sText) => sText.endsWith("€"));  // => false (only the first of three bytes)
oFile.slice(0, 3).type;                                         // => ""

// Large File: Part by Part, w/ Progress
// NOTE: text() and arrayBuffer() need memory for the whole file. A TextDecoder with stream: true keeps a character that
// was cut between two parts.
async function countLines(oFile, showProgress) {
    const oDecoder = new TextDecoder();
    let iLines = 0;
    let iRead = 0;
    for (let iStart = 0; iStart < oFile.size; iStart += 65_536) {
        const oPart = await oFile.slice(iStart, iStart + 65_536).arrayBuffer();
        iLines += oDecoder.decode(oPart, { stream: true }).split("\n").length - 1;
        iRead += oPart.byteLength;
        showProgress(iRead / oFile.size);
    }
    return iLines;
}
const oLargeFile = new File(["Tea: 20 €\n".repeat(50_000)], "large.txt");
countLines(oLargeFile, () => {});  // => 50000

// Large File: The Same as a Stream (./WebStreams.md in 04-Async-and-Concurrency)
async function countBytes(oFile) {
    const oReader = oFile.stream().getReader();
    let iBytes = 0;
    for (;;) {
        const { done: bDone, value: aBytes } = await oReader.read();
        if (bDone) return iBytes;
        iBytes += aBytes.length;
    }
}
countBytes(oLargeFile);  // => 600000

// Trap: A Chosen File Can Change on the Disk before You Read It
// NOTE: The File only points to the disk. After a change Chrome and Edge 159 reject with a NotReadableError, and
// Firefox 162 gives the new content. A deleted file rejects in all three, with different names. So read it soon, and if
// that fails, ask for the file again.

// OBJECT URL

// Object URL: An Address for a Blob in This Page
// NOTE: It holds the Blob in memory until you revoke it or the page ends.
async function useObjectURL() {
    const sURL = URL.createObjectURL(oText);
    const iBefore = (await (await fetch(sURL)).blob()).size;
    URL.revokeObjectURL(sURL);
    const sAfter = await fetch(sURL).catch((oError) => oError.name);
    return [sURL.startsWith("blob:"), iBefore, sAfter];
}
useObjectURL();  // => [true, 24, "TypeError"]

// Download: A Link w/ a File Name
// NOTE: "download" works for your own origin, blob: and data:. For another origin the browser ignores it and opens the
// address. There the server must send "Content-Disposition: attachment", or you load the file with fetch() and CORS.
function download(oBlob, sName) {
    const oLink = document.createElement("a");
    oLink.href = URL.createObjectURL(oBlob);
    oLink.download = sName;
    oLink.click();
    setTimeout(() => URL.revokeObjectURL(oLink.href), 60_000);  // not at once: the browser may still read it
}

// CHOOSE AND DROP

// Input: accept Is Only a Hint
// NOTE: The user can choose "all files" in the dialog, and a dropped or pasted file is not checked at all.
const oInput = document.createElement("input");
oInput.type = "file";
oInput.multiple = true;
oInput.accept = "image/png, image/jpeg";
document.body.append(oInput);

const oTransfer = new DataTransfer();  // stands for the choice of the user
oTransfer.items.add(new File(["text"], "notes.txt", { type: "text/plain" }));
oInput.files = oTransfer.files;

[oInput.files[0].name, oInput.checkValidity()];  // => ["notes.txt", true]
oInput.value;                                    // => C:\fakepath\notes.txt (never the real path)

// Same File Again: No "change" Event Unless You Empty the Field
oInput.addEventListener("change", () => {
    const aFiles = [...oInput.files];  // a copy: the list gets empty, too
    oInput.value = "";
    showPictures(aFiles);
});

// Drop: Without preventDefault() in "dragover" and "drop" the Browser Opens the File and Leaves Your Page
// NOTE: A drop needs a mouse. Always offer the input as well, for the keyboard and for touch.
const hasFiles = (oEvent) => oEvent.dataTransfer.types.includes("Files");

function acceptFiles(oArea, onFiles) {
    oArea.addEventListener("dragover", (oEvent) => {
        if (!hasFiles(oEvent)) return;  // text that is dropped into a field still works
        oEvent.preventDefault();
        oEvent.dataTransfer.dropEffect = "copy";
    });
    oArea.addEventListener("drop", (oEvent) => {
        if (!hasFiles(oEvent)) return;
        oEvent.preventDefault();
        onFiles([...oEvent.dataTransfer.files]);
    });
}
// The Rest of the Page: A File Dropped Next to the Area Must Not Replace the Page
// NOTE: The events of the area arrive here, too, but they are prevented already. A file field takes a dropped file
// itself, so leave its events alone. dropEffect "none" shows the user that nothing will happen here.
function refuseFiles(oEvent) {
    const bFileField = oEvent.target instanceof Element && oEvent.target.matches("input[type=file]:enabled");
    if (oEvent.defaultPrevented || bFileField || !hasFiles(oEvent)) return;
    oEvent.preventDefault();
    oEvent.dataTransfer.dropEffect = "none";
}
window.addEventListener("dragover", refuseFiles);
window.addEventListener("drop", refuseFiles);

const isRefused = (oTarget) => {
    const oEvent = new DragEvent("dragover", { dataTransfer: oTransfer, bubbles: true, cancelable: true });
    return !oTarget.dispatchEvent(oEvent);
};
[isRefused(document.body), isRefused(oInput)];  // => [true, false]

function dropFile() {
    const oArea = document.createElement("div");
    document.body.append(oArea);
    let sName = "";
    acceptFiles(oArea, ([oDropped]) => { sName = oDropped.name; });
    const oEvent = new DragEvent("drop", { dataTransfer: oTransfer, bubbles: true, cancelable: true });
    oArea.dispatchEvent(oEvent);
    oArea.remove();
    return [sName, oEvent.defaultPrevented];
}
dropFile();  // => ["notes.txt", true]

// CHECK

// First Bytes: What the File Is, Not What It Is Called
// NOTE: This helps the user, it protects nothing: a file can begin like a picture and go on with something else, and a
// request can come without your page. The server checks type, size and name again and gives the file a new name.
const aSignatures = [
    { Type: "image/png", Bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] },
    { Type: "image/jpeg", Bytes: [0xFF, 0xD8, 0xFF] }
];
async function findType(oFile) {
    const aStart = new Uint8Array(await oFile.slice(0, 8).arrayBuffer());
    return aSignatures.find(({ Bytes: aBytes }) => aBytes.every((iByte, i) => aStart[i] === iByte))?.Type ?? null;
}
const createPicture = () => new Promise((resolve) => {
    const oCanvas = document.createElement("canvas");
    oCanvas.width = 20;
    oCanvas.height = 10;
    oCanvas.toBlob(resolve, "image/png");
});
const oFalsePicture = new File(["<h1>Hello</h1>"], "photo.png", { type: "image/png" });

oFalsePicture.type;            // => image/png (what the code said, nobody has looked inside)
findType(oFalsePicture);       // => null
createPicture().then(findType);  // => image/png

// Name: Show It as Text, Never Use It as a Path or as Markup
const oStrangeFile = new File([""], "../<img src=x>.png");
const oName = document.createElement("p");
oName.textContent = oStrangeFile.name;
[oStrangeFile.name, oName.children.length];  // => ["../<img src=x>.png", 0]

// Picture Preview: An Object URL, Not a data: URL
// NOTE: A data: URL is a text about a third longer than the file, and it stays in the page. decode() rejects if the
// bytes are not a picture.
async function createPreview(oFile) {
    const oImage = new Image();
    oImage.alt = oFile.name ?? "";
    oImage.src = URL.createObjectURL(oFile);
    try {
        await oImage.decode();
        return oImage;
    } finally {
        URL.revokeObjectURL(oImage.src);  // the picture is loaded, or it never will be
    }
}
createPicture().then(createPreview).then((oImage) => [oImage.naturalWidth, oImage.naturalHeight]);  // => [20, 10]
createPreview(oFalsePicture).catch((oError) => oError.name);                                        // => EncodingError

async function showPictures(aFiles) {
    for (const oFile of aFiles) {
        try {
            if (await findType(oFile) === null) throw new Error("wrong first bytes");
            document.body.append(await createPreview(oFile));
        } catch {
            const oMessage = document.createElement("p");
            oMessage.textContent = `${oFile.name} is not a PNG or JPEG picture, or it cannot be read.`;
            document.body.append(oMessage);
        }
    }
}

// Trap: An SVG from a User Is Code When It Is Opened as a Page
// NOTE: In <img> its scripts do not run. As a page or in a frame they run with the rights of your origin, also through
// an object URL. So let the server send such files as a download, or from another origin.
async function openPicture(sElement) {
    window.sFound = "no script";
    const sPicture = `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9">
        <script>top.sFound = "script ran in " + (origin === top.origin ? "your origin" : "another origin");</script>
    </svg>`;
    const sURL = URL.createObjectURL(new Blob([sPicture], { type: "image/svg+xml" }));
    const oElement = document.createElement(sElement);
    await new Promise((resolve) => {
        oElement.addEventListener("load", resolve, { once: true });
        oElement.src = sURL;
        document.body.append(oElement);
    });
    oElement.remove();
    URL.revokeObjectURL(sURL);
    return window.sFound;
}
openPicture("img").then(async (sImage) => [sImage, await openPicture("iframe")]);
// => ["no script", "script ran in your origin"]

// CLIPBOARD

// NOTE: navigator.clipboard exists only on HTTPS and localhost. Without a click or a permission, writing can be
// refused. In Chrome and Edge reading asks for a permission once. Firefox shows a button "Paste" each time, unless the
// content comes from your own origin. So always handle the no.
const getOutcome = (oPromise) => oPromise.then(() => "ok", (oError) => oError.name);

// w/out a Click and w/out a Permission: Refused
getOutcome(navigator.clipboard.writeText("Tea"));  // => NotAllowedError
getOutcome(navigator.clipboard.readText());        // => NotAllowedError

// Text and Picture: Call These Functions in the Listener of a Click
const copyText = (sText) => navigator.clipboard.writeText(sText);

// NOTE: Hand over the promise, do not wait for it before: after an await the click may be too old.
const copyPicture = (oPromise) => navigator.clipboard.write([new ClipboardItem({ "image/png": oPromise })]);

async function pastePicture() {
    for (const oItem of await navigator.clipboard.read()) {
        if (oItem.types.includes("image/png")) return oItem.getType("image/png");
    }
    return null;
}
// NOTE: Without supports() count on PNG only, every browser with ClipboardItem can write it.
const canCopy = (sType) => ClipboardItem.supports?.(sType) ?? sType === "image/png";
canCopy("image/png");   // => true
canCopy("image/jpeg");  // => false (turn it into a PNG first)

// Event "paste": Needs No Permission, Because the User Presses the Keys
// NOTE: A copy from a spreadsheet can hold text and a picture of the cells together. Then the user wants the text.
const getPastedFiles = (oData) => oData.getData("text/plain") === "" ? [...oData.files] : [];

document.addEventListener("paste", (oEvent) => {
    const aFiles = getPastedFiles(oEvent.clipboardData);
    if (aFiles.length === 0) return;  // text goes into the field as usual
    oEvent.preventDefault();
    showPictures(aFiles);
});
const oCopied = new DataTransfer();  // stands for the clipboard
oCopied.items.add(new File(["picture"], "image.png", { type: "image/png" }));
getPastedFiles(oCopied).length;  // => 1 (only a picture)
oCopied.setData("text/plain", "Tea\t20");
getPastedFiles(oCopied).length;  // => 0 (text and a picture)

// ORIGIN PRIVATE FILE SYSTEM

// Files That Only Your Origin Sees: No Dialog, Not in a Folder of the User
// NOTE: It shares the quota and the end of ./IndexedDB.md, and every script of the origin can read it.
async function writeFile(sName, xContent) {
    const oFolder = await navigator.storage.getDirectory();
    const oHandle = await oFolder.getFileHandle(sName, { create: true });
    const oWriter = await oHandle.createWritable();
    try {
        await oWriter.write(xContent);
        const iBefore = (await oHandle.getFile()).size;  // writes go to a copy
        await oWriter.close();                           // now the copy replaces the file
        return [iBefore, (await oHandle.getFile()).size];
    } catch (oError) {
        await oWriter.abort().catch(() => {});  // the old file stays
        throw oError;
    }
}
const readFile = async (sName) => {
    const oFolder = await navigator.storage.getDirectory();
    return (await (await oFolder.getFileHandle(sName)).getFile()).text();
};
const deleteFile = async (sName) => (await navigator.storage.getDirectory()).removeEntry(sName);

async function showPrivateFile() {
    const aSizes = await writeFile("draft.txt", "Tea");
    const sContent = await readFile("draft.txt");
    await deleteFile("draft.txt");
    return [aSizes, sContent, await readFile("draft.txt").catch((oError) => oError.name)];
}
showPrivateFile();  // => [[0, 3], "Tea", "NotFoundError"]

// In a Worker: Reading and Writing in Place, w/out a Promise for Each Step
// NOTE: createSyncAccessHandle() exists only in a dedicated worker. It changes the file itself and locks it until
// close(). Take it for a file that changes often in small parts, for example a database. Else take createWritable().
const sWorkerCode = `
    onmessage = async () => {
        const oFolder = await navigator.storage.getDirectory();
        const oHandle = await oFolder.getFileHandle("log.bin", { create: true });
        const oAccess = await oHandle.createSyncAccessHandle();
        try {
            oAccess.write(new Uint8Array([1, 2, 3]), { at: 0 });
            oAccess.write(new Uint8Array([9]), { at: 1 });
            oAccess.flush();
            const aBytes = new Uint8Array(oAccess.getSize());
            oAccess.read(aBytes, { at: 0 });
            const sSecond = await oHandle.createSyncAccessHandle().then(() => "open", (oError) => oError.name);
            postMessage([aBytes.join(" "), sSecond]);
        } finally {
            oAccess.close();
            await oFolder.removeEntry("log.bin");
            close();
        }
    };`;
function writeInWorker() {
    const sURL = URL.createObjectURL(new Blob([sWorkerCode], { type: "text/javascript" }));
    const oWorker = new Worker(sURL);
    return new Promise((resolve, reject) => {
        oWorker.onmessage = (oEvent) => resolve(oEvent.data);
        oWorker.onerror = () => reject(new Error("The worker failed"));
        oWorker.postMessage("start");
    }).finally(() => URL.revokeObjectURL(sURL));
}
writeInWorker();                                             // => ["1 9 3", "NoModificationAllowedError"]
"createSyncAccessHandle" in FileSystemFileHandle.prototype;  // => false (here, in the page)

// LEGACY

// FileReader: Events Instead of Promises
// NOTE: Only for old code. text(), arrayBuffer() and object URLs do the same. readAsDataURL() is still useful if an API
// wants Base64.
const oFileReader = new FileReader();
oFileReader.onload = () => console.log(oFileReader.result);  // => data:text/plain;base64,VGVh
oFileReader.readAsDataURL(new Blob(["Tea"], { type: "text/plain" }));
