// VERSION-DEPENDENT: TracingChannel, experimental in Node.js 24, stable in 26; built-in HTTP channels, experimental (stability 1)

import { spawnSync } from "node:child_process";
import diagnostics from "node:diagnostics_channel";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";

// Helper: Run a Function in a Second Node.js Process with Its Own Options and Environment
// NOTE: The function is sent as text, so it sees nothing of this file.
function runNode(work, aOptions = [], oEnv = {}) {
    const aArgs = [...aOptions, "--input-type=commonjs", "--eval", `(${work})()`];
    const oResult = spawnSync(process.execPath, aArgs, { encoding: "utf8", env: { ...process.env, ...oEnv } });
    return { Code: oResult.status, Out: oResult.stdout.trim(), Err: oResult.stderr.trim() };
}

// Channel: The Code Reports What Happens, Without Knowing Who Listens
// NOTE: Create the channel once per file. Without a listener, the "if" is almost free.
const oSavedChannel = diagnostics.channel("shop:order:saved");

function saveOrder(oOrder) {
    if (oSavedChannel.hasSubscribers) {
        oSavedChannel.publish({ ID: oOrder.ID, Items: oOrder.Items.length });  // no customer data
    }
    return oOrder.ID;
}
const aSeen = [];
const onSaved = (oMessage, sName) => aSeen.push(`${sName} ${oMessage.ID}`);

saveOrder({ ID: 1, Items: ["Cup"] });                 // nobody listens
diagnostics.subscribe("shop:order:saved", onSaved);   // in another file, only the name is shared
saveOrder({ ID: 2, Items: ["Cup", "Plate"] });
diagnostics.unsubscribe("shop:order:saved", onSaved);  // => true
aSeen;                                                 // => ["shop:order:saved 2"]

// Trap: An Error in a Listener Does Not Reach publish(), It Ends the Process
// NOTE: The listener runs at once, inside publish(). A slow listener makes the request slow.
const oFailed = runNode(() => {
    const oChannel = require("node:diagnostics_channel").channel("shop:order:saved");
    oChannel.subscribe((oMessage) => oMessage.Customer.Name);
    try {
        oChannel.publish({ ID: 1 });
        console.log("publish went on");
    } catch {
        console.log("never here");
    }
    setTimeout(() => console.log("never here"), 50);
});
[oFailed.Code, oFailed.Out];  // => [1, "publish went on"]

// TracingChannel: Start, End and Error of One Action, w/ One Shared Object
// NOTE: "end" is the end of the synchronous part. The result arrives with "asyncStart" and "asyncEnd".
async function traceEvents(sName, pay) {
    const oPayChannel = diagnostics.tracingChannel(sName);
    const aEvents = [];
    const add = (sEvent) => ({ error, result }) => aEvents.push(`${sEvent} ${error?.message ?? result ?? "-"}`);
    const oListeners = {
        start: add("start"), end: add("end"),
        asyncStart: add("asyncStart"), asyncEnd: add("asyncEnd"), error: add("error")
    };
    oPayChannel.subscribe(oListeners);
    await oPayChannel.tracePromise(pay, { ID: 7 }).catch(() => {});
    oPayChannel.unsubscribe(oListeners);
    return aEvents;
}
traceEvents("shop:pay", async () => "paid");
// => ["start -", "end -", "asyncStart paid", "asyncEnd paid"]
traceEvents("shop:refund", async () => { throw new Error("card refused"); });
// => ["start -", "end -", "error card refused", "asyncStart card refused", "asyncEnd card refused"]

// Built-In Channels: Watch the Requests of a Server Without Changing Its Code
// NOTE: The message holds the real request. Never log it as a whole: the headers contain cookies and tokens,
//       and the part after "?" can contain them too.
async function watchRequests() {
    const aLog = [];
    const onFinish = ({ request, response }) => {
        aLog.push(`${request.method} ${request.url.split("?")[0]} ${response.statusCode}`);
    };
    const oServer = http.createServer((request, response) => response.end("ok")).listen(0, "127.0.0.1");
    await once(oServer, "listening");

    diagnostics.subscribe("http.server.response.finish", onFinish);
    const sURL = `http://127.0.0.1:${oServer.address().port}/orders?token=example-token-1`;
    await (await fetch(sURL, { headers: { Authorization: "Bearer example-token-2" } })).text();
    await nextTurn();
    diagnostics.unsubscribe("http.server.response.finish", onFinish);

    oServer.close();
    oServer.closeAllConnections();
    return aLog;
}
watchRequests();  // => ["GET /orders 200"]

// Diagnostic Report: The State of the Process as an Object
// NOTE: getReport() stops the thread for some milliseconds, so do not call it for each request.
const oReport = process.report.getReport(new Error("order 7 is stuck"));

oReport.header.nodejsVersion === process.version;  // => true
oReport.javascriptStack.message;                   // => Error: order 7 is stuck
Object.keys(oReport).includes("libuv");            // => true (open files, timers and connections)
oReport.javascriptHeap.usedMemory > 0;             // => true

// Trap: A Report Contains Secrets, in Three Places
// NOTE: The first line runs with the default settings, the second one without environment and network.
function findSecrets(aOptions) {
    return runNode(() => {
        const oError = Object.assign(new Error("payment failed"), { Token: "example-token-3" });
        const oContent = process.report.getReport(oError);
        const has = (xPart, sText) => JSON.stringify(xPart ?? "").includes(sText);
        console.log([
            has(oContent.environmentVariables, "example-token-1") && "environment",
            has(oContent.header.commandLine, "example-token-2") && "command line",
            has(oContent.javascriptStack, "example-token-3") && "error"
        ].filter(Boolean).join(", "));
    }, [...aOptions, "--title=example-token-2"], { SHOP_TOKEN: "example-token-1" }).Out;
}
findSecrets([]);                                                    // => environment, command line, error
findSecrets(["--report-exclude-env", "--report-exclude-network"]);  // => command line, error

// Diagnostic Report: Pass On Only the Parts You Have Chosen
// NOTE: A list of allowed fields stays safe when a new version adds a field. The full report stays on the server.
function pickReport({ header, javascriptStack, javascriptHeap, resourceUsage }) {
    return {
        Time: header.dumpEventTime,
        Version: header.nodejsVersion,
        Message: javascriptStack.message,
        Stack: javascriptStack.stack,
        HeapUsed: javascriptHeap.usedMemory,
        HeapLimit: javascriptHeap.memoryLimit,
        CPU: resourceUsage.cpuConsumptionPercent
    };
}
Object.keys(pickReport(oReport));
// => ["Time", "Version", "Message", "Stack", "HeapUsed", "HeapLimit", "CPU"]

// Diagnostic Report: Written by Node.js When an Error Ends the Process
// NOTE: Without --report-directory, the file lands in the current folder, perhaps one that a web server shows.
async function reportCrash() {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "guide-"));
    try {
        const oResult = runNode(() => { throw new Error("no connection"); }, [
            "--report-uncaught-exception", "--report-exclude-env", "--report-exclude-network",
            `--report-directory=${sFolder}`, "--report-filename=crash.json"
        ]);
        const oCrash = JSON.parse(await readFile(path.join(sFolder, "crash.json"), "utf8"));
        return [oResult.Code, oCrash.header.trigger, "environmentVariables" in oCrash];
    } finally {
        await rm(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
reportCrash();  // => [1, "Exception", false]

// debuglog: Messages That Are Off until NODE_DEBUG Names Them
// NOTE: They go to stderr with the process ID. The arguments are built also when the log is off: ask "enabled" first.
function useDebugLog() {
    const log = require("node:util").debuglog("shop");
    let iBuilt = 0;
    const describeOrder = () => {
        iBuilt += 1;
        return "order 7";
    };
    log("saved: %s", describeOrder());
    if (log.enabled) {
        log("checked: %s", describeOrder());
    }
    console.log(iBuilt);
}
const removeID = (sText) => sText.replaceAll(/ \d+:/g, ":");

const oOff = runNode(useDebugLog);
[oOff.Out, oOff.Err];                                    // => ["1", ""]
const oOn = runNode(useDebugLog, [], { NODE_DEBUG: "shop" });
[oOn.Out, ...removeID(oOn.Err).split(/\r?\n/)];          // => ["2", "SHOP: saved: order 7", "SHOP: checked: order 7"]

// Warning: The Event Has the Stack, the Normal Output Has Not
function useOldPrice() {
    const { deprecate } = require("node:util");
    const getPrice = deprecate(() => 5, "getPrice() is old, use readPrice()", "SHOP001");
    process.on("warning", (oWarning) => {
        console.log(oWarning.name, oWarning.code, oWarning.stack.includes("useOldPrice"));
    });
    getPrice();
    getPrice();  // the same code is reported only once
}
const oWarned = runNode(useOldPrice);
oWarned.Out;                          // => DeprecationWarning SHOP001 true
oWarned.Err.includes("useOldPrice");  // => false

// Warning: Show the Stack, Hide One Code, or Stop in a Test Run
// NOTE: --disable-warning hides one warning, --no-warnings hides also those that you have not seen yet.
runNode(useOldPrice, ["--trace-warnings"]).Err.includes("useOldPrice");   // => true
runNode(useOldPrice, ["--disable-warning=SHOP001"]).Err === "";           // => true
runNode(useOldPrice, ["--throw-deprecation"]).Code;                       // => 1
