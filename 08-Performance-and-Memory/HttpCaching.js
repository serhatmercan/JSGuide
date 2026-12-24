import { createHash } from "node:crypto";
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

// File Name w/ a Hash: New Content, New Name
const getHash = (sContent) => createHash("sha256").update(sContent).digest("hex").slice(0, 8);
const getHashedName = (sName, sContent) => sName.replace(/(\.\w+)$/, `.${getHash(sContent)}$1`);

getHashedName("app.js", "let iVersion = 1;");  // => app.5ecbdfa6.js
getHashedName("app.js", "let iVersion = 2;");  // => app.ce27a921.js

// Cache-Control: One Rule per Kind of Response
function getCacheControl(sPath) {
    if (/\.[0-9a-f]{8}\.\w+$/.test(sPath)) {
        return "max-age=31536000, immutable";  // one year: this name never gets other content
    }
    if (sPath.startsWith("/account")) {
        return "private, no-cache";            // only in the user's browser, and ask each time
    }
    if (sPath.startsWith("/api/token")) {
        return "no-store";                     // nowhere
    }
    return "no-cache";                         // HTML: may be stored, but ask each time
}
getCacheControl("/app.5ecbdfa6.js");  // => max-age=31536000, immutable
getCacheControl("/index.html");       // => no-cache
getCacheControl("/account/orders");   // => private, no-cache
getCacheControl("/api/token");        // => no-store

// ETag: Does the Client Have This Version Already?
// NOTE: If-None-Match may hold a list, a * or weak tags. W/ is ignored in this comparison.
const getETag = (sContent) => `"${getHash(sContent)}"`;

function isSameVersion(sIfNoneMatch, sETag) {
    const aTags = (sIfNoneMatch ?? "").split(",").map((sTag) => sTag.trim().replace(/^W\//, ""));
    return aTags.includes("*") || aTags.includes(sETag.replace(/^W\//, ""));
}
isSameVersion("\"a1\"", "\"a1\"");            // => true
isSameVersion("\"b2\", W/\"a1\"", "\"a1\"");  // => true
isSameVersion(undefined, "\"a1\"");           // => false

// Server: Answer 304 w/out a Body When Nothing Changed
function sendContent(oRequest, oResponse, sContent, oHeaders = {}) {
    const sETag = getETag(sContent);
    oResponse.setHeaders(new Map(Object.entries({ "ETag": sETag, "Cache-Control": "no-cache", ...oHeaders })));
    if (isSameVersion(oRequest.headers["if-none-match"], sETag)) {
        oResponse.writeHead(304).end();
        return;
    }
    oResponse.end(sContent);
}
async function showRevalidation() {
    let sPage = "old page";
    return withServer((oRequest, oResponse) => sendContent(oRequest, oResponse, sPage), async (sURL) => {
        const aResults = [];
        const load = async (sETag) => {
            const oResponse = await fetch(sURL, { headers: sETag ? { "If-None-Match": sETag } : {} });
            aResults.push(`${oResponse.status} with ${(await oResponse.text()).length} bytes`);
            return oResponse.headers.get("ETag");
        };
        const sETag = await load();
        await load(sETag);
        sPage = "changed page";
        await load(sETag);
        return aResults.join(", ");
    });
}
showRevalidation();  // => 200 with 8 bytes, 304 with 0 bytes, 200 with 12 bytes

// Node.js: fetch Has No HTTP Cache, So Every Call Is a Request
async function countRequests(oOptions) {
    let iRequests = 0;
    await withServer((oRequest, oResponse) => {
        iRequests += 1;
        oResponse.setHeader("Cache-Control", "max-age=60").end("data");
    }, async (sURL) => {
        await (await fetch(sURL, oOptions)).text();
        await (await fetch(sURL, oOptions)).text();
    });
    return iRequests;
}
countRequests();                          // => 2 (a browser sends one)
countRequests({ cache: "force-cache" });  // => 2

// Cache-Control: Read the Directives
function parseCacheControl(sHeader) {
    return Object.fromEntries((sHeader ?? "").toLowerCase().split(",").filter((sPart) => sPart.trim())
        .map((sPart) => sPart.trim().split("=")).map(([sName, sValue]) => [sName, sValue ? Number(sValue) : true]));
}
parseCacheControl("private, max-age=60");  // => { private: true, "max-age": 60 }

// Freshness: What May a Cache Do w/ a Stored Response?
function getState(iAge, sHeader) {
    const oRules = parseCacheControl(sHeader);
    const iMaxAge = oRules["no-cache"] ? 0 : oRules["max-age"] ?? 0;
    if (iAge < iMaxAge) {
        return "use it";
    }
    const bRefreshLater = !oRules["no-cache"] && iAge < iMaxAge + (oRules["stale-while-revalidate"] ?? 0);
    return bRefreshLater ? "use it, refresh in the background" : "ask the server";
}
getState(50, "max-age=60");                             // => use it
getState(70, "max-age=60");                             // => ask the server
getState(70, "max-age=60, stale-while-revalidate=30");  // => use it, refresh in the background
getState(95, "max-age=60, stale-while-revalidate=30");  // => ask the server
getState(0, "no-cache");                                // => ask the server

// Browser Cache: A Small Model, w/ a Clock That We Set
// NOTE: It follows RFC 9111 only as far as the examples need it. It is not for real use.
function createCache(getTime) {
    const mStored = new Map();
    return async function load(sURL, oHeaders = {}) {
        const oStored = mStored.get(sURL);
        const bUsable = oStored?.Vary.every((sName) => oStored.Request[sName] === oHeaders[sName]);
        if (bUsable && getState(getTime() - oStored.Time, oStored.Rule) === "use it") {
            return { From: "cache", Text: oStored.Text };
        }
        const oCondition = bUsable && oStored.ETag ? { "if-none-match": oStored.ETag } : {};
        const oResponse = await fetch(sURL, { headers: { ...oHeaders, ...oCondition } });
        const sText = await oResponse.text();
        if (oResponse.status === 304) {
            oStored.Time = getTime();
            return { From: "304", Text: oStored.Text };
        }
        const sRule = oResponse.headers.get("Cache-Control");
        if (!parseCacheControl(sRule)["no-store"]) {
            const aVary = (oResponse.headers.get("Vary") ?? "").toLowerCase().split(/\s*,\s*/).filter(Boolean);
            mStored.set(sURL, {
                Rule: sRule, ETag: oResponse.headers.get("ETag"), Text: sText,
                Time: getTime(), Request: oHeaders, Vary: aVary
            });
        }
        return { From: "200", Text: sText };
    };
}

// Three Loads: At Second 0, 30 and 90
function loadThreeTimes(sCacheControl, sField) {
    let iTime = 0;
    const load = createCache(() => iTime);
    const handleRequest = (oRequest, oResponse) => {
        sendContent(oRequest, oResponse, iTime < 20 ? "old" : "new", { "Cache-Control": sCacheControl });
    };
    return withServer(handleRequest, async (sURL) => {
        const aResults = [];
        for (iTime of [0, 30, 90]) {
            aResults.push((await load(sURL))[sField]);
        }
        return aResults.join(", ");
    });
}

// Trap: max-age on HTML, the Page Changed at Second 20
loadThreeTimes("max-age=60", "Text");  // => old, old, new
loadThreeTimes("no-cache", "Text");    // => old, new, new

// Trap: no-cache Stores the Response, no-store Does Not
loadThreeTimes("max-age=60", "From");  // => 200, cache, 200
loadThreeTimes("no-cache", "From");    // => 200, 200, 304
loadThreeTimes("no-store", "From");    // => 200, 200, 200

// Trap: Without Vary the Second User Gets the First User's Language
function loadTwoLanguages(oHeaders) {
    const load = createCache(() => 0);
    const handleRequest = (oRequest, oResponse) => {
        const sText = oRequest.headers["accept-language"] === "de" ? "Hallo" : "Hello";
        sendContent(oRequest, oResponse, sText, { "Cache-Control": "max-age=60", ...oHeaders });
    };
    return withServer(handleRequest, async (sURL) => {
        const oFirst = await load(sURL, { "accept-language": "de" });
        const oSecond = await load(sURL, { "accept-language": "en" });
        return `${oFirst.Text}, ${oSecond.Text}`;
    });
}
loadTwoLanguages({});                             // => Hallo, Hallo
loadTwoLanguages({ "Vary": "Accept-Language" });  // => Hallo, Hello
