import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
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

// Session: The Browser Adds This Cookie by Itself
const sOwnOrigin = "https://shop.example";
const mSessions = new Map([["session-1", { User: "Ann", Email: "ann@shop.example" }]]);

function readCookie(sHeader = "", sName) {
    const sPart = sHeader.split("; ").find((sCookie) => sCookie.startsWith(`${sName}=`));
    return sPart?.slice(sName.length + 1);
}
readCookie("Theme=dark; __Host-Session=session-1", "__Host-Session");  // => session-1

// Problem: The Cookie Proves Who the User Is, Not Who Has Sent the Request
function changeEmailUnsafe(oRequest, oResponse) {
    const oUser = mSessions.get(readCookie(oRequest.headers.cookie, "__Host-Session"));
    oResponse.writeHead(oUser ? 200 : 401).end(oUser ? `changed for ${oUser.User}` : "login required");
}

// NOTE: Node.js plays the browser here: these are the headers of a form on another website.
const oForeignForm = {
    "Cookie": "__Host-Session=session-1",
    "Content-Type": "application/x-www-form-urlencoded",
    "Origin": "https://evil.example",
    "Sec-Fetch-Site": "cross-site"
};
const oOwnForm = { ...oForeignForm, "Origin": sOwnOrigin, "Sec-Fetch-Site": "same-origin" };

async function sendForm(sURL, oHeaders, sBody = "Email=new@shop.example") {
    const oRequest = http.request(sURL, { method: "POST", headers: oHeaders }).end(sBody);
    const [oResponse] = await once(oRequest, "response");
    let sText = "";
    for await (const sChunk of oResponse.setEncoding("utf8")) {
        sText += sChunk;
    }
    return `${oResponse.statusCode} ${sText}`;
}
withServer(changeEmailUnsafe, (sURL) => sendForm(sURL, oForeignForm));  // => 200 changed for Ann

// Defence 1: Ask the Browser Where the Request Comes From
// NOTE: "none" means the user, for example a bookmark. Without Sec-Fetch-Site (old browser) Origin decides.
const mSafeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

function isOwnRequest(sMethod, oHeaders) {
    if (mSafeMethods.has(sMethod)) {
        return true;
    }
    const sSite = oHeaders["sec-fetch-site"];
    if (sSite) {
        return sSite === "same-origin" || sSite === "none";
    }
    return oHeaders.origin === sOwnOrigin;
}
isOwnRequest("POST", { "sec-fetch-site": "same-origin" });      // => true
isOwnRequest("POST", { "sec-fetch-site": "cross-site" });       // => false
isOwnRequest("POST", { "sec-fetch-site": "same-site" });        // => false (another subdomain)
isOwnRequest("POST", { "origin": "https://shop.example" });     // => true
isOwnRequest("POST", { "origin": "null" });                     // => false
isOwnRequest("POST", {});                                       // => false (nothing known, so no)
isOwnRequest("GET", { "sec-fetch-site": "cross-site" });        // => true (a link, so GET must not change data)

function changeEmail(oRequest, oResponse) {
    if (!isOwnRequest(oRequest.method, oRequest.headers)) {
        oResponse.writeHead(403).end("request from another website");
        return;
    }
    changeEmailUnsafe(oRequest, oResponse);
}
withServer(changeEmail, (sURL) => sendForm(sURL, oForeignForm));  // => 403 request from another website
withServer(changeEmail, (sURL) => sendForm(sURL, oOwnForm));      // => 200 changed for Ann

// Defence 2: A Token That Belongs to the Session
// NOTE: The key lives only as long as this process. A project loads it from its secret store.
const oKey = randomBytes(32);
const signToken = (sSession, sRandom) => createHmac("sha256", oKey)
    .update(JSON.stringify([sSession, sRandom]))
    .digest("base64url");

function createToken(sSession) {
    const sRandom = randomBytes(16).toString("base64url");
    return `${sRandom}.${signToken(sSession, sRandom)}`;
}
function isTokenValid(sSession, sToken) {
    const [sRandom, sSignature = "", ...aRest] = String(sToken).split(".");
    const oExpected = Buffer.from(signToken(sSession, sRandom));
    const oActual = Buffer.from(sSignature);
    return aRest.length === 0 && oActual.length === oExpected.length && timingSafeEqual(oActual, oExpected);
}
isTokenValid("session-1", createToken("session-1"));  // => true
isTokenValid("session-1", createToken("session-2"));  // => false (the token of another user)
isTokenValid("session-1", undefined);                 // => false

// Token in the Form: Another Website Cannot Read It
function changeEmailWithToken(oRequest, oResponse, sBody) {
    const sSession = readCookie(oRequest.headers.cookie, "__Host-Session");
    if (!isTokenValid(sSession, new URLSearchParams(sBody).get("Token"))) {
        oResponse.writeHead(403).end("token missing or wrong");
        return;
    }
    changeEmailUnsafe(oRequest, oResponse);
}
async function handleWithBody(oRequest, oResponse) {
    let sBody = "";
    for await (const sChunk of oRequest.setEncoding("utf8")) {
        sBody += sChunk;
    }
    changeEmailWithToken(oRequest, oResponse, sBody);
}
withServer(handleWithBody, (sURL) => sendForm(sURL, oForeignForm));
// => 403 token missing or wrong
withServer(handleWithBody, (sURL) => sendForm(sURL, oOwnForm, `Token=${createToken("session-1")}`));
// => 200 changed for Ann

// Defence 3: An API Accepts Only What a Form Cannot Send
// NOTE: application/json makes the browser send a preflight. It protects only if your CORS headers are strict.
const isJSON = (sType = "") => sType.split(";")[0].trim().toLowerCase() === "application/json";

isJSON("application/json; charset=utf-8");     // => true
isJSON("text/plain");                          // => false (a form can send this)
isJSON("text/plain; note=application/json");   // => false

// Second Line: Cookie Attributes
// NOTE: SameSite looks at the website, not at the origin: a subdomain and another port count as your own.
const createSessionCookie = (sSession) => [
    `__Host-Session=${sSession}`, "Path=/", "Secure", "HttpOnly", "SameSite=Lax"
].join("; ");

createSessionCookie("session-1");  // => __Host-Session=session-1; Path=/; Secure; HttpOnly; SameSite=Lax
