// VERSION-DEPENDENT: keepalive, Baseline newly available (2024-11-26)

// Server: The Answers That This File Expects
/*
GET    /api/orders        200  [{ "ID": 1, "Text": "Tea" }, { "ID": 2, "Text": "Milk" }]
GET    /api/orders/99     404  { "Message": "No such order" }
GET    /api/orders/bad    502  <h1>Bad Gateway</h1>, as text/html
GET    /api/orders/empty  500  null, as application/json
DELETE /api/orders/1      204
GET    /api/old           302  Location: /api/orders
GET    /api/slow          200  "done", after 2 seconds
GET    /api/report        200  100,000 bytes in several parts, with Content-Length
GET    /api/packed        200  the same 100,000 bytes, with Content-Encoding: gzip, allowed for all origins (CORS)
GET    /api/counter       200  { "Requests": <number of requests until now> }, Cache-Control: max-age=60
any    /api/echo          200  { "Method": ..., "Type": <Content-Type or null>, "Cookie": <true, if there is one> }
*/

// Errors: Status First, Then the Kind of Body
// NOTE: The same idea w/ a class for the error: ./Http.js. "null" is valid JSON, so ?. keeps the status in that case,
// too.
async function readAnswer(oResponse) {
    if (oResponse.status === 204) return null;  // no body: json() would be a SyntaxError
    const bJSON = (oResponse.headers.get("Content-Type") ?? "").includes("json");
    const xBody = bJSON ? await oResponse.json() : await oResponse.text();
    if (!oResponse.ok) throw new Error(xBody?.Message ?? `Status ${oResponse.status}`);
    if (!bJSON) throw new Error("Not JSON");
    return xBody;
}
const request = async (sURL, oOptions) => readAnswer(await fetch(sURL, oOptions));
const getMessage = (oError) => oError.message;

request("/api/orders");                              // => [{ ID: 1, Text: "Tea" }, { ID: 2, Text: "Milk" }]
request("/api/orders/1", { method: "DELETE" });      // => null
request("/api/orders/99").catch(getMessage);         // => No such order
request("/api/orders/bad").catch(getMessage);        // => Status 502
request("/api/orders/empty").catch(getMessage);      // => Status 500

// Body: It Can Be Read Only Once
async function readTwice() {
    const oResponse = await fetch("/api/orders");
    await oResponse.json();
    return oResponse.json().catch((oError) => `${oError.name}, bodyUsed: ${oResponse.bodyUsed}`);
}
readTwice();  // => TypeError, bodyUsed: true

// Body: clone() Before Reading, Not After
// NOTE: The part that nobody has read yet stays in memory: ./WebStreams.md in 04-Async-and-Concurrency.
async function readClone(bTooLate) {
    const oResponse = await fetch("/api/orders");
    if (bTooLate) await oResponse.text();
    const oCopy = oResponse.clone();
    return (await oResponse.text()) === (await oCopy.text());
}
readClone(false);                                    // => true
readClone(true).catch((oError) => oError.name);      // => TypeError

// Progress: Count the Bytes While They Arrive
// NOTE: Without Content-Length the total is unknown. With compression it is the compressed size, but the parts are not
// compressed any more. Then show the bytes, not percent.
// NOTE: For another origin the script sees Content-Length, but not Content-Encoding, unless the server names it in
// Access-Control-Expose-Headers. So trust the total only for the own origin (type "basic").
async function loadWithProgress(sURL, showProgress) {
    const oResponse = await fetch(sURL);
    const iTotal = Number(oResponse.headers.get("Content-Length"));
    const bKnown = iTotal > 0 && oResponse.type === "basic" && !oResponse.headers.has("Content-Encoding");
    const oReader = oResponse.body.getReader();
    const aParts = [];
    let iLoaded = 0;
    for (;;) {
        const { done: bDone, value: aBytes } = await oReader.read();
        if (bDone) break;
        aParts.push(aBytes);
        iLoaded += aBytes.length;
        showProgress(bKnown ? Math.round((iLoaded / iTotal) * 100) : null);
    }
    return new Blob(aParts);
}
async function showReport(sURL) {
    const aPercent = [];
    const oBlob = await loadWithProgress(sURL, (iPercent) => aPercent.push(iPercent));
    return `${oBlob.size} bytes, last value: ${aPercent.at(-1)}`;
}

// NOTE: Open the page with 127.0.0.1, then localhost is another origin.
const sOtherOrigin = location.origin.replace("127.0.0.1", "localhost");

showReport("/api/report");                 // => 100000 bytes, last value: 100
showReport("/api/packed");                 // => 100000 bytes, last value: null
showReport(`${sOtherOrigin}/api/packed`);  // => 100000 bytes, last value: null

const hasSizeHeaders = ({ headers: oHeaders }) => ["Content-Length", "Content-Encoding"].map((s) => oHeaders.has(s));

fetch("/api/packed").then(hasSizeHeaders);                  // => [true, true]
fetch(`${sOtherOrigin}/api/packed`).then(hasSizeHeaders);  // => [true, false]

// Time Limit and Own Abort in One Signal
// NOTE: The signal also stops the reading of the body, so keep both in the same try. More: ./Cancellation.md in
// 04-Async-and-Concurrency.
function loadWithLimit(sURL, iMilliseconds, oOwnSignal) {
    const aSignals = [AbortSignal.timeout(iMilliseconds), oOwnSignal].filter(Boolean);
    return fetch(sURL, { signal: AbortSignal.any(aSignals) }).then(readAnswer);
}

// Which Error: Too Slow, Cancelled or No Answer
// NOTE: The first two are a DOMException. A TypeError has no more details: no network, CORS, a blocked request or a
// wrong call such as a GET w/ a body all look the same.
function explain(oError) {
    if (oError.name === "TimeoutError") return "too slow, try again?";
    if (oError.name === "AbortError") return "cancelled, say nothing";
    if (oError instanceof TypeError) return "no answer";
    return oError.message;
}
const oOwnController = new AbortController();

loadWithLimit("/api/slow", 100).catch(explain);                          // => too slow, try again?
loadWithLimit("/api/slow", 5000, oOwnController.signal).catch(explain);  // => cancelled, say nothing
loadWithLimit("/api/orders/99", 5000).catch(explain);                    // => No such order
loadWithLimit("https://api.example/orders", 5000).catch(explain);        // => no answer
fetch("/api/orders", { method: "GET", body: "x" }).catch(explain);       // => no answer (it is a bug in the call)
oOwnController.abort();

// credentials: Cookies Go Along to the Own Origin, "omit" Leaves Them Out
// NOTE: "include" is not enough for the cookies of another website. The server must allow it (./CORS.md), the cookie
// needs SameSite=None and Secure (./CSRF.md, both in 07-Security), and the browser must not block third-party cookies.
document.cookie = "Theme=dark; Path=/; SameSite=Lax";

request("/api/echo").then((oEcho) => oEcho.Cookie);                                // => true
request("/api/echo", { credentials: "omit" }).then((oEcho) => oEcho.Cookie);       // => false

// mode: What "no-cors" Really Gives
// NOTE: Not a way around CORS. The request goes out, but the answer is empty for the script. Only GET, HEAD and POST w/
// the headers of a form are possible.
async function showOpaque() {
    const oResponse = await fetch(`${sOtherOrigin}/api/orders`, { mode: "no-cors" });
    return [oResponse.type, oResponse.status, oResponse.ok, await oResponse.text()];
}
showOpaque();  // => ["opaque", 0, false, ""]

fetch(`${sOtherOrigin}/api/orders`).catch(explain);                           // => no answer
fetch(sOtherOrigin, { mode: "no-cors", method: "PUT" }).catch(explain);       // => no answer
fetch(`${sOtherOrigin}/api/orders`, { mode: "same-origin" }).catch(explain);  // => no answer

const oSimple = new Request(sOtherOrigin, { mode: "no-cors", headers: { "X-Shop": "1" } });
oSimple.headers.has("X-Shop");  // => false (dropped without an error)

// cache: How the Request Uses the Browser Cache
// NOTE: The server decides what may be stored: ./HttpCaching.md in 08-Performance-and-Memory.
async function countRequests() {
    const aNumbers = [];
    for (const sCache of ["reload", "default", "no-store", "default", "force-cache", "reload", "default"]) {
        const { Requests: iRequests } = await request("/api/counter", { cache: sCache });
        aNumbers.push(iRequests);
    }
    return aNumbers.map((iNumber) => iNumber - aNumbers[0]);  // 0 is the first answer, taken from the cache
}
countRequests();  // => [0, 0, 1, 0, 0, 2, 2]

// redirect: Follow, Refuse or Look
async function showRedirect() {
    const oFollowed = await fetch("/api/old");
    const oManual = await fetch("/api/old", { redirect: "manual" });
    return [oFollowed.redirected, new URL(oFollowed.url).pathname, oManual.type, oManual.status];
}
showRedirect();                                            // => [true, "/api/orders", "opaqueredirect", 0]
fetch("/api/old", { redirect: "error" }).catch(explain);   // => no answer

// keepalive: The Request Survives the End of the Page, but the Body Is Small
// NOTE: 64 KiB (65,536 bytes) for all running keepalive requests together, not for each one. A request counts until the
// body of its answer has ended, in Firefox 162 even a moment longer. So a large request right after another one can
// fail in a project, too: send less, or try again.
const sendLater = (iBytes) => fetch("/api/echo", { method: "POST", keepalive: true, body: "x".repeat(iBytes) })
    .then((oResponse) => oResponse.text());

async function sendTogether(...aSizes) {
    const aResults = await Promise.allSettled(aSizes.map(sendLater));
    return aResults.map((oResult) => oResult.status);
}
async function sendWhenFree(iBytes, iTries = 100) {
    const [sStatus] = await sendTogether(iBytes);
    if (sStatus === "fulfilled" || iTries === 1) return sStatus;
    await request("/api/orders");  // an ordinary request, so that the browser gets time
    return sendWhenFree(iBytes, iTries - 1);
}
async function testKeepalive() {
    return [await sendTogether(65537), await sendTogether(40000, 40000), await sendWhenFree(65536)];
}
testKeepalive();  // => [["rejected"], ["fulfilled", "rejected"], "fulfilled"]

// Headers: Upper and Lower Case Are the Same, append() Adds, set() Replaces
const oHeaders = new Headers({ Accept: "text/html" });

oHeaders.append("accept", "application/json");
oHeaders.get("ACCEPT");             // => text/html, application/json
oHeaders.set("Accept", "text/css");
[...oHeaders];                      // => [["accept", "text/css"]]

// Trap: Some Request Headers Belong to the Browser, Setting Them Has No Effect
const oForbidden = new Request("/api/orders", { headers: { Cookie: "a=1", Host: "shop.example", "X-Shop": "1" } });

[...oForbidden.headers.keys()];  // => ["x-shop"]

// Request: A Prepared Request, w/ Changes per Call
// NOTE: Its body can be sent only once, too. Take clone() for each attempt.
const oBase = new Request("/api/echo", { method: "POST", body: "Tea" });

request(oBase.clone()).then((oEcho) => oEcho.Method);                                       // => POST
request(new Request(oBase.clone(), { method: "PUT" })).then((oEcho) => oEcho.Method);       // => PUT

async function sendTwice() {
    const oRequest = oBase.clone();
    await fetch(oRequest);
    return fetch(oRequest).catch((oError) => oError.name);
}
sendTwice();  // => TypeError

// Body: The Browser Sets the Content-Type That Fits
async function getSentType(xBody, oHeaders) {
    const { Type: sType } = await request("/api/echo", { method: "POST", body: xBody, headers: oHeaders });
    return sType.replace(/boundary=.+/, "boundary=...");
}
const oFormData = new FormData();
oFormData.append("Text", "Tea");

getSentType(oFormData);                             // => multipart/form-data; boundary=...
getSentType(new URLSearchParams({ Text: "Tea" }));  // => application/x-www-form-urlencoded;charset=UTF-8
getSentType(JSON.stringify({ Text: "Tea" }));       // => text/plain;charset=UTF-8 (so set application/json yourself)

// Trap: FormData w/ an Own Content-Type Has No Boundary, and the Server Cannot Split the Parts
getSentType(oFormData, { "Content-Type": "multipart/form-data" });  // => multipart/form-data
