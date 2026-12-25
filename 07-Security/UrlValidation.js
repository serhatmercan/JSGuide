// VERSION-DEPENDENT: URL.parse, Baseline newly available (2024-09-16)

import { once } from "node:events";
import http from "node:http";
import https from "node:https";
import net, { BlockList, isIP } from "node:net";
import tls from "node:tls";

// Parse: null or false Instead of an Exception
// NOTE: A valid URL is not a safe URL. The parser only says which parts it has.
URL.parse("shop.example/cart");               // => null
URL.canParse("shop.example/cart");            // => false
URL.parse("https://shop.example/cart").host;  // => shop.example
URL.parse("javascript:alert(1)").protocol;    // => javascript:

// Problem: A Check on the Text Reads the Address Differently Than the Browser
// NOTE: One counterexample per check. Compare parts of the parsed URL, never the text.
const sOwnOrigin = "https://shop.example";

"https://shop.example.evil.example/".startsWith(sOwnOrigin);    // => true (another host)
"https://evil.example/?shop.example".includes("shop.example");  // => true (the name is in the query)
"https://evilshop.example/".endsWith("shop.example/");          // => true (another domain)
URL.parse("https://shop.example@evil.example/").hostname;       // => evil.example (the part before @ is a user name)

// Open Redirect: The Page after the Login Comes from the Address
// NOTE: The link starts with your own domain, so the user trusts it, and lands on a copy of your login page.
function redirectUnsafe(sNext) {
    return sNext.startsWith("/") ? sNext : "/";  // looks like a path of this website
}
URL.parse(redirectUnsafe("//evil.example"), sOwnOrigin).href;  // => https://evil.example/ (what the browser does)

// Open Redirect: Resolve like the Browser, Then Compare the Origin
function getRedirect(xNext) {
    const oURL = typeof xNext === "string" ? URL.parse(xNext, sOwnOrigin) : null;
    return oURL?.origin === sOwnOrigin && !oURL.username ? oURL.href : `${sOwnOrigin}/`;
}
getRedirect("/orders?page=2");       // => https://shop.example/orders?page=2
getRedirect("//evil.example");       // => https://shop.example/
getRedirect("/\\evil.example");      // => https://shop.example/ (the parser reads "\" as "/")
getRedirect("javascript:alert(1)");  // => https://shop.example/
getRedirect(undefined);              // => https://shop.example/

// Trap: Checked Correctly, but Sent Only the Path
// NOTE: The path of an own URL can start with "//". Send the complete checked address.
const oChecked = URL.parse("/.//evil.example", sOwnOrigin);

oChecked.origin === sOwnOrigin;                   // => true
URL.parse(oChecked.pathname, sOwnOrigin).origin;  // => https://evil.example
URL.parse(oChecked.href, sOwnOrigin).origin;      // => https://shop.example

// Open Redirect: Better, the Address Contains Only a Name
const mPages = new Map([["cart", "/cart"], ["orders", "/orders"]]);
const getPage = (sName) => mPages.get(sName) ?? "/";

getPage("orders");          // => /orders
getPage("//evil.example");  // => /

// Helper: A Public and an Internal Server, Both on This Computer
// NOTE: The public one answers "/moved" with a redirect to the internal one.
async function withServers(work) {
    const start = async (handle) => {
        const oServer = http.createServer(handle).listen(0, "127.0.0.1");
        await once(oServer, "listening");
        return { Server: oServer, Origin: `http://127.0.0.1:${oServer.address().port}` };
    };
    const oInternal = await start((request, response) => response.end("internal data"));
    const oPublic = await start((request, response) => {
        if (request.url === "/moved") {
            response.writeHead(302, { Location: `${oInternal.Origin}/` }).end();
        } else {
            response.end("a picture");
        }
    });
    try {
        return await work(oPublic.Origin, oInternal.Origin);
    } finally {
        for (const { Server } of [oInternal, oPublic]) {
            Server.close();
            Server.closeAllConnections();
        }
    }
}

// SSRF: The Server Fetches an Address That a User Has Sent
// NOTE: The user cannot reach the internal server. Your server can, and passes the answer on.
const fetchUnsafe = async (sURL) => (await fetch(sURL)).text();

withServers((sPublic, sInternal) => fetchUnsafe(sInternal));  // => internal data

// SSRF: An Allowlist of Origins
// NOTE: The origin has scheme, host and port. So "file:", another port and a similar name do not match.
function checkOrigin(sURL, mAllowed) {
    const oURL = URL.parse(sURL);
    if (!oURL || !mAllowed.has(oURL.origin) || oURL.username || oURL.password) {
        throw new Error("Address is not allowed");
    }
    return oURL;
}
const fetchFirstCheck = async (sURL, mAllowed) => (await fetch(checkOrigin(sURL, mAllowed))).text();

withServers((sPublic) => fetchFirstCheck(`${sPublic}/logo`, new Set([sPublic])));  // => a picture
withServers((sPublic, sInternal) => fetchFirstCheck(sInternal, new Set([sPublic])))
    .catch((oError) => oError.message);  // => Address is not allowed

// Trap: fetch Follows a Redirect Without Asking the Allowlist Again
withServers((sPublic) => fetchFirstCheck(`${sPublic}/moved`, new Set([sPublic])));  // => internal data

// SSRF: Check Each Step, and Limit Their Number
async function fetchAllowed(sURL, mAllowed, iMaxSteps = 3) {
    let oURL = checkOrigin(sURL, mAllowed);
    for (let iStep = 0; iStep < iMaxSteps; iStep++) {
        const oResponse = await fetch(oURL, { redirect: "manual", signal: AbortSignal.timeout(5000) });
        const sLocation = oResponse.headers.get("location");
        if (oResponse.status < 300 || oResponse.status > 399 || !sLocation) {
            return oResponse.text();
        }
        await oResponse.body?.cancel();
        oURL = checkOrigin(new URL(sLocation, oURL).href, mAllowed);
    }
    throw new Error("Too many redirects");
}
withServers((sPublic) => fetchAllowed(`${sPublic}/logo`, new Set([sPublic])));  // => a picture
withServers((sPublic) => fetchAllowed(`${sPublic}/moved`, new Set([sPublic])))
    .catch((oError) => oError.message);  // => Address is not allowed

// Private Addresses: When Every Public Host Must Be Possible, for Example for Webhooks
// NOTE: A blocklist is weaker than an allowlist. These are the important ranges, not all special ones.
const oPrivate = new BlockList();

for (const [sNet, iBits] of [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
    ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 4], ["240.0.0.0", 4]
]) {
    oPrivate.addSubnet(sNet, iBits);
}
for (const [sNet, iBits] of [
    ["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]
]) {
    oPrivate.addSubnet(sNet, iBits, "ipv6");
}
oPrivate.check("10.1.2.3");                 // => true
oPrivate.check("203.0.113.10");             // => false (stands for a public address)
oPrivate.check("::ffff:10.1.2.3", "ipv6");  // => true (IPv4 address in the form of IPv6)

// Trap: check() Says false for Everything It Cannot Read
// NOTE: false means "not in the list", not "public". So first make sure that it is an address, and name its type.
oPrivate.check("::1");          // => false (without "ipv6", it is read as IPv4)
oPrivate.check("::1", "ipv6");  // => true
oPrivate.check("localhost");    // => false (a name, not an address)

function isPublicAddress(sAddress) {
    const iType = isIP(sAddress);
    return iType !== 0 && !oPrivate.check(sAddress, `ipv${iType}`);
}
["203.0.113.10", "127.0.0.1", "::1", "localhost"].map(isPublicAddress);  // => [true, false, false, false]

// Trap: A Number Can Be an Address
// NOTE: The URL parser turns it into the normal form. Check the hostname after the parsing.
isIP("2130706433");                        // => 0
URL.parse("http://2130706433/").hostname;  // => 127.0.0.1

// Private Addresses: Check When the Connection Opens
// NOTE: A check of the name before the request is too early: the name can have another address one moment later.
//       The agent checks the address that it really uses, for each new connection and also after a redirect.
const oGuardedAgent = new http.Agent({ blockList: oPrivate });

// NOTE: Stands for the DNS server of somebody else, who gives a public name an internal address.
function lookupInternal(sName, oOptions, done) {
    setImmediate(() => {
        if (oOptions.all) {
            done(null, [{ address: "127.0.0.1", family: 4 }]);
        } else {
            done(null, "127.0.0.1", 4);
        }
    });
}
async function getStatus(sURL, oAgent) {
    const oRequest = http.get(sURL, { agent: oAgent, lookup: lookupInternal });
    try {
        const [oResponse] = await once(oRequest, "response");
        oResponse.resume();
        return oResponse.statusCode;
    } catch (oError) {
        return oError.code;
    }
}
const sendToName = (sInternal, oAgent) => getStatus(`http://pictures.example:${new URL(sInternal).port}/`, oAgent);

withServers((sPublic, sInternal) => sendToName(sInternal, new http.Agent()));  // => 200
withServers((sPublic, sInternal) => sendToName(sInternal, oGuardedAgent));     // => ERR_IP_BLOCKED
withServers((sPublic, sInternal) => getStatus(sInternal, oGuardedAgent));      // => ERR_IP_BLOCKED

// Trap: An Option of the Request Does Not Check a Connection That Is Already Open
// NOTE: So give the list to an agent of its own, and use this agent only for addresses from outside.
withServers(async (sPublic, sInternal) => {
    const oShared = new http.Agent({ keepAlive: true });
    const get = async (oOptions) => {
        const [oResponse] = await once(http.get(sInternal, { agent: oShared, ...oOptions }), "response");
        await oResponse.toArray();
        await new Promise((resolve) => { setImmediate(resolve); });
        return oResponse.statusCode;
    };
    const aStatus = [await get({}), await get({ blockList: oPrivate })];
    oShared.destroy();
    return aStatus;
});  // => [200, 200]

// Trap: https.Agent Accepts the Option blockList and Ignores It
// NOTE: Without an error or a warning. The connection has to be opened by net.connect, which knows the option. The
//       certificate is still compared with the name from the address.
class GuardedAgent extends https.Agent {
    createConnection(oOptions) {
        const oSocket = net.connect({ ...oOptions, blockList: oPrivate });
        return tls.connect({ ...oOptions, socket: oSocket });
    }
}
async function countVisits(oAgent) {
    let iVisits = 0;
    const oServer = net.createServer((oSocket) => {
        iVisits += 1;
        oSocket.on("error", () => {});
        oSocket.destroy();
    }).listen(0, "127.0.0.1");
    await once(oServer, "listening");
    const sURL = `https://pictures.example:${oServer.address().port}/`;
    const [oError] = await once(https.get(sURL, { agent: oAgent, lookup: lookupInternal }), "error");
    oServer.close();
    return [iVisits, oError.code];
}
countVisits(new https.Agent({ blockList: oPrivate }));  // => [1, "ECONNRESET"] (the internal server was reached)
countVisits(new GuardedAgent());                        // => [0, "ERR_IP_BLOCKED"]
