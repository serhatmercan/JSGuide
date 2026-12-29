// Used by run_examples_hook.mjs and run_browser_examples.mjs: finds the "// => " comments of an example and wraps the
// statements that they describe, so that these call __example.begin() and __example.end(). Do not run it on its own.
import vm from "node:vm";

const NAME = "[A-Za-z_$][\\w$]*";

// ---------- compare ----------
export const normalize = (sText) => sText.trim().replace(/['`]/g, "\"").replace(/\s+/g, " ").replace(/([[{(]) /g, "$1").replace(/ ([\]})])/g, "$1");
export const unquote = (sText) => sText.replace(/^"([^"]*)"$/, "$1");
export const withoutExplanation = (sText) => sText.replace(/\s+\((?:[^()]|\([^()]*\))*\)$/, "");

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
function findComments(aLines, aProblems) {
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

// oComments gets line => { text, names, sample }, aProblems gets [line, text]
export function instrument(sSource, oComments, aProblems) {
    const aLines = sSource.split(/\r?\n/);
    // from the end of the file to its start, so that an outer statement is wrapped after the lines inside it
    for (const { line, last, end, text } of findComments(aLines, aProblems).reverse()) {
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
