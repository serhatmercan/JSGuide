// Started by run_browser_examples.py, once per file and browser. Without arguments it prints the two lists of
// browser_pages.mjs. Otherwise: <browser binary> <example> <empty folder for the profile> <seconds>.
//
// It serves the example from a server on 127.0.0.1, opens it in a new headless browser, and compares each "// => "
// comment with the real result. The file on disk stays as it is. The browser listens on a pipe, not on a port; it ends
// when this process ends, for whatever reason. Output: one line of JSON.
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { NOT_COVERED, PAGES } from "./browser_pages.mjs";
import { instrument, normalize, unquote, withoutExplanation } from "./example_comments.mjs";

const [BINARY, FILE, PROFILE, SECONDS] = process.argv.slice(2);
if (!BINARY) {
    console.log(JSON.stringify({ covered: Object.keys(PAGES), notCovered: NOT_COVERED }));
    process.exit();
}
const fDeadline = performance.now() + SECONDS * 1000;
const oPage = PAGES[FILE];
const wait = (iMilliseconds) => new Promise((resolve) => setTimeout(resolve, iMilliseconds));

// ---------- in the page ----------
function pageScript() {
    const aPasses = [];   // one entry per run of a statement with a result comment
    const aPrinted = [];  // printed outside of such a statement, for example later in a callback
    const aOpen = [];
    const show = (xValue) => {
        if (typeof xValue === "string") return JSON.stringify(xValue);
        if (typeof xValue === "function") return "[Function]";
        if (xValue instanceof Error || xValue instanceof DOMException) return `${xValue.name}: ${xValue.message}`;
        if (xValue instanceof Element) return xValue.outerHTML;
        if (xValue instanceof Node) return xValue.nodeName;
        if (xValue instanceof Date) return String(xValue);
        if (Array.isArray(xValue)) return `[${xValue.map(show).join(", ")}]`;
        if (xValue && typeof xValue === "object") {
            const aEntries = Object.entries(xValue).map(([sName, xPart]) => `${sName}: ${show(xPart)}`);
            return aEntries.length ? `{ ${aEntries.join(", ")} }` : "{}";
        }
        return Object.is(xValue, -0) ? "-0" : String(xValue);
    };
    const showOuter = (xValue) => (typeof xValue === "string" ? xValue : show(xValue));

    globalThis.__example = {
        ended: false,
        begin(iLine) {
            const oPass = { line: iLine, printed: [] };
            aPasses.push(oPass);
            aOpen.push(oPass);
            return oPass;
        },
        end(iLine, oPass, xValue, bValue, readNames) {
            aOpen.splice(aOpen.indexOf(oPass));
            if (bValue) {
                oPass.shown = showOuter(xValue);
                if (xValue instanceof Promise) xValue.then((xSettled) => { oPass.settled = showOuter(xSettled); }, () => {});
            }
            if (readNames) {
                oPass.names = readNames();
                for (const sName in oPass.names) oPass.names[sName] = showOuter(oPass.names[sName]);
            }
            return xValue;
        },
        read: () => JSON.stringify({ ended: __example.ended, passes: aPasses, printed: aPrinted })
    };
    const oCounts = {};
    const getText = (sMethod, aArguments) => {
        if (sMethod !== "count") return aArguments.map(showOuter).join(" ");
        const sLabel = aArguments[0] ?? "default";
        oCounts[sLabel] = (oCounts[sLabel] ?? 0) + 1;
        return `${sLabel}: ${oCounts[sLabel]}`;
    };
    for (const sMethod of ["log", "info", "debug", "warn", "error", "count"]) {
        const print = console[sMethod].bind(console);
        console[sMethod] = (...aArguments) => {
            const sText = getText(sMethod, aArguments);
            if (aOpen.length) aOpen.forEach((oPass) => oPass.printed.push(sText));
            else aPrinted.push(sText);
            print(...aArguments);
        };
    }
    requestAnimationFrame(() => requestAnimationFrame(() => fetch("/drawn")));
}

// ---------- server ----------
async function serve(onRequest) {
    const oServer = http.createServer(onRequest);
    await once(oServer.listen(0, "127.0.0.1"), "listening");
    return `http://127.0.0.1:${oServer.address().port}`;
}

function send(oResponse, [iStatus, xBody = "", sType = "text/plain", oHeaders = {}]) {
    oResponse.writeHead(iStatus, { "Content-Type": `${sType}; charset=utf-8`, ...oHeaders }).end(xBody);
}

// ---------- browser ----------
let stopBrowser = async () => {};

async function startBrowser() {
    const oBrowser = spawn(BINARY, [
        "--headless=new", "--remote-debugging-pipe", `--user-data-dir=${PROFILE}`, "--window-size=1000,800",
        "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--disable-component-update",
        "--disable-extensions", "--disable-component-extensions-with-background-pages", "--disable-sync",
        // no other host than 127.0.0.1, neither by name nor by address; "localhost" is the same server as another origin
        "--no-proxy-server", "--host-resolver-rules=MAP localhost 127.0.0.1 , MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
        "about:blank"
    ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
    process.on("exit", () => oBrowser.kill("SIGKILL"));
    oBrowser.on("error", (oError) => finish({ problems: [`the browser did not start: ${oError.message}`] }));
    oBrowser.on("exit", (iCode) => finish({ problems: [`the browser ended with exit code ${iCode}`] }));
    stopBrowser = async () => {
        if (oBrowser.pid === undefined || oBrowser.exitCode !== null || oBrowser.signalCode !== null) return;
        oBrowser.kill("SIGKILL");
        await once(oBrowser, "exit");
    };

    const [, , , oInput, oOutput] = oBrowser.stdio;
    const oCalls = new Map();
    const oListeners = new Map();
    let iLastID = 0;
    let sRest = "";
    oInput.on("error", () => {});  // the "exit" event reports it
    oOutput.setEncoding("utf8").on("data", (sPart) => {
        const aMessages = (sRest + sPart).split("\0");
        sRest = aMessages.pop();
        for (const oMessage of aMessages.map((sMessage) => JSON.parse(sMessage))) {
            if (oMessage.id === undefined) {
                oListeners.get(oMessage.method)?.(oMessage.params);
            } else {
                const { resolve, reject } = oCalls.get(oMessage.id);
                oCalls.delete(oMessage.id);
                if (oMessage.error) reject(new Error(oMessage.error.message));
                else resolve(oMessage.result);
            }
        }
    });
    return {
        on: (sMethod, listener) => oListeners.set(sMethod, listener),
        call(sMethod, oParameters = {}, sSession = undefined) {
            const { promise: oPromise, resolve, reject } = Promise.withResolvers();
            oCalls.set(++iLastID, { resolve, reject });
            oInput.write(`${JSON.stringify({ id: iLastID, method: sMethod, params: oParameters, sessionId: sSession })}\0`);
            return oPromise;
        }
    };
}

// ---------- compare ----------
const isSame = (sComment, sActual) => sActual !== undefined
    && [sComment, withoutExplanation(sComment)].some((sText) => unquote(normalize(sText)) === unquote(normalize(sActual)));

// "Chrome and Edge 159: <value>; Firefox 162: <value>": the first value counts here
const forChromium = (sText) => /^Chrome and Edge \d+: (.*); Firefox \d+: .*$/s.exec(sText)?.[1] ?? sText;

const hasNames = (oPass, aNames) => aNames.every(([sName, sText]) => isSame(sText, oPass.names?.[sName]));

function getActual({ names: oNames, settled: sSettled, shown: sShown }) {
    if (oNames) return Object.entries(oNames).map(([sName, sValue]) => `${sName} = ${sValue}`).join(", ");
    return sSettled ?? sShown;
}

function findDifferences(oComments, { passes: aAllPasses, printed: aPrinted }) {
    const aLater = [...aPrinted];
    const aDifferences = [];
    for (const [iLine, { text: sText, names: aNames, sample: bSample }] of [...oComments].sort(([a], [b]) => a - b)) {
        const aPasses = aAllPasses.filter((oPass) => oPass.line === iLine);
        const sComment = forChromium(sText);
        const aTexts = aPasses.flatMap((oPass) => oPass.printed);
        let bOK;
        if (bSample) bOK = aPasses.length > 0;
        else if (aNames) bOK = aPasses.length > 0 && aPasses.every((oPass) => hasNames(oPass, aNames));
        else if (aTexts.length) bOK = [" ", ", "].some((sGlue) => isSame(sComment, aTexts.join(sGlue)));
        else bOK = aPasses.length > 0 && aPasses.every(({ shown: s, settled: t }) => isSame(sComment, s) || isSame(sComment, t));
        if (!bOK && !bSample && !aTexts.length) {  // printed later; each printed line counts once
            const iFound = aLater.findIndex((sPrinted) => isSame(sComment, sPrinted));
            bOK = iFound >= 0;
            if (bOK) aLater.splice(iFound, 1);
        }
        if (bOK) continue;
        const sActual = (aTexts.length ? aTexts : aPasses.map(getActual)).join(", ");
        const sFound = aPasses.length ? `actual: ${sActual}` : "the line was not reached";
        aDifferences.push([iLine, `comment: ${sComment} | ${sFound}`]);
    }
    return aDifferences;
}

// ---------- run ----------
let bFinished = false;
async function finish(oResult) {
    if (bFinished) return;
    bFinished = true;
    await stopBrowser();
    process.stdout.write(`${JSON.stringify({ differences: [], problems: [], ...oResult })}\n`, () => process.exit());
}
process.stdin.resume().on("end", () => process.exit(1));  // run_browser_examples.py has ended
process.on("SIGINT", () => process.exit(1));

const oComments = new Map();
const aProblems = [];
const oCounts = new Map();
const sSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", FILE), "utf8")
    .replaceAll("https://jsonplaceholder.typicode.com", "/demo");
let sScript;

// A browser that has just started may need long for its first frames. Examples with observers and animations count on
// frames, so the server holds the example back until the page has drawn two of them.
const oDrawn = Promise.withResolvers();

const sOrigin = await serve(async (oRequest, oResponse) => {
    const sRoute = `${oRequest.method} ${oRequest.url}`;
    if (sRoute === "GET /") {
        const sBody = typeof oPage.html === "function" ? oPage.html(sSource) : oPage.html ?? "";
        send(oResponse, [200, `<!doctype html><title>Example</title><body>${sBody}<script>(${pageScript})();</script>
            <script src="/example.js"></script><script>__example.ended = true;</script>`, "text/html"]);
    } else if (sRoute === "GET /example.js") {
        await oDrawn.promise;
        send(oResponse, [200, sScript, "text/javascript"]);
    } else if (sRoute === "GET /drawn") {
        oDrawn.resolve();
        send(oResponse, [204]);
    } else {
        oCounts.set(sRoute, (oCounts.get(sRoute) ?? 0) + 1);
        const aAnswer = oPage.answer?.({
            route: sRoute, count: oCounts.get(sRoute), isWorkerScript: oRequest.headers["service-worker"] === "script",
            source: sSource, request: oRequest, response: oResponse
        });
        if (aAnswer !== null) send(oResponse, aAnswer ?? [404]);
    }
});
const sSecondOrigin = oPage.secondPage && await serve((oRequest, oResponse) => {
    send(oResponse, [200, `<!doctype html>${oPage.secondPage(sSource, sOrigin)}`, "text/html"]);
});
sScript = instrument(oPage.prepare?.(sSource, sSecondOrigin) ?? sSource, oComments, aProblems);

const oBrowser = await startBrowser();
const { product: sProduct } = await oBrowser.call("Browser.getVersion");
let sTarget;  // the tab that the browser opens by itself
while (!sTarget) {
    const { targetInfos: aTargets } = await oBrowser.call("Target.getTargets");
    sTarget = aTargets.find(({ type: sType }) => sType === "page")?.targetId;
    if (!sTarget) await wait(20);
}
const { sessionId: sSession } = await oBrowser.call("Target.attachToTarget", { targetId: sTarget, flatten: true });
const call = (sMethod, oParameters) => oBrowser.call(sMethod, oParameters, sSession);

const oErrors = new Map();  // uncaught errors and unhandled rejections
oBrowser.on("Runtime.exceptionThrown", ({ exceptionDetails: oDetails }) => {
    const sText = (oDetails.exception?.description ?? oDetails.exception?.value ?? oDetails.text).toString().split("\n")[0];
    const sPlace = oDetails.url?.endsWith("/example.js") ? `line ${oDetails.lineNumber + 1}: ` : "";
    oErrors.set(oDetails.exceptionId, `${sPlace}not caught: ${sText}`);
});
oBrowser.on("Runtime.exceptionRevoked", ({ exceptionId: iID }) => oErrors.delete(iID));  // caught later
oBrowser.on("Page.javascriptDialogOpening", () => call("Page.handleJavaScriptDialog", { accept: true }));
for (const sName of oPage.denied ?? []) {
    await oBrowser.call("Browser.setPermission", { permission: { name: sName }, setting: "denied" });
}
await Promise.all([call("Runtime.enable"), call("Page.enable"), call("Page.bringToFront")]);
call("Page.navigate", { url: `${sOrigin}/` });

// Ask the page again and again until every result is there, an error comes, or the time is over
let oState = { ended: false, passes: [], printed: [] };
let aDifferences = [];
let bComplete = false;
const readState = async () => {
    const oAnswer = await call("Runtime.evaluate", { expression: "globalThis.__example?.read()" }).catch(() => null);
    if (oAnswer?.result.value) oState = JSON.parse(oAnswer.result.value);
    aDifferences = findDifferences(oComments, oState);
    return oState.ended && aDifferences.length === 0 && oState.printed.length >= (oPage.prints ?? 0);
};
while (!bComplete && oErrors.size === 0 && performance.now() < fDeadline) {
    bComplete = await Promise.race([readState(), wait(fDeadline - performance.now())]) === true;
    if (!bComplete) await wait(20);
}
if (!bComplete && oErrors.size === 0) {
    aProblems.push(oState.ended
        ? `a result is missing or different after ${SECONDS} seconds`
        : `the script did not end within ${SECONDS} seconds, so nothing was compared`);
}
const aSamples = [...oComments.values()].filter(({ sample: bSample }) => bSample);
finish({
    product: sProduct,
    compared: oComments.size - aSamples.length,
    samples: aSamples.length,
    differences: [...aProblems.filter(Array.isArray), ...(oState.ended ? aDifferences : [])],
    problems: [...oErrors.values(), ...aProblems.filter((xProblem) => !Array.isArray(xProblem))]
});
