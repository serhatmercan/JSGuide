import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

// parseArgs: Options and Positionals
// NOTE: Without args it reads process.argv and skips the first two entries, the path of Node.js and of the program.
const oOptions = {
    help: { type: "boolean", short: "h", default: false },
    limit: { type: "string", short: "l", default: "10" },
    tag: { type: "string", multiple: true, default: [] },
    color: { type: "boolean", default: true }
};
function readArguments(...aInput) {
    const oConfig = { args: aInput, options: oOptions, allowPositionals: true, allowNegative: true };
    const { values, positionals } = parseArgs(oConfig);
    return { ...values, Files: positionals };
}
readArguments("a.txt", "-l", "5", "--tag=new", "--tag", "red", "b.txt");
// => { limit: "5", tag: ["new", "red"], help: false, color: true, Files: ["a.txt", "b.txt"] }

readArguments("--no-color").color;    // => false (needs allowNegative)
readArguments("--", "--help").Files;  // => ["--help"] (after "--" everything is a positional)

// Errors: Unknown or Incomplete Options Throw
// NOTE: Keep strict on. With strict: false a misspelled option is accepted, and nobody notices.
function getCode(work) {
    try {
        return work();
    } catch (oError) {
        return oError.code ?? oError.message;
    }
}
getCode(() => readArguments("--limt=5"));       // => ERR_PARSE_ARGS_UNKNOWN_OPTION
getCode(() => readArguments("--limit"));        // => ERR_PARSE_ARGS_INVALID_OPTION_VALUE
getCode(() => readArguments("--help=yes"));     // => ERR_PARSE_ARGS_INVALID_OPTION_VALUE
getCode(() => parseArgs({ args: ["a.txt"] }));  // => ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL

// Trap: A Value That Starts with "-" Needs "="
getCode(() => readArguments("--limit", "-5"));  // => ERR_PARSE_ARGS_INVALID_OPTION_VALUE
readArguments("--limit=-5").limit;              // => -5

// Values: Always Text, So Check and Convert Them
function toCount(sValue) {
    if (!/^\d+$/.test(sValue)) {
        throw new RangeError(`not a count: "${sValue}"`);
    }
    return Number(sValue);
}
toCount(readArguments("-l", "5").limit);                  // => 5
getCode(() => toCount(readArguments("--limit=").limit));  // => not a count: ""
Number("");                                               // => 0 (so Number() alone is no check)

// Helper: Run a Function as a Program, with Arguments and Input
function runProgram(work, { Arguments = [], Input = "", NodeOptions = [], Environment = {} } = {}) {
    const aArguments = [...NodeOptions, "--input-type=commonjs", "--eval", `(${work})()`, "--", ...Arguments];
    const oResult = spawnSync(process.execPath, aArguments, {
        input: Input, encoding: "utf8", env: { ...process.env, ...Environment }
    });
    return { Code: oResult.status, Output: toLine(oResult.stdout), Errors: toLine(oResult.stderr) };
}
function toLine(sOutput) {
    return sOutput.trim().split(/\r?\n/).join(", ");
}

// Program: Data to stdout, Messages to stderr, Result as the Exit Code
// NOTE: The next program in a pipe reads only stdout. A message there would be data for it.
// NOTE: Exit codes: 0 is success, everything else is a failure. 2 for wrong usage is a convention of many tools.
// NOTE: Set process.exitCode and let the program end. process.exit() can cut the output: see Process.js.
async function countWords() {
    const { createInterface } = require("node:readline");
    const { parseArgs } = require("node:util");
    let sMin;
    try {
        sMin = parseArgs({ options: { min: { type: "string", default: "1" } } }).values.min;
        if (!/^\d+$/.test(sMin)) {
            throw new RangeError(`--min needs a count, not "${sMin}"`);
        }
    } catch (oError) {
        console.error(`count: ${oError.message}`);
        console.error("usage: count [--min=<length>]");
        process.exitCode = 2;
        return;
    }
    let iWords = 0;
    for await (const sLine of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
        iWords += sLine.split(/\s+/).filter((sWord) => sWord !== "" && sWord.length >= Number(sMin)).length;
    }
    console.error("done");
    console.log(iWords);
    process.exitCode = iWords > 0 ? 0 : 1;
}
runProgram(countWords, { Input: "one two\nthree\n" });
// => { Code: 0, Output: "3", Errors: "done" }

runProgram(countWords, { Input: "one two\r\nthree", Arguments: ["--min=4"] });
// => { Code: 0, Output: "1", Errors: "done" }

runProgram(countWords, { Input: "" });  // => { Code: 1, Output: "0", Errors: "done" }

runProgram(countWords, { Arguments: ["--min=four"] }).Errors;
// => count: --min needs a count, not "four", usage: count [--min=<length>]

runProgram(countWords, { Arguments: ["--max=4"] });
// => { Code: 2, Output: "", Errors: "count: Unknown option '--max', usage: count [--min=<length>]" }

// Terminal or Pipe: Colors, Progress and Questions Only for a Person
runProgram(() => console.log(Boolean(process.stdin.isTTY), Boolean(process.stdout.isTTY))).Output;  // => false false

// Trap: In a Pipe, a Second question() Never Gets Its Answer
// NOTE: Both lines arrive at once. The second one comes before anybody asks for it and is lost. The program then ends
//       in the middle, with exit code 0. Questions go to stderr, so stdout has only the data.
runProgram(async () => {
    const oReader = require("node:readline/promises").createInterface({ input: process.stdin, output: process.stderr });
    const sName = await oReader.question("Name? ");
    const sCity = await oReader.question("City? ");
    console.log(sName, sCity);
    oReader.close();
}, { Input: "Anna\nBern\n" });  // => { Code: 0, Output: "", Errors: "Name? City?" }

// Several Answers: Take Them from One Iterator
runProgram(async () => {
    const oReader = require("node:readline").createInterface({ input: process.stdin });
    const oLines = oReader[Symbol.asyncIterator]();  // create it at once, before the first await
    const ask = async (sQuestion) => {
        process.stderr.write(sQuestion);
        const { value: sAnswer, done: bEnd } = await oLines.next();
        if (bEnd) {
            throw new Error("no answer");
        }
        return sAnswer;
    };
    console.log(await ask("Name? "), await ask("City? "));
    oReader.close();
}, { Input: "Anna\nBern\n" });  // => { Code: 0, Output: "Anna Bern", Errors: "Name? City?" }

// Helper: A File with Sample Values in a Temporary Folder
function withFiles(oFiles, useFolder) {
    const sFolder = mkdtempSync(path.join(os.tmpdir(), "guide-"));
    try {
        for (const [sName, sContent] of Object.entries(oFiles)) {
            writeFileSync(path.join(sFolder, sName), sContent);
        }
        return useFolder((sName) => path.join(sFolder, sName));
    } finally {
        rmSync(sFolder, { recursive: true, force: true, maxRetries: 3 });
    }
}
const oFiles = {
    "example.env": "# sample\nGUIDE_PORT=8080\nGUIDE_DEBUG=false\nGUIDE_KEY=abc#def\nGUIDE_QUOTED=\"abc#def\"\n",
    "local.env": "GUIDE_PORT=9090\n"
};

// --env-file: Variables Are There Before the Program Starts
// NOTE: Such a file often holds secrets. Never commit it; commit an example with sample values.
// NOTE: --env-file and loadEnvFile() are stable since Node.js 24.10, before they were experimental.
const printPort = () => console.log(process.env.GUIDE_PORT);

withFiles(oFiles, (getPath) => runProgram(printPort, {
    NodeOptions: [`--env-file=${getPath("example.env")}`]
}).Output);  // => 8080

// Precedence: A Variable That Is Already Set Wins
// NOTE: So the server or the shell can always replace a value of the file.
withFiles(oFiles, (getPath) => runProgram(printPort, {
    NodeOptions: [`--env-file=${getPath("example.env")}`], Environment: { GUIDE_PORT: "1234" }
}).Output);  // => 1234

// Trap: With Two Files, the Option and the Function Decide Differently
// NOTE: With --env-file the last file wins. loadEnvFile() sees the values of the first call as already set.
withFiles(oFiles, (getPath) => runProgram(printPort, {
    NodeOptions: [`--env-file=${getPath("example.env")}`, `--env-file=${getPath("local.env")}`]
}).Output);  // => 9090

withFiles(oFiles, (getPath) => runProgram(() => {
    process.argv.slice(1).forEach((sFile) => process.loadEnvFile(sFile));
    console.log(process.env.GUIDE_PORT);
}, { Arguments: [getPath("example.env"), getPath("local.env")] }).Output);  // => 8080

// Trap: Every Value Is Text, and "#" Starts a Comment
// NOTE: Put a password in quotes. Without them it can be cut, and the login fails for no visible reason.
withFiles(oFiles, (getPath) => runProgram(() => {
    const { GUIDE_DEBUG, GUIDE_KEY, GUIDE_QUOTED } = process.env;
    console.log(GUIDE_DEBUG ? "debug is on" : "debug is off", GUIDE_KEY, GUIDE_QUOTED);
}, { NodeOptions: [`--env-file=${getPath("example.env")}`] }).Output);  // => debug is on abc abc#def

// Missing File: The Program Does Not Start
// NOTE: --env-file-if-exists goes on without the file.
withFiles({}, (getPath) => runProgram(printPort, {
    NodeOptions: [`--env-file=${getPath("example.env")}`]
}).Code);  // => 9
