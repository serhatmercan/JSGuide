// Loaded by run_examples.py with `node --import`. Do not run it on its own.
//
// It instruments one example in memory: every statement with a "// => " comment reports its value and what
// it prints. The comment is compared at once, because later lines may change the same object. The file on
// disk stays as it is. Environment: JSGUIDE_FILE (the example) and JSGUIDE_RESULT (the JSON file to write).
import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { formatWithOptions, inspect, isDeepStrictEqual, types } from "node:util";
import vm from "node:vm";

const FILE = path.resolve(process.env.JSGUIDE_FILE);
const INSPECT = { depth: null, breakLength: Infinity, maxArrayLength: null, maxStringLength: null };
const LITERAL = /^(?:[[{"'`]|-?\d|(?:true|false|null|undefined|NaN|-?Infinity)$)/;
const NAME = "[A-Za-z_$][\\w$]*";

const oStorage = new AsyncLocalStorage();
const oComments = new Map(); // line => { text, names, sample }
const oPasses = new Map();   // line => [{ ok, shown, printed }]
const aProblems = [];
let oUncaught = null;

// ---------- compare ----------
const normalize = (sText) => sText.trim().replace(/['`]/g, "\"").replace(/\s+/g, " ").replace(/([[{(]) /g, "$1").replace(/ ([\]})])/g, "$1");
const unquote = (sText) => sText.replace(/^"([^"]*)"$/, "$1");
const show = (xValue) => {
    if (typeof xValue === "string") return JSON.stringify(xValue);
    if (types.isNativeError(xValue)) return `${xValue.name}: ${xValue.message}`;
    if (types.isDate(xValue)) return String(xValue);
    return inspect(xValue, INSPECT);
};
// `[<empty>, 1]` and `["h", index: 0, groups: undefined]` are how consoles show holes and match results
const showArray = (aValue) => {
    const aParts = Array.from(aValue, (xItem, i) => (i in aValue ? show(xItem) : "<empty>"));
    const aExtra = Object.keys(aValue).filter((sKey) => !/^\d+$/.test(sKey)).map((sKey) => `${sKey}: ${show(aValue[sKey])}`);
    return `[${[...aParts, ...aExtra].join(", ")}]`;
};
const withoutExplanation = (sText) => sText.replace(/\s+\((?:[^()]|\([^()]*\))*\)$/, "");

function matches(sComment, xValue) {
    for (const sText of new Set([sComment, withoutExplanation(sComment)])) {
        if (LITERAL.test(sText)) {
            try {
                if (isDeepStrictEqual(vm.runInThisContext(`(${sText})`), xValue)) return true;
            } catch { /* not a literal, compare the text */ }
        }
        const aShown = [show(xValue)];
        if (typeof xValue === "string") aShown.push(xValue);
        if (Array.isArray(xValue)) aShown.push(showArray(xValue));
        if (aShown.some((sShown) => unquote(normalize(sShown)) === unquote(normalize(sText)))) return true;
    }
    return false;
}

const textOf = (aArguments) => (aArguments.length === 1 && typeof aArguments[0] !== "string" ? show(aArguments[0]) : formatWithOptions(INSPECT, ...aArguments));
const joined = (sComment, aTexts) => [" ", ", ", "\n"].some((sGlue) => matches(sComment, aTexts.join(sGlue)));

function printedMatches(sComment, aPrinted) {
    if (aPrinted.length === 0) return false;
    if (aPrinted.length === 1 && aPrinted[0].length === 1 && matches(sComment, aPrinted[0][0])) return true;
    return joined(sComment, aPrinted.map(textOf));
}

// ---------- called by the instrumented code ----------
const record = (iLine) => {
    const oPass = { ok: false, shown: "", printed: [] };
    if (!oPasses.has(iLine)) oPasses.set(iLine, []);
    oPasses.get(iLine).push(oPass);
    return oPass;
};

globalThis.__example = {
    begin(iLine) {
        const oFrame = { pass: record(iLine), parent: oStorage.getStore() };
        oStorage.enterWith(oFrame);
        return oFrame;
    },
    end(iLine, oFrame, xValue, bValue, readNames) {
        oStorage.enterWith(oFrame.parent);
        const { text, names, sample } = oComments.get(iLine);
        const oPass = oFrame.pass;
        if (sample) {
            oPass.ok = true;
        } else if (names) {
            let oActual;
            try { oActual = readNames(); } catch (oError) { oActual = { error: oError }; }
            oPass.ok = names.every(([sName, sText]) => matches(sText, oActual[sName]));
            oPass.shown = Object.entries(oActual).map(([sName, xActual]) => `${sName} = ${show(xActual)}`).join(", ");
        } else if (bValue) {
            oPass.shown = show(xValue);
            oPass.ok = matches(text, xValue);
            if (types.isPromise(xValue)) {
                xValue.then((xSettled) => { oPass.shown = show(xSettled); oPass.ok ||= matches(text, xSettled); }, () => {});
            }
        }
        return xValue;
    }
};

for (const sMethod of ["log", "info", "debug", "warn", "error"]) {
    const print = console[sMethod].bind(console);
    console[sMethod] = (...aArguments) => {
        for (let oFrame = oStorage.getStore(); oFrame; oFrame = oFrame.parent) oFrame.pass.printed.push(aArguments);
        print(...aArguments);
    };
}

// ---------- instrument ----------
const compiles = (sCode) => {
    try { new vm.Script(sCode); return true; } catch { return false; }
};
const isStatement = (sCode) => compiles(`(async function* () {${sCode}\n})`);
const isExpression = (sCode) => compiles(`(async function* () { return (${sCode}\n); })`);

function parseComment(sText) {
    if (/\be\.g\./.test(sText)) return { text: sText, sample: true };
    if (!new RegExp(`^${NAME} = `).test(sText)) return { text: sText };
    return { text: sText, names: sText.split(new RegExp(`, (?=${NAME} = )`)).map((sPart) => sPart.split(/ = (.*)/s).slice(0, 2)) };
}

// Finds the comments: [{ line, last, end, text }], "last" is the line where the statement ends, "end" its length there
function findComments(aLines) {
    const aFound = [];
    let bBlock = false;
    aLines.forEach((sLine, i) => {
        if (bBlock) { bBlock = !sLine.includes("*/"); return; }
        if (/^\s*\/\*/.test(sLine)) { bBlock = !sLine.includes("*/"); return; }
        const oMatch = /^(.*?)\/\/\s*=>\s*(.*)$/.exec(sLine);
        if (!oMatch || (oMatch[1].trim() && /^\s*\/\//.test(oMatch[1]))) return;
        if (oMatch[1].trim()) { aFound.push({ line: i, last: i, end: oMatch[1].length, text: oMatch[2].trim() }); return; }
        // a comment on its own line belongs to the statement above; a block comment below it holds the result
        let sText = oMatch[2].trim();
        if (/^\s*\/\*/.test(aLines[i + 1] ?? "")) {
            const sRest = aLines.slice(i + 1).join("\n");
            sText = sRest.slice(sRest.indexOf("/*") + 2, sRest.indexOf("*/")).trim();
        }
        let iLast = i - 1;
        while (iLast >= 0 && !aLines[iLast].trim()) iLast--;
        if (iLast < 0) { aProblems.push([i + 1, "no statement above the comment"]); return; }
        aFound.push({ line: i, last: iLast, end: aLines[iLast].length, text: sText });
    });
    return aFound;
}

function instrument(sSource) {
    const aLines = sSource.split(/\r?\n/);
    // from the end of the file to its start, so that an outer statement is wrapped after the lines inside it
    for (const { line, last, end, text } of findComments(aLines).reverse()) {
        const iLine = line + 1;
        const oComment = parseComment(text);
        oComments.set(iLine, oComment);
        let iStart = last;
        const code = () => [...aLines.slice(iStart, last), aLines[last].slice(0, end)].join("\n");
        const body = () => code().replace(/^\s*export (?=const |let |var )/, "");
        while (iStart >= 0 && !(body().trim() && isStatement(body()))) iStart--;
        if (iStart < 0) { aProblems.push([iLine, "the statement before the comment was not understood"]); continue; }

        const sCode = code().trimEnd();
        const sIndent = /^\s*/.exec(sCode)[0];
        const sPlain = sCode.slice(sIndent.length).replace(/;$/, "");
        const oDeclaration = new RegExp(`^(?:export )?(?:const|let|var) (${NAME})\\s*=`).exec(sPlain);
        const bDeclaration = /^(?:export )?(?:const|let|var)\b/.test(sPlain);
        const sNames = oComment.names ? `, () => ({ ${oComment.names.map(([sName]) => sName).join(", ")} })` : "";
        const begin = `__example.begin(${iLine})`;
        let sNew;
        if (bDeclaration) {
            if (!oDeclaration && !oComment.names && !oComment.sample) { aProblems.push([iLine, "name the variables: // => sName = <value>"]); continue; }
            sNew = `const __f${iLine} = ${begin}; ${sPlain}; __example.end(${iLine}, __f${iLine}, ${oDeclaration?.[1] ?? "undefined"}, ${Boolean(oDeclaration)}${sNames});`;
        } else if (sPlain.startsWith("return ") && isExpression(sPlain.slice(7))) {
            sNew = `return __example.end(${iLine}, ${begin}, (${sPlain.slice(7)}), true${sNames});`;
        } else if (isExpression(sPlain)) {
            sNew = `__example.end(${iLine}, ${begin}, (${sPlain}), true${sNames});`;
        } else {
            sNew = `{ const __f = ${begin}; ${sPlain}; __example.end(${iLine}, __f, undefined, false${sNames}); }`;
        }
        aLines.splice(iStart, last - iStart + 1, ...(sIndent + sNew + aLines[last].slice(end)).split("\n"));
    }
    return aLines.join("\n");
}

registerHooks({
    load(sURL, oContext, nextLoad) {
        const oResult = nextLoad(sURL, oContext);
        if (sURL !== pathToFileURL(FILE).href) return oResult;
        const sSource = fs.readFileSync(fileURLToPath(sURL), "utf8");
        const bTypes = oResult.format.endsWith("-typescript");
        return {
            format: oResult.format.replace("-typescript", ""),
            source: instrument(bTypes ? stripTypeScriptTypes(sSource) : sSource),
            shortCircuit: true
        };
    }
});

// ---------- report ----------
process.on("uncaughtExceptionMonitor", (oError) => {
    oUncaught = types.isNativeError(oError) ? `${oError.name}: ${oError.message}` : show(oError);
});

process.on("exit", () => {
    let iCompared = 0;
    let iSamples = 0;
    const aDifferences = [...aProblems];
    for (const [iLine, { text, sample }] of oComments) {
        if (aProblems.some(([iProblem]) => iProblem === iLine)) continue;
        const aPasses = oPasses.get(iLine) ?? [];
        if (sample) { iSamples++; continue; }
        iCompared++;
        const aOwn = aPasses.map((oPass) => oPass.ok || printedMatches(text, oPass.printed));
        const aAll = aPasses.flatMap((oPass) => (oPass.printed.length ? oPass.printed.map(textOf) : [oPass.shown.replace(/^"(.*)"$/s, "$1")]));
        if (aPasses.length && (aOwn.every(Boolean) || (aPasses.length > 1 && joined(text, aAll)))) continue;
        aDifferences.push([iLine, aPasses.length ? `comment: ${text} | actual: ${aPasses[0].printed.length ? aAll.join(", ") : aPasses.map((oPass) => oPass.shown).join(", ")}` : `comment: ${text} | the line was not reached`]);
    }
    aDifferences.sort((a, b) => a[0] - b[0]);
    fs.writeFileSync(process.env.JSGUIDE_RESULT, JSON.stringify({ compared: iCompared, samples: iSamples, differences: aDifferences, uncaught: oUncaught }));
});
