// VERSION-DEPENDENT: top-level await, ES2022, Baseline newly available (2026-09-14)

import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";

// Helper: Run a Function in a Second Node.js Process, as a CommonJS Script
function runNode(work) {
    const aArguments = ["--input-type=commonjs", "--eval", `(${work})()`];
    const oResult = spawnSync(process.execPath, aArguments, { encoding: "utf8" });
    return { Code: oResult.status, Output: toLine(oResult.stdout) };
}
function toLine(sOutput) {
    return sOutput.trim().split(/\r?\n/).join(", ");
}

// Exit Code: Set It, Then Let the Process End by Itself
runNode(() => {
    process.exitCode = 2;
    setTimeout(() => console.log("saved"), 10);
});  // => { Code: 2, Output: "saved" }

// Trap: process.exit() Drops All Work That Still Waits
runNode(() => {
    setTimeout(() => console.log("saved"), 10);
    process.exit(2);
});  // => { Code: 2, Output: "" }

// Exit Code: What Node.js Sets Itself
runNode(() => {
    throw new Error("no database");
});  // => { Code: 1, Output: "" }

runNode(() => {
    process.exitCode = 5;
    throw new Error("no database");  // an uncaught error replaces the 5
});  // => { Code: 1, Output: "" }

runNode(() => {
    Promise.reject(new Error("no database"));  // nobody handles it
});  // => { Code: 1, Output: "" }

// Trap: A Top-Level await That Never Settles Ends the Process
// NOTE: It runs as an ES module. A waiting promise does not keep the process alive, only work such as a timer does.
spawnSync(process.execPath, ["--input-type=module", "--eval", "await new Promise(() => {});"]).status;  // => 13

// Events: beforeExit Comes Only When Nothing Is Left to Do
runNode(() => {
    process.on("beforeExit", (iCode) => console.log(`beforeExit ${iCode}`));
    process.on("exit", (iCode) => console.log(`exit ${iCode}`));
    console.log("work");
});  // => { Code: 0, Output: "work, beforeExit 0, exit 0" }

runNode(() => {
    process.on("beforeExit", (iCode) => console.log(`beforeExit ${iCode}`));
    process.on("exit", (iCode) => console.log(`exit ${iCode}`));
    process.exit(3);
});  // => { Code: 3, Output: "exit 3" }

// Trap: A Listener for exit Can Only Do Synchronous Work
runNode(() => {
    process.on("exit", () => {
        console.log("last line");
        setTimeout(() => console.log("sent to the log server"), 0);  // never runs
    });
});  // => { Code: 0, Output: "last line" }

// Trap: With a Listener for uncaughtException the Process Goes On
// NOTE: The change stopped halfway, and the next request reads the wrong total. The exit code is even 0.
runNode(() => {
    const oAccount = { Booked: 0, Total: 0 };
    process.on("uncaughtException", (oError) => console.log(oError.message));
    setTimeout(() => console.log(`next request reads ${oAccount.Booked} and ${oAccount.Total}`), 10);
    oAccount.Booked += 50;
    throw new Error("connection lost");
});  // => { Code: 0, Output: "connection lost, next request reads 50 and 0" }

// Last Resort: Write One Line Synchronously, Then End
runNode(() => {
    const { writeSync } = require("node:fs");
    process.on("uncaughtException", (oError, sOrigin) => {
        writeSync(process.stdout.fd, `${sOrigin}: ${oError.message}\n`);
        process.exit(1);
    });
    Promise.reject(new Error("connection lost"));
});  // => { Code: 1, Output: "unhandledRejection: connection lost" }

// Monitor: Log the Error w/out Changing the End of the Process
runNode(() => {
    process.on("uncaughtExceptionMonitor", (oError) => console.log(`log ${oError.message}`));
    throw new Error("connection lost");
});  // => { Code: 1, Output: "log connection lost" }

// Trap: An Error Inside the Last Resort Has Its Own Code
runNode(() => {
    process.on("uncaughtException", (oError) => oError.details.text.trim());
    throw new Error("connection lost");
});  // => { Code: 7, Output: "" }

// Environment: Every Value Is a Text
runNode(() => {
    process.env.DEBUG = false;       // stored as "false"; deprecated, assign a text
    process.env.CACHE = undefined;   // stored as "undefined", use delete instead
    console.log(Boolean(process.env.DEBUG));
    console.log(typeof process.env.CACHE);
});  // => { Code: 0, Output: "true, string" }

// Environment: Read, Check and Convert Once at the Start
// NOTE: The error lists all problems at once, and names the variables but not their values.
function readConfig(oEnv) {
    const aProblems = [];
    const iPort = Number(oEnv.PORT ?? "8080");
    if (!Number.isInteger(iPort) || iPort < 1 || iPort > 65535) {
        aProblems.push("PORT is not a port number");
    }
    if (!oEnv.DATABASE_URL) {
        aProblems.push("DATABASE_URL is missing");
    }
    if (!["true", "false", undefined].includes(oEnv.DEBUG)) {
        aProblems.push("DEBUG must be true or false");
    }
    if (aProblems.length > 0) {
        throw new Error(aProblems.join("; "));
    }
    return Object.freeze({ Port: iPort, DatabaseURL: oEnv.DATABASE_URL, Debug: oEnv.DEBUG === "true" });
}
function getProblems(oEnv) {
    try {
        return readConfig(oEnv) && "none";
    } catch (oError) {
        return oError.message;
    }
}
readConfig({ DATABASE_URL: "db.example", DEBUG: "false" }).Debug;  // => false
getProblems({ DATABASE_URL: "db.example" });                       // => none
getProblems({ PORT: "80a" });                                      // => PORT is not a port number; DATABASE_URL is missing

// Shutdown: No New Work, Finish the Running Work, Close, End by Itself
// NOTE: The interval stands for a server that waits for requests, finishOrder for a request that is still running.
function startServer(iWorkTime) {
    const oServer = setInterval(() => {}, 1000);
    const finishOrder = () => new Promise((resolve) => {
        setTimeout(resolve, iWorkTime);
    });
    let bStopping = false;

    async function shutDown(sReason) {
        if (bStopping) {
            return;  // a second signal must not start the steps again
        }
        bStopping = true;
        console.log(`stop by ${sReason}`);
        setTimeout(() => {
            console.log("too slow");
            process.exit(1);
        }, 300).unref();  // the time limit itself does not keep the process alive

        clearInterval(oServer);
        await finishOrder();
        console.log("order saved");
        process.disconnect();  // the last open connection, so the process ends with code 0
    }
    process.on("SIGTERM", shutDown);  // sent by a supervisor or container
    process.on("SIGINT", shutDown);   // Ctrl+C in the terminal
    process.on("message", shutDown);  // sent by a parent process, works on every system
    process.send("ready");
}

// Shutdown: Started by a Message, Because Windows Has No Signals
// NOTE: oChild.kill("SIGTERM") ends the process on Windows at once, without the listener. See Process.md.
async function stopServer(iWorkTime) {
    const aArguments = ["--input-type=commonjs", "--eval", `(${startServer})(${iWorkTime})`];
    const oChild = spawn(process.execPath, aArguments, { stdio: ["ignore", "pipe", "inherit", "ipc"] });
    let sOutput = "";
    oChild.stdout.setEncoding("utf8").on("data", (sText) => {
        sOutput += sText;
    });
    await once(oChild, "message");
    oChild.send("message");
    oChild.send("message");
    const [iCode] = await once(oChild, "close");
    return { Code: iCode, Output: toLine(sOutput) };
}
stopServer(20);      // => { Code: 0, Output: "stop by message, order saved" }
stopServer(60_000);  // => { Code: 1, Output: "stop by message, too slow" }

// Signal 0: Ask Whether a Process Exists, It Receives Nothing
process.kill(process.pid, 0);  // => true
