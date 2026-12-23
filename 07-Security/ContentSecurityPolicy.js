// VERSION-DEPENDENT: CSP report-to, Baseline newly available (2026-03-24)

import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import http from "node:http";

// Helper: Start a Server, Run the Requests, Close It
async function withServer(handleRequest, useServer) {
    const oServer = http.createServer(handleRequest).listen(0, "127.0.0.1");
    await once(oServer, "listening");
    try {
        return await useServer(`http://127.0.0.1:${oServer.address().port}/`);
    } finally {
        oServer.close();
        oServer.closeAllConnections();
    }
}

// Policy: Build the Header Value from an Object
// NOTE: A ";" inside a source would start a new directive, so values are checked.
function buildPolicy(oDirectives) {
    return Object.entries(oDirectives).map(([sName, aSources]) => {
        if (aSources.some((sSource) => /[;,\s]/.test(sSource))) {
            throw new TypeError(`Invalid source in ${sName}`);
        }
        return [sName, ...aSources].join(" ");
    }).join("; ");
}
buildPolicy({ "default-src": ["'self'"], "img-src": ["'self'", "https://cdn.example"] });
// => default-src 'self'; img-src 'self' https://cdn.example

// Policy: A Configured Host Must Not Add a Directive
function tryPolicy(sHost) {
    try {
        return buildPolicy({ "img-src": [sHost] });
    } catch (oError) {
        return oError.message;
    }
}
tryPolicy("https://cdn.example");                // => img-src https://cdn.example
tryPolicy("https://cdn.example; script-src *");  // => Invalid source in img-src

// Nonce: 128 Random Bits, New for Every Response
const createNonce = () => randomBytes(16).toString("base64");

createNonce();                     // => e.g. "nMyXo0zN3Tnq1vYcYb0oSg=="
createNonce().length;              // => 24
createNonce() === createNonce();   // => false

// Strict Policy: Trust Scripts by Nonce, Not by Host
const strictPolicy = (sNonce) => buildPolicy({
    "script-src": [`'nonce-${sNonce}'`, "'strict-dynamic'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "frame-ancestors": ["'none'"]
});
strictPolicy("abc");
// => script-src 'nonce-abc' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'

// Server: The Same Nonce in the Header and in the Page
function sendPage(oRequest, oResponse) {
    const sNonce = createNonce();
    oResponse.setHeader("Content-Security-Policy", strictPolicy(sNonce));
    oResponse.setHeader("Cache-Control", "private");  // a shared cache would give the nonce to other users
    oResponse.setHeader("Content-Type", "text/html; charset=utf-8");
    oResponse.end(`<!doctype html><h1>Orders</h1><script nonce="${sNonce}">start();</script>`);
}

async function readNonces(sURL) {
    const oResponse = await fetch(sURL);
    const [, sHeader] = /'nonce-([^']+)'/.exec(oResponse.headers.get("content-security-policy"));
    const [, sPage] = /nonce="([^"]+)"/.exec(await oResponse.text());
    return { Header: sHeader, Page: sPage };
}

withServer(sendPage, async (sURL) => {
    const oFirst = await readNonces(sURL);
    const oSecond = await readNonces(sURL);
    return { Match: oFirst.Header === oFirst.Page, Reused: oFirst.Header === oSecond.Header };
});
// => { Match: true, Reused: false }

// Nonce: Do Not Add It to the Finished HTML
// NOTE: The replacement cannot tell your script from an injected one. Write the nonce into the template.
const addNonceLater = (sHTML, sNonce) => sHTML.replaceAll("<script>", `<script nonce="${sNonce}">`);
const sUserName = "<script>report()</script>";  // escaping was forgotten

addNonceLater(`<h1>${sUserName}</h1><script>start();</script>`, "abc").split("nonce=").length - 1;  // => 2

// Hash: For a Static Page
const hashSource = (sScript) => `'sha256-${createHash("sha256").update(sScript, "utf8").digest("base64")}'`;

hashSource("start();");  // => 'sha256-E6jQvrT2ZivWG9GJ4AAEZf4MhI7l3QkLroW4hgvUT4c='

// Hash: One Space More Is Another Script
hashSource("start();") === hashSource(" start();");  // => false

// Rollout: Enforce the Old Policy, Only Report the New One
// NOTE: report-uri is deprecated, but older browsers know only this directive. The others ignore it.
function sendBothPolicies(oRequest, oResponse) {
    oResponse.setHeader("Reporting-Endpoints", "csp=\"/csp-reports\"");
    oResponse.setHeader("Content-Security-Policy", "default-src 'self'");
    oResponse.setHeader("Content-Security-Policy-Report-Only", "script-src 'none'; report-uri /csp-reports; report-to csp");
    oResponse.end();
}
withServer(sendBothPolicies, async (sURL) => {
    const { headers } = await fetch(sURL);
    return headers.get("content-security-policy-report-only");
});
// => script-src 'none'; report-uri /csp-reports; report-to csp

// Several Policies: Every One Applies, So a Second One Can Only Restrict
withServer((oRequest, oResponse) => {
    oResponse.setHeader("Content-Security-Policy", ["default-src 'self'", "img-src *"]);
    oResponse.end();  // images: only 'self', because the first policy still counts
}, async (sURL) => (await fetch(sURL)).headers.get("content-security-policy"));
// => default-src 'self', img-src *

// Reports: Read Both Formats as Untrusted Input
// NOTE: report-to sends a list, the older report-uri sends one object with other names.
const iMaxReportSize = 100_000;
const formatReport = (sDirective, sURL) => `${sDirective}: ${sURL}`.replace(/[^\x20-\x7e]/g, "?").slice(0, 200);

function readReports(sBody) {
    if (sBody.length > iMaxReportSize) {
        return [];
    }
    let xData;
    try {
        xData = JSON.parse(sBody);
    } catch {
        return [];
    }
    if (Array.isArray(xData)) {
        return xData
            .filter((oReport) => oReport?.type === "csp-violation" && oReport.body)
            .map(({ body }) => formatReport(body.effectiveDirective, body.blockedURL));
    }
    const oOldReport = xData?.["csp-report"];
    return oOldReport ? [formatReport(oOldReport["effective-directive"], oOldReport["blocked-uri"])] : [];
}
readReports(`{ "csp-report": { "effective-directive": "img-src", "blocked-uri": "https://cdn.example/a.png" } }`);
// => ["img-src: https://cdn.example/a.png"]
readReports("no JSON");  // => []

// Reports: Receive Them, and Stop Storing When the Body Is Too Long
async function collectReports(oRequest, oResponse) {
    let sBody = "";
    for await (const sChunk of oRequest.setEncoding("utf8")) {
        if (sBody.length <= iMaxReportSize) {
            sBody += sChunk;
        }
    }
    oResponse.end(readReports(sBody).join("\n"));
}

withServer(collectReports, async (sURL) => {
    const oBody = { effectiveDirective: "script-src-elem", blockedURL: "inline\nfake line" };
    const oResponse = await fetch(sURL, {
        method: "POST",
        headers: { "Content-Type": "application/reports+json" },
        body: JSON.stringify([{ type: "csp-violation", body: oBody }])
    });
    return oResponse.text();
});
// => script-src-elem: inline?fake line
