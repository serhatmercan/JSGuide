import { exec, execFile, fork, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const execAsync = promisify(exec);

// Helper: The Arguments That Run a Function in a Second Node.js Process
// NOTE: The function is sent as text, so it cannot see any variable from here. process.execPath is this Node.js.
const toArguments = (work, ...aInput) => ["--input-type=commonjs", "--eval", `(${work})()`, "--", ...aInput];

// execFile: Short Output, No Shell
// NOTE: The arguments are a list and arrive as they are. Never build one command text from input: see Injection.js.
const printArguments = () => console.log(process.argv.slice(1).join("|"));

execFileAsync(process.execPath, toArguments(printArguments, "my file.txt", "$HOME; %PATH%"))
    .then((oResult) => oResult.stdout.trim());  // => my file.txt|$HOME; %PATH%

// Trap: exec Starts a Shell, and the Shell Splits the Text
// NOTE: One file name became two arguments. In a shell, input can also start other programs. Use execFile or spawn.
// NOTE: On Windows, npm and other tools are .cmd files. They need a shell; without one the start fails with EINVAL.
//       For a tool written in JavaScript, start its .js file with process.execPath instead.
execAsync(`"${process.execPath}" --print "process.argv.length - 1" my file.txt`)
    .then((oResult) => oResult.stdout.trim());  // => 2

// Exit Code: Not 0 Is an Error, and the Output Is Still There
execFileAsync(process.execPath, toArguments(() => {
    console.log("2 of 3 files copied");
    console.error("disk full");
    process.exitCode = 3;
})).catch((oError) => [oError.code, oError.stdout.trim(), oError.stderr.trim()]);
// => [3, "2 of 3 files copied", "disk full"]

// Trap: A Program That Cannot Start Has No Exit Code
// NOTE: The code is a text then. With spawn it is an "error" event, which ends your process if nobody listens.
execFileAsync("no-such-program").catch((oError) => oError.code);  // => ENOENT

once(spawn("no-such-program"), "spawn").catch((oError) => oError.syscall);  // => spawn no-such-program

// Trap: execFile and exec Keep the Whole Output in Memory, by Default Up to 1 MiB
// NOTE: At the limit the child is ended and the rest is lost. Use spawn for long output.
execFileAsync(process.execPath, toArguments(() => console.log("x".repeat(5000))), { maxBuffer: 1000 })
    .catch((oError) => [oError.code, oError.stdout.length]);  // => ["ERR_CHILD_PROCESS_STDIO_MAXBUFFER", 1000]

// spawn: Input and Output Are Streams
// NOTE: Wait for "close", not for "exit": after "exit" the last output can still be on its way.
async function runChild(oChild, sInput = "") {
    oChild.stdin.on("error", () => {});  // the child may end before it has read everything
    oChild.stdin.end(sInput);            // without end() a child that reads its input never stops
    const [sOutput, sErrors, [iCode, sSignal]] = await Promise.all([
        text(oChild.stdout), text(oChild.stderr), once(oChild, "close")
    ]);
    return { Code: iCode, Signal: sSignal, Output: sOutput.trim(), Errors: sErrors.trim() };
}
const countLines = async () => {
    let iLines = 0;
    for await (const sLine of require("node:readline").createInterface({ input: process.stdin })) {
        iLines += sLine ? 1 : 0;
    }
    console.log(iLines);
};
runChild(spawn(process.execPath, toArguments(countLines)), "Anna\nJohn\nMary\n");
// => { Code: 0, Signal: null, Output: "3", Errors: "" }

// Trap: Nobody Reads the Output, So the Child Stops in the Middle
// NOTE: The pipe between the two processes holds only a limited amount. Read it, or set stdio to "ignore" or "inherit".
const writeMuch = () => process.stdout.write("x".repeat(5_000_000));

async function waitWithoutReading(oOptions) {
    const oChild = spawn(process.execPath, toArguments(writeMuch), oOptions);
    const oClosed = once(oChild, "close");
    const sState = await Promise.race([oClosed.then(() => "ended"), wait(500, "still running")]);
    oChild.stdout?.resume();  // reads and drops the rest
    const [iCode] = await oClosed;
    return `${sState}, then ${iCode}`;
}
waitWithoutReading({});  // => still running, then 0

once(spawn(process.execPath, toArguments(writeMuch), { stdio: "ignore" }), "close");  // => [0, null]

// Environment: env Replaces All Variables
process.env.GUIDE_STAGE = "test";
const printStage = () => console.log(process.env.GUIDE_STAGE, process.env.GUIDE_MODE);

runChild(spawn(process.execPath, toArguments(printStage), { env: { GUIDE_MODE: "fast" } }))
    .then((oResult) => oResult.Output);  // => undefined fast
runChild(spawn(process.execPath, toArguments(printStage), { env: { ...process.env, GUIDE_MODE: "fast" } }))
    .then((oResult) => oResult.Output);  // => test fast

// Signal: A Child That Was Ended from Outside Has No Exit Code
// NOTE: kill() only sends the signal. On Linux and macOS the child can listen for SIGTERM, clean up and go on.
//       Windows has no signals: the child ends at once and its listener never runs. To stop a child in the same way
//       everywhere, send it a message (see fork below).
// NOTE: kill() reaches only this child. Programs that the child has started can go on.
const runForever = () => setInterval(() => {}, 1000);

async function stopChild() {
    const oChild = spawn(process.execPath, toArguments(runForever));
    await once(oChild, "spawn");
    oChild.kill();
    return once(oChild, "close");
}
stopChild();  // => [null, "SIGTERM"]

// Time Limit: The Child Is Ended, and the Error Says So Only Indirectly
// NOTE: Since Node.js 26.14 there is also oError.timedOut. On Linux and macOS a child that listens for SIGTERM can
//       ignore the limit; killSignal: "SIGKILL" cannot be ignored.
execFileAsync(process.execPath, toArguments(runForever), { timeout: 300 })
    .catch((oError) => [oError.killed, oError.signal, oError.code]);  // => [true, "SIGTERM", null]

// Cancel: The Same Signal as for fetch
// NOTE: The promise rejects when the child gets the signal, which can be before the child has ended.
async function cancelChild() {
    const oController = new AbortController();
    const oResult = execFileAsync(process.execPath, toArguments(runForever), { signal: oController.signal });
    setTimeout(() => oController.abort(), 100);
    try {
        return await oResult;
    } catch (oError) {
        const [iCode, sSignal] = await once(oResult.child, "close");
        return [oError.name, iCode, sSignal];
    }
}
cancelChild();  // => ["AbortError", null, "SIGTERM"]

// fork: A Second Node.js Program and Messages in Both Directions
// NOTE: Use it for a program that needs its own memory or that may crash. For calculations a worker thread is often
//       enough, and it can share memory with you: see WorkerThreads.js.
// NOTE: The race matters. A child that ends without an answer sends no message, and await would never return.
function answerMessages() {
    process.on("message", (oMessage) => {
        if (oMessage.Task === "crash") {
            process.exit(3);
        }
        process.send({ IsDate: oMessage.When instanceof Date, Keys: Object.keys(oMessage).length });
    });
    process.on("disconnect", () => {
        process.exitCode = 7;  // clean up here, this works on every system
    });
}
async function askChild(sFile, oMessage, oOptions = {}) {
    const oChild = fork(sFile, oOptions);
    const oExit = once(oChild, "exit");
    oChild.send(oMessage);
    const xAnswer = await Promise.race([
        once(oChild, "message").then(([xMessage]) => xMessage),
        oExit.then(([iCode]) => `no answer, code ${iCode}`)
    ]);
    if (oChild.connected) {
        oChild.disconnect();  // the open channel keeps both processes alive
    }
    const [iCode] = await oExit;
    return [xAnswer, iCode];
}
async function withProgram(work, useFile) {
    const sFolder = await mkdtemp(path.join(os.tmpdir(), "guide-"));
    try {
        const sFile = path.join(sFolder, "program.cjs");
        await writeFile(sFile, `(${work})();`);
        return await useFile(sFile);
    } finally {
        await rm(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
const oMessage = { Task: "check", When: new Date(0), Note: undefined };

withProgram(answerMessages, (sFile) => askChild(sFile, oMessage));  // => [{ IsDate: false, Keys: 2 }, 7]

// fork: Messages Are JSON, Unless You Choose Structured Clone
withProgram(answerMessages, (sFile) => askChild(sFile, oMessage, { serialization: "advanced" }));
// => [{ IsDate: true, Keys: 3 }, 7]

withProgram(answerMessages, (sFile) => askChild(sFile, { Task: "crash" }));  // => ["no answer, code 3", 3]

// Trap: The Sync Functions Block the Whole Process
// NOTE: Fine in a script or at the start of a program, not in a server.
function countTicksDuringSync() {
    let iTicks = 0;
    const iTimer = setInterval(() => {
        iTicks += 1;
    }, 1);
    spawnSync(process.execPath, toArguments(() => setTimeout(() => {}, 100)));
    clearInterval(iTimer);
    return iTicks;
}
countTicksDuringSync();  // => 0
