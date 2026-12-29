// VERSION-DEPENDENT: node:sqlite, release candidate (stability 1.2); createTagStore, Node.js 24.9+

import { exec, execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import vm from "node:vm";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

// Shell: The Input Becomes a Second Command
// NOTE: "&&" separates commands in sh and in cmd.exe. The second command only prints a word.
const sFileName = "report.txt && echo INJECTED";

async function printWithShell(sName) {
    const { stdout } = await execAsync(`echo ${sName}`);
    return stdout.trim().split(/\s*\n/);
}
printWithShell(sFileName);  // => ["report.txt", "INJECTED"]

// Shell: execFile Starts the Program Directly, the Input Stays One Argument
async function printWithoutShell(...aArguments) {
    const { stdout } = await execFileAsync(process.execPath, ["--print", "process.argv[1]", ...aArguments]);
    return stdout.trim();
}
printWithoutShell(sFileName);  // => report.txt && echo INJECTED

// Arguments: Without a Shell, an Input Can Still Be an Option
printWithoutShell("--eval=1").then((sText) => sText === "--eval=1");        // => false (Node.js read it as its own option)
printWithoutShell("--", "--eval=1").then((sText) => sText === "--eval=1");  // => true

// Command: Let the Input Choose from a Fixed List
const mReports = new Map([["version", ["--version"]], ["platform", ["--print", "process.platform"]]]);

async function runReport(sName) {
    const aArguments = mReports.get(sName);
    if (!aArguments) {
        throw new RangeError("Unknown report");
    }
    return (await execFileAsync(process.execPath, aArguments)).stdout.trim();
}
runReport("version").then((sVersion) => sVersion === process.version);  // => true
runReport("version && echo INJECTED").catch((oError) => oError.message);  // => Unknown report

// Path: join and resolve Do Not Keep the Input Inside the Folder
path.posix.join("/srv/files", "../secret.txt");        // => /srv/secret.txt
path.posix.resolve("/srv/files", "/etc/secret.txt");   // => /etc/secret.txt

// Path: Check the Result with relative, Not with startsWith
function isInside(sBase, sTarget, oPath = path) {
    const sRelative = oPath.relative(sBase, sTarget);
    const bOutside = sRelative === ".." || sRelative.startsWith(`..${oPath.sep}`) || oPath.isAbsolute(sRelative);
    return sRelative !== "" && !bOutside;
}
"/srv/files-old/a.txt".startsWith("/srv/files");                      // => true (but it is another folder)
isInside("/srv/files", "/srv/files-old/a.txt", path.posix);           // => false
isInside("/srv/files", "/srv/files/2026/a.txt", path.posix);          // => true
isInside("C:\\srv\\files", "D:\\a.txt", path.win32);                  // => false

// Path: Resolve Links First, Then Check, Then Open the Same Resolved Path
// NOTE: The first check refuses "../" before the disk is asked, the second one finds a link that leads out.
// NOTE: One gap stays: after the check and before the opening, somebody who may write there can replace a folder on the
//       way by a link. So nobody else may write into this folder.
async function readInside(sBase, sName) {
    const sRoot = await realpath(sBase);
    const sAsked = path.resolve(sRoot, sName);
    const sTarget = isInside(sRoot, sAsked) ? await realpath(sAsked) : sAsked;
    if (!isInside(sRoot, sTarget)) {
        throw new RangeError("Path is outside the folder");
    }
    return readFile(sTarget, "utf8");
}

async function withFolder(useFolder) {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "injection-"));
    try {
        await writeFile(path.join(sFolder, "a.txt"), "Hello");
        return await useFolder(sFolder);
    } finally {
        await rm(sFolder, { recursive: true });
    }
}
withFolder((sFolder) => readInside(sFolder, "a.txt"));                                        // => Hello
withFolder((sFolder) => readInside(sFolder, "../a.txt")).catch((oError) => oError.message);   // => Path is outside the folder

// Path: A Link May Stay Inside, but Not Lead Out
// NOTE: "junction" is for Windows, where a normal link needs more rights. Other systems ignore the word.
const readThroughLink = (sLinkTo) => withFolder(async (sFolder) => {
    const sPublic = path.join(sFolder, "public");
    await mkdir(path.join(sPublic, "docs"), { recursive: true });
    await writeFile(path.join(sPublic, "docs", "a.txt"), "Public");
    await symlink(path.join(sFolder, sLinkTo), path.join(sPublic, "link"), "junction");
    return readInside(sPublic, "link/a.txt");
});
readThroughLink("public/docs");                               // => Public
readThroughLink(".").catch((oError) => oError.message);       // => Path is outside the folder

// SQL: A Small Database in Memory
// NOTE: node:sqlite is a release candidate (stability 1.2). Node.js 26.11 renamed DatabaseSync to Database
// and keeps the old name as a deprecated alias. Node.js 24 has only the old name.
const oDatabase = new DatabaseSync(":memory:");
oDatabase.exec("CREATE TABLE Orders (ID INTEGER, Owner TEXT)");
oDatabase.exec("INSERT INTO Orders VALUES (1, 'Ann'), (2, 'Bob'), (3, 'Ann')");

// SQL: The Input Changes the Condition
const sOwner = "x' OR 'a' = 'a";
const findOrdersUnsafe = (sName) => oDatabase.prepare(`SELECT ID FROM Orders WHERE Owner = '${sName}'`).all();

findOrdersUnsafe(sOwner).length;  // => 3

// SQL: A Placeholder Sends the Value Separately
const findOrders = (sName) => oDatabase.prepare("SELECT ID FROM Orders WHERE Owner = ?").all(sName);

findOrders(sOwner).length;                 // => 0
findOrders("Ann").map(({ ID }) => ID);     // => [1, 3]

// SQL: A Tagged Template Binds the Values Too
// NOTE: Without the tag in front, the same text is unsafe.
const oSQL = oDatabase.createTagStore();
oSQL.all`SELECT ID FROM Orders WHERE Owner = ${sOwner}`.length;  // => 0

// SQL: A Column Name Cannot Be a Placeholder, So Take It from a Fixed List
const mColumns = new Map([["id", "ID"], ["owner", "Owner"]]);

function sortOrders(sColumn, bDescending) {
    const sName = mColumns.get(sColumn);
    if (!sName) {
        throw new RangeError("Unknown column");
    }
    const sDirection = bDescending ? "DESC" : "ASC";
    return oDatabase.prepare(`SELECT ID FROM Orders ORDER BY ${sName} ${sDirection}, ID`).all().map(({ ID }) => ID);
}
sortOrders("owner", true);  // => [2, 1, 3]

// SQL: With a Placeholder, the Column Name Is Only a Text
oDatabase.prepare("SELECT ID FROM Orders ORDER BY ? DESC").all("ID").map(({ ID }) => ID);  // => [1, 2, 3] (not sorted)

// Query Object: The Input Is an Object with an Operator, Not a Text
// NOTE: Some query parsers build this object from "id[$ne]=1". isMatch() stands for a database with operators.
const oQuery = { id: { $ne: "1" } };
const isMatch = (xCondition, sValue) => (
    typeof xCondition === "object" ? sValue !== xCondition.$ne : sValue === xCondition
);
const findIDs = (xID) => ["1", "2", "3"].filter((sID) => isMatch(xID, sID));

findIDs("1");        // => ["1"]
findIDs(oQuery.id);  // => ["2", "3"]

// Query Object: Check the Type Before Use
function readID(xID) {
    if (typeof xID !== "string") {
        throw new TypeError("ID must be a text");
    }
    return xID;
}
function tryFindIDs(xID) {
    try {
        return findIDs(readID(xID));
    } catch (oError) {
        return oError.message;
    }
}
tryFindIDs("1");        // => ["1"]
tryFindIDs(oQuery.id);  // => ID must be a text

// Code: eval Runs the Input with All Rights of the Program
const sFormula = "globalThis.sResult = 'code ran'";
eval(sFormula);  // => code ran

// Code: Read Data as Data
function readNumbers(sInput) {
    const aNumbers = JSON.parse(sInput);
    if (!Array.isArray(aNumbers) || !aNumbers.every(Number.isFinite)) {
        throw new TypeError("Expected a list of numbers");
    }
    return aNumbers;
}
readNumbers("[1, 2]");  // => [1, 2]

// Code: node:vm Is Not a Sandbox
// NOTE: The object comes from outside the context, and its constructor leads back to the main program.
vm.runInNewContext("typeof process");                                                // => undefined
vm.runInNewContext("this.constructor.constructor('return typeof process')()", {});   // => object
