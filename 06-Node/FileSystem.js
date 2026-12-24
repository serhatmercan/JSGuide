import { randomUUID } from "node:crypto";
import {
    access, glob, mkdir, mkdtemp, open, readFile, readdir, rename, rm, rmdir, writeFile
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

// Helper: Work in a New Temporary Folder and Remove It Afterwards
async function withFolder(work) {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "guide-"));
    try {
        return await work(sFolder);
    } finally {
        await rm(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}

// Read: With an Encoding a Text, Without One a Buffer
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "note.txt");
    await writeFile(sFile, "Grüße");
    const oBytes = await readFile(sFile);
    return `${await readFile(sFile, "utf8")}, ${oBytes.length} bytes`;
});  // => Grüße, 7 bytes

// Error Codes: Compare code, Never the Message
const getCode = (oPromise) => oPromise.then(() => "ok", (oError) => oError.code);

withFolder((sFolder) => getCode(readFile(path.join(sFolder, "missing.txt"))));  // => ENOENT (no such file)
withFolder((sFolder) => getCode(mkdir(sFolder)));                               // => EEXIST (already there)
withFolder((sFolder) => getCode(readFile(sFolder)));                            // => EISDIR (a folder, not a file)
withFolder(async (sFolder) => {
    await mkdir(path.join(sFolder, "orders"));
    return getCode(rmdir(sFolder));
});  // => ENOTEMPTY (the folder has content)

// Optional File: Only the Expected Error Gets a Default
// NOTE: Text that is not JSON or a missing permission still throws. Otherwise the defaults would hide a broken file.
async function readSettings(sFile) {
    let sText;
    try {
        sText = await readFile(sFile, "utf8");
    } catch (oError) {
        if (oError.code === "ENOENT") {
            return { Language: "en" };
        }
        throw oError;
    }
    return JSON.parse(sText);
}
withFolder((sFolder) => readSettings(path.join(sFolder, "settings.json")));  // => { Language: "en" }
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "settings.json");
    await writeFile(sFile, "{ broken");
    return readSettings(sFile).catch((oError) => oError.name);
});  // => SyntaxError

// Trap: Check First, Then Write: Both Programs See That the File Is Free
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "order.txt");
    const isFree = () => access(sFile).then(() => false, () => true);
    const [bFirst, bSecond] = await Promise.all([isFree(), isFree()]);
    if (bFirst) {
        await writeFile(sFile, "order of Anna");
    }
    if (bSecond) {
        await writeFile(sFile, "order of John");
    }
    return readFile(sFile, "utf8");
});  // => order of John (the order of Anna is lost)

// Create: The Flag wx Checks and Creates in One Step
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "order.txt");
    const create = (sText) => getCode(writeFile(sFile, sText, { flag: "wx" }));
    const aResults = await Promise.all([create("order of Anna"), create("order of John")]);
    return aResults.toSorted().join(", ");
});  // => EEXIST, ok

// Trap: Read, Change, Write at the Same Time Loses Changes
async function countUp(sFile) {
    const iCount = Number(await readFile(sFile, "utf8"));
    await writeFile(sFile, String(iCount + 1));
}
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "count.txt");
    await writeFile(sFile, "0");
    await Promise.all(Array.from({ length: 10 }, () => countUp(sFile)));
    return Number(await readFile(sFile, "utf8")) < 10;
});  // => true

// Queue: One Change After the Other
// NOTE: The queue protects only within one process. Several processes need a database or a lock.
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "count.txt");
    await writeFile(sFile, "0");
    let oQueue = Promise.resolve();
    for (let i = 0; i < 10; i += 1) {
        oQueue = oQueue.then(() => countUp(sFile));
    }
    await oQueue;
    return Number(await readFile(sFile, "utf8"));
});  // => 10

// Trap: Writing in Place Destroys the Old Content First
// NOTE: The generator stands for a program that ends while it writes.
function* breakOff() {
    yield "{ \"Orders\": [1, ";
    throw new Error("power failure");
}
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "orders.json");
    await writeFile(sFile, "{ \"Orders\": [1] }");
    await writeFile(sFile, breakOff()).catch(() => {});
    return readFile(sFile, "utf8");
});  // => { "Orders": [1,

// Replace: Write a Temporary File, Then Rename It
// NOTE: The temporary file is in the same folder, so that rename() does not have to cross to another drive.
//       On Windows rename() fails while another program has the target open, so it is tried again.
async function replaceFile(sFile, xContent) {
    const sTemporary = `${sFile}.${randomUUID()}.tmp`;
    try {
        await writeFile(sTemporary, xContent, { flag: "wx", flush: true });
        await renameWithRetry(sTemporary, sFile);
    } catch (oError) {
        await rm(sTemporary, { force: true });
        throw oError;
    }
}
async function renameWithRetry(sFrom, sTo, iRetries = 5) {
    for (let i = 0; ; i += 1) {
        try {
            return await rename(sFrom, sTo);
        } catch (oError) {
            if (i >= iRetries || !["EPERM", "EACCES", "EBUSY"].includes(oError.code)) {
                throw oError;
            }
            await wait(10 * 2 ** i);
        }
    }
}
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "orders.json");
    await replaceFile(sFile, "{ \"Orders\": [1] }");
    await replaceFile(sFile, breakOff()).catch(() => {});
    return `${await readFile(sFile, "utf8")} in ${(await readdir(sFolder)).join()}`;
});  // => { "Orders": [1] } in orders.json

// File Handle: Close It in finally
// NOTE: Without close() Node.js runs out of file descriptors sooner or later.
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "log.txt");
    await writeFile(sFile, "start\nerror: disk\nerror: net\n");
    const oFile = await open(sFile);
    try {
        const oStart = await oFile.read(Buffer.alloc(5), 0, 5, 0);
        const { size: iSize } = await oFile.stat();
        return `${oStart.buffer} of ${iSize} bytes`;
    } finally {
        await oFile.close();
    }
});  // => start of 29 bytes

// Lines: Read a Large File Line by Line
withFolder(async (sFolder) => {
    const sFile = path.join(sFolder, "log.txt");
    await writeFile(sFile, "start\nerror: disk\nerror: net\n");
    const oFile = await open(sFile);
    const aErrors = [];
    for await (const sLine of oFile.readLines()) {  // closes the file at the end
        if (sLine.startsWith("error")) {
            aErrors.push(sLine);
        }
    }
    return aErrors;
});  // => ["error: disk", "error: net"]

// Folders: Create All Levels, Find Files by Pattern
// NOTE: glob() returns "\" on Windows and "/" elsewhere, in no promised order.
withFolder(async (sFolder) => {
    await mkdir(path.join(sFolder, "2026", "12"), { recursive: true });
    await writeFile(path.join(sFolder, "2026", "12", "orders.json"), "[]");
    await writeFile(path.join(sFolder, "2026", "total.json"), "0");
    await writeFile(path.join(sFolder, "2026", "note.txt"), "");
    const aFiles = await Array.fromAsync(glob("**/*.json", { cwd: sFolder }));
    return aFiles.map((sFile) => sFile.split(path.sep).join("/")).toSorted();
});  // => ["2026/12/orders.json", "2026/total.json"]

// Own Files: Start from the Module, Not from the Current Folder
// NOTE: "./FileSystem.js" alone would depend on the folder in which the program was started.
const oOwnFile = new URL("./FileSystem.js", import.meta.url);

readFile(oOwnFile, "utf8").then((sText) => sText.startsWith("import"));  // => true

// Trap: The pathname of a File URL Is Not a Path
// NOTE: The option windows is set here only to get the same result on every system.
const oFileURL = new URL("file:///data/price%20list.txt");

oFileURL.pathname;                                         // => /data/price%20list.txt
fileURLToPath(oFileURL, { windows: false });               // => /data/price list.txt
pathToFileURL("/data/no#1.txt", { windows: false }).href;  // => file:///data/no%231.txt

// Path: The Default Follows the System, posix and win32 Are Fixed
path.posix.basename("C:\\orders\\1.txt");  // => C:\orders\1.txt
path.win32.basename("C:\\orders\\1.txt");  // => 1.txt
