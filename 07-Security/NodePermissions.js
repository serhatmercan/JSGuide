// VERSION-DEPENDENT: --permission-audit and process.permission.drop(), Node.js 24.20+; drop() and --allow-worker in active development (stability 1.1)

import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// Helper: Run a Function in a Second Node.js Process That Has These Options
// NOTE: The options work only at the start of a process. The folder has "open/a.txt" and "closed/b.txt" and is removed
//       at the end. The function is sent as text, so it sees nothing of this file.
async function runGuarded(work, createOptions, oEnv = {}) {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "guide-"));
    try {
        await mkdir(path.join(sFolder, "open"));
        await mkdir(path.join(sFolder, "closed"));
        await writeFile(path.join(sFolder, "open", "a.txt"), "open text");
        await writeFile(path.join(sFolder, "closed", "b.txt"), "closed text");
        await symlink(path.join(sFolder, "closed"), path.join(sFolder, "open", "link"), "junction");

        const aArgs = [...createOptions(sFolder), "--input-type=commonjs", "--eval", `(${work})(process.argv[1])`];
        const oResult = spawnSync(process.execPath, [...aArgs, "--", sFolder], {
            encoding: "utf8", env: { ...process.env, ...oEnv }
        });
        return oResult.stdout.trim();
    } finally {
        await rm(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}

// Helper: Read Both Files and Print the Text or the Error
function readBoth(sFolder) {
    const { readFileSync } = require("node:fs");
    const read = (sName) => {
        try {
            return readFileSync(`${sFolder}/${sName}`, "utf8");
        } catch (oError) {
            return `${oError.code} ${oError.permission}`;
        }
    };
    console.log(`${read("open/a.txt")}, ${read("closed/b.txt")}`);
}

// Without --permission: A Program May Do What Its User May Do
runGuarded(readBoth, () => []);  // => open text, closed text

// --permission: Nothing Is Allowed until an Option Allows It
runGuarded(readBoth, () => ["--permission"]);
// => ERR_ACCESS_DENIED FileSystemRead, ERR_ACCESS_DENIED FileSystemRead
runGuarded(readBoth, (sFolder) => ["--permission", `--allow-fs-read=${path.join(sFolder, "open")}`]);
// => open text, ERR_ACCESS_DENIED FileSystemRead

// Reading Is Not Writing: Each Kind of Access Has Its Own Option
runGuarded((sFolder) => {
    try {
        require("node:fs").writeFileSync(`${sFolder}/open/new.txt`, "text");
    } catch (oError) {
        console.log(oError.permission);
    }
}, (sFolder) => ["--permission", `--allow-fs-read=${sFolder}`]);  // => FileSystemWrite

// Ask First: process.permission Exists Only with the Option
// NOTE: "has" is good for a clear message at the start. The check itself happens in each call of node:fs.
runGuarded((sFolder) => {
    const has = (sScope, sPath) => process.permission.has(sScope, sPath);
    console.log(has("fs.read", `${sFolder}/open/a.txt`), has("fs.read", `${sFolder}/closed`), has("fs.write"));
}, (sFolder) => ["--permission", `--allow-fs-read=${path.join(sFolder, "open")}`]);  // => true false false
process.permission;  // => undefined

// Child Processes and Workers: Closed as Well
runGuarded(() => {
    const { spawnSync } = require("node:child_process");
    const { Worker } = require("node:worker_threads");
    for (const start of [() => spawnSync(process.execPath, ["-v"]), () => new Worker("1", { eval: true })]) {
        try {
            start();
        } catch (oError) {
            console.log(oError.permission);
        }
    }
}, () => ["--permission"]);  // => ChildProcess WorkerThreads

// Trap: The Star Ends the Path, so More Folders Match Than Expected
// NOTE: Everything after "*" is ignored. An existing folder needs no star.
runGuarded(readBoth, (sFolder) => ["--permission", `--allow-fs-read=${sFolder}${path.sep}*${path.sep}a.txt`]);
// => open text, closed text

// Limit: A Link in an Allowed Folder Leads out of It
runGuarded((sFolder) => {
    console.log(require("node:fs").readFileSync(`${sFolder}/open/link/b.txt`, "utf8"));
}, (sFolder) => ["--permission", `--allow-fs-read=${path.join(sFolder, "open")}`]);  // => closed text

// Limit: Environment Variables Are Not Protected
runGuarded(() => {
    console.log(process.env.SHOP_TOKEN);
}, () => ["--permission"], { SHOP_TOKEN: "example-token" });  // => example-token

// Limit: --allow-worker Opens the Way out
// NOTE: This is documented, not a bug: a worker with its own "execArgv" does not get the options of the process. It
//       shows why the permission model does not stop code that wants to get out.
runGuarded((sFolder) => {
    const readClosed = `console.log(require("node:fs").readFileSync(process.argv[2] + "/closed/b.txt", "utf8"))`;
    const { Worker } = require("node:worker_threads");
    new Worker(readClosed, { eval: true, execArgv: [], argv: [sFolder] });
}, () => ["--permission", "--allow-worker"]);  // => closed text

// Audit: Find Out What the Program Needs, Without Stopping It
runGuarded((sFolder) => {
    const { readFileSync } = require("node:fs");
    const { basename } = require("node:path");
    require("node:diagnostics_channel").subscribe("node:permission-model:fs", ({ permission, resource }) => {
        console.log(permission, basename(resource));
    });
    console.log(readFileSync(`${sFolder}/closed/b.txt`, "utf8"));
}, () => ["--permission-audit"]);  // => FileSystemRead b.txt closed text

// drop: Give a Permission Back After the Start
// NOTE: There is no way back. Files and connections that are already open stay open.
runGuarded((sFolder) => {
    const { readFileSync } = require("node:fs");
    const sConfig = readFileSync(`${sFolder}/open/a.txt`, "utf8");
    process.permission.drop("fs.read", `${sFolder}/open`);
    console.log(sConfig, process.permission.has("fs.read", `${sFolder}/open/a.txt`));
}, (sFolder) => ["--permission", `--allow-fs-read=${path.join(sFolder, "open")}`]);  // => open text false

// Network: Closed Only Where the Option --allow-net Exists
// NOTE: Node.js 24 does not know --allow-net and leaves the network open, also with --permission.
runGuarded(() => {
    require("node:http").get("http://127.0.0.1:1/").on("error", (oError) => {
        console.log(oError.code === "ERR_ACCESS_DENIED", process.allowedNodeEnvironmentFlags.has("--allow-net"));
    });
}, () => ["--permission"]).then((sText) => ["true true", "false false"].includes(sText));  // => true
