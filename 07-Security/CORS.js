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

// Origin: Scheme, Host and Port, without a Path or a Slash at the End
new URL("https://shop.example/orders?id=7").origin;  // => https://shop.example
new URL("https://shop.example:443/").origin;         // => https://shop.example
new URL("https://shop.example:8443/").origin;        // => https://shop.example:8443
new URL("data:text/plain,Hi").origin;                // => null (the text, not the value null)

// Allowlist: Compare the Whole Origin
const mAllowed = new Set(["https://shop.example", "https://admin.shop.example"]);

mAllowed.has("https://shop.example");       // => true
mAllowed.has("https://evil-shop.example");  // => false
mAllowed.has("null");                       // => false (a sandboxed frame of any website sends this)

// Wrong Check: The End of the Text Is Not the Domain
"https://evil-shop.example".endsWith("shop.example");                 // => true
/^https:\/\/shop.example$/.test("https://shopxexample");              // => true (the dot is not escaped)

// Headers: Answer Only an Allowed Origin
// NOTE: Vary is always there. A cache must also keep the answer without the CORS headers apart.
function getCorsHeaders(sOrigin) {
    const oHeaders = { "Vary": "Origin" };
    if (mAllowed.has(sOrigin)) {
        oHeaders["Access-Control-Allow-Origin"] = sOrigin;
        oHeaders["Access-Control-Allow-Credentials"] = "true";
    }
    return oHeaders;
}
getCorsHeaders("https://shop.example")["Access-Control-Allow-Origin"];  // => https://shop.example
getCorsHeaders("https://evil.example");                                 // => { Vary: "Origin" }

// Browser: May the Page Read the Response?
// NOTE: A small model of the check in the Fetch Standard. The browser does this, not the server.
function isShared(sOrigin, bCredentials, oHeaders) {
    const sAllowed = oHeaders["Access-Control-Allow-Origin"];
    if (!bCredentials && sAllowed === "*") {
        return true;
    }
    return sAllowed === sOrigin && (!bCredentials || oHeaders["Access-Control-Allow-Credentials"] === "true");
}
const sShop = "https://shop.example";

isShared(sShop, true, getCorsHeaders(sShop));                                     // => true
isShared(sShop, false, { "Access-Control-Allow-Origin": "*" });                   // => true
isShared(sShop, false, { "Access-Control-Allow-Origin": `${sShop}/` });           // => false (slash at the end)
isShared(sShop, true, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Credentials": "true"
});
// => false

// Wrong Fix: Return Every Origin, So Every Website May Read the User's Data
const reflectOrigin = (sOrigin) => ({
    "Access-Control-Allow-Origin": sOrigin,
    "Access-Control-Allow-Credentials": "true"
});
isShared("https://evil.example", true, reflectOrigin("https://evil.example"));  // => true
isShared("null", true, reflectOrigin("null"));                                  // => true

// Server: Answer the Preflight, Then Handle the Request
// NOTE: The preflight has no cookies. Do not ask for a login there, and do not change anything.
let iChanges = 0;

function handleOrders(oRequest, oResponse) {
    const { method, headers } = oRequest;
    for (const [sName, sValue] of Object.entries(getCorsHeaders(headers.origin))) {
        oResponse.setHeader(sName, sValue);
    }
    if (method === "OPTIONS" && headers["access-control-request-method"]) {
        if (mAllowed.has(headers.origin)) {
            oResponse.setHeader("Access-Control-Allow-Methods", "GET, PUT");
            oResponse.setHeader("Access-Control-Allow-Headers", "Content-Type");
            oResponse.setHeader("Access-Control-Max-Age", "600");
        }
        oResponse.writeHead(204).end();
        return;
    }
    if (method !== "GET") {
        iChanges += 1;
    }
    oResponse.setHeader("X-Total-Count", "3");
    oResponse.setHeader("Access-Control-Expose-Headers", "X-Total-Count");
    oResponse.end("3 orders");
}

const askPreflight = (sURL, sOrigin) => fetch(sURL, {
    method: "OPTIONS",
    headers: { "Origin": sOrigin, "Access-Control-Request-Method": "PUT" }
});

withServer(handleOrders, async (sURL) => {
    const oAllowed = await askPreflight(sURL, "https://shop.example");
    const oOther = await askPreflight(sURL, "https://evil.example");
    return [oAllowed, oOther].map(({ headers }) => headers.get("access-control-allow-methods"));
});
// => ["GET, PUT", null]

// Limit: The Server Has Already Done the Work When the Browser Blocks the Response
// NOTE: A POST with a form content type needs no preflight. Against this you need a CSRF defence.
withServer(handleOrders, async (sURL) => {
    const iBefore = iChanges;
    const { headers } = await fetch(sURL, {
        method: "POST",
        headers: { "Origin": "https://evil.example" },
        body: new URLSearchParams({ ID: "7" })
    });
    return { Readable: headers.has("access-control-allow-origin"), Changes: iChanges - iBefore };
});
// => { Readable: false, Changes: 1 }

// Limit: Only Browsers Follow CORS
// NOTE: Node.js reads everything, and a client can send any Origin. CORS replaces no login.
withServer(handleOrders, async (sURL) => {
    const oResponse = await fetch(sURL, { headers: { "Origin": "https://evil.example" } });
    return oResponse.text();
});
// => 3 orders

// Cache: Without Vary, One Website Gets the Header of the Other
function createCache(loadHeaders) {
    const mEntries = new Map();
    return (sURL, sOrigin) => {
        const oEntry = mEntries.get(sURL);
        if (oEntry && (!oEntry.Headers.Vary || oEntry.Origin === sOrigin)) {
            return oEntry.Headers;
        }
        const oHeaders = loadHeaders(sOrigin);
        mEntries.set(sURL, { Origin: sOrigin, Headers: oHeaders });
        return oHeaders;
    };
}
function readTwice(loadHeaders) {
    const loadCached = createCache(loadHeaders);
    loadCached("/orders", "https://shop.example");
    return loadCached("/orders", "https://admin.shop.example")["Access-Control-Allow-Origin"];
}
const getHeadersWithoutVary = (sOrigin) => ({ "Access-Control-Allow-Origin": sOrigin });

readTwice(getHeadersWithoutVary);  // => https://shop.example
readTwice(getCorsHeaders);         // => https://admin.shop.example
