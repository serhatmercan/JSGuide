// VERSION-DEPENDENT: URL.parse, Baseline newly available (2024-09-16); stream as a request body (duplex), Baseline newly available (2026-12-14); ReadableStream.from, not yet Baseline

import { once } from "node:events";
import http from "node:http";
import net from "node:net";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as wait } from "node:timers/promises";

// Helper: Start a Server on a Free Port of This Computer, Run Some Requests, Close It
async function withServer(handle, work, oOptions = {}) {
    const oServer = http.createServer(oOptions, handle);
    oServer.listen(0, "127.0.0.1");  // without the address, the server listens on all networks
    await once(oServer, "listening");
    try {
        return await work(`http://127.0.0.1:${oServer.address().port}`, oServer);
    } finally {
        oServer.close();
        oServer.closeAllConnections();
    }
}

// Helper: Send Text over a Plain Connection and Return the First Line of the Answer
async function sendRaw(oServer, sText) {
    const oSocket = net.connect(oServer.address().port, "127.0.0.1");
    oSocket.write(sText);
    const [oData] = await once(oSocket, "data");
    oSocket.destroy();
    return oData.toString().split("\r\n")[0];
}

// Routes: Method and Path
// NOTE: request.url is only the path, and it comes from outside. new URL("//", sBase) would throw.
function sendJSON(response, iStatus, oBody, oHeaders = {}) {
    const sBody = JSON.stringify(oBody);
    response.writeHead(iStatus, {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(sBody),  // bytes, not characters
        ...oHeaders
    });
    response.end(sBody);
}
function handleRoutes(request, response) {
    const oURL = URL.parse(`http://localhost${request.url}`);
    if (oURL?.pathname !== "/orders") {
        sendJSON(response, 404, { Error: "not found" });
    } else if (request.method !== "GET") {
        sendJSON(response, 405, { Error: "method not allowed" }, { Allow: "GET" });
    } else {
        sendJSON(response, 200, { Page: oURL.searchParams.get("page") });
    }
}
async function ask(sURL, oOptions) {
    const oResponse = await fetch(sURL, oOptions);
    return `${oResponse.status} ${await oResponse.text()}`;
}
withServer(handleRoutes, (sURL) => ask(`${sURL}/orders?page=2`));              // => 200 {"Page":"2"}
withServer(handleRoutes, (sURL) => ask(`${sURL}/order`));                      // => 404 {"Error":"not found"}
withServer(handleRoutes, (sURL) => ask(`${sURL}/orders`, { method: "PUT" }));  // => 405 {"Error":"method not allowed"}
withServer(handleRoutes, (sURL, oServer) => sendRaw(oServer, "GET // HTTP/1.1\r\nHost: localhost\r\n\r\n"));
// => HTTP/1.1 404 Not Found

// Errors: One Place That Catches Everything
// NOTE: http ignores the promise of an async function. Without this wrapper a rejection ends the process.
class HttpError extends Error {
    constructor(iStatus, sMessage) {
        super(sMessage);
        this.Status = iStatus;
    }
}
function withErrors(handle) {
    return async (request, response) => {
        try {
            await handle(request, response);
        } catch (oError) {
            if (response.headersSent) {
                response.destroy();  // too late for a status, but the client sees that the answer is not complete
            } else {
                const iStatus = oError instanceof HttpError ? oError.Status : 500;
                sendJSON(response, iStatus, { Error: iStatus === 500 ? "internal error" : oError.message });
            }
        }
    };
}
const failWithSecret = withErrors(async () => {
    throw new Error("password of the database is wrong");
});
withServer(failWithSecret, (sURL) => ask(sURL));  // => 500 {"Error":"internal error"}

// Body: Read It with a Limit
// NOTE: After the limit nothing is kept any more, but the rest is still read, so that the client can read the answer.
//       requestTimeout ends a client that never stops.
async function readJSON(request, iLimit = 1_000_000) {
    if (request.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
        throw new HttpError(415, "send application/json");
    }
    const aChunks = [];
    let iSize = 0;
    for await (const oChunk of request) {
        iSize += oChunk.length;
        if (iSize <= iLimit) {
            aChunks.push(oChunk);
        } else {
            aChunks.length = 0;
        }
    }
    if (iSize > iLimit) {
        throw new HttpError(413, "body too large");
    }
    try {
        return JSON.parse(Buffer.concat(aChunks));
    } catch {
        throw new HttpError(400, "body is not valid JSON");
    }
}
const saveOrder = withErrors(async (request, response) => {
    const oOrder = await readJSON(request, 1000);
    sendJSON(response, 201, { Saved: oOrder.ID });
});
const post = (sURL, sBody, sType = "application/json") =>
    ask(sURL, { method: "POST", body: sBody, headers: { "Content-Type": sType } });

withServer(saveOrder, (sURL) => post(sURL, "{ \"ID\": 7 }"));        // => 201 {"Saved":7}
withServer(saveOrder, (sURL) => post(sURL, "{ \"ID\": "));           // => 400 {"Error":"body is not valid JSON"}
withServer(saveOrder, (sURL) => post(sURL, "ID=7", "text/plain"));   // => 415 {"Error":"send application/json"}
withServer(saveOrder, (sURL) => post(sURL, "x".repeat(2_000_000)));  // => 413 {"Error":"body too large"}

// Trap: Content-Length Is Missing When the Client Sends the Body in Portions
// NOTE: So it can refuse a request early, but it does not replace the counting.
withServer((request, response) => {
    request.resume();
    response.end(`${request.headers["content-length"]}, ${request.headers["transfer-encoding"]}`);
}, async (sURL) => {
    const oBody = ReadableStream.from([new TextEncoder().encode("{}")]);
    return (await fetch(sURL, { method: "POST", body: oBody, duplex: "half" })).text();
});  // => undefined, chunked

// Timeouts: The Defaults
const oDefaults = http.createServer();

oDefaults.headersTimeout;    // => 60000 (until all headers are there)
oDefaults.requestTimeout;    // => 300000 (until the complete request is there)
oDefaults.keepAliveTimeout;  // => 5000 (between two requests of a connection)
oDefaults.timeout;           // => 0 (silence on the connection: no limit)

// Slow Client: Node.js Answers 408 and Closes the Connection
// NOTE: The times are checked only at intervals, by default every 30 seconds.
const oShortTimes = { headersTimeout: 100, requestTimeout: 200, connectionsCheckingInterval: 20 };

withServer(() => {}, (sURL, oServer) => sendRaw(oServer, "GET / HTTP/1.1\r\nHos"), oShortTimes);
// => HTTP/1.1 408 Request Timeout
withServer((request) => request.on("error", () => {}), (sURL, oServer) => sendRaw(oServer,
    "POST / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 10\r\n\r\nabc"), oShortTimes);
// => HTTP/1.1 408 Request Timeout

// Trap: An Error After the Headers Were Sent
async function* readHalf() {
    yield "first half";
    await wait(20);
    throw new Error("disk failed");
}
async function sendAndHide(request, response) {
    try {
        for await (const sPart of readHalf()) {
            response.write(sPart);
        }
    } catch {
        response.end();  // looks like a complete answer
    }
}
const sendHalf = withErrors(async (request, response) => {
    response.writeHead(200, { "Content-Type": "text/plain" });
    for await (const sPart of readHalf()) {
        response.write(sPart);
    }
    response.end();
});
const readAnswer = async (sURL) => (await fetch(sURL)).text().catch((oError) => `failed: ${oError.name}`);

withServer(sendAndHide, readAnswer);  // => first half (nobody notices)
withServer(sendHalf, readAnswer);     // => failed: TypeError

// Large Answer: pipeline() Waits for a Slow Client
// NOTE: The client reads nothing. The server stops after the buffers are full, far below the 5000 parts.
withServer(async (request, response) => {
    let iProduced = 0;
    function* produce() {
        for (; iProduced < 5000; iProduced += 1) {
            yield Buffer.alloc(100_000);
        }
    }
    request.socket.server.emit("produced", () => iProduced);
    await pipeline(produce(), response).catch(() => {});
}, async (sURL, oServer) => {
    const oSocket = net.connect(oServer.address().port, "127.0.0.1");
    oSocket.pause();
    oSocket.write("GET / HTTP/1.1\r\nHost: localhost\r\n\r\n");
    const [getProduced] = await once(oServer, "produced");
    await wait(200);
    oSocket.destroy();
    return getProduced() < 1000;
});  // => true

// Client Leaves: Stop the Work
// NOTE: The server learns about it a little later. So wait for its report, not for a fixed time.
// The time limit is only a safeguard, for a server that never notices it.
async function* readRows(oReport) {
    try {
        for (let i = 0; ; i += 1) {
            yield `row ${i}\n`;
            await wait(5);
        }
    } finally {
        oReport.Closed = true;
    }
}
async function leaveEarly() {
    const oReport = {};
    const { promise: oClosed, resolve: reportClosed } = Promise.withResolvers();
    return withServer(async (request, response) => {
        oReport.Error = await pipeline(Readable.from(readRows(oReport)), response).catch((oError) => oError.code);
        reportClosed();
    }, async (sURL) => {
        const oController = new AbortController();
        const oResponse = await fetch(sURL, { signal: oController.signal });
        await oResponse.body.getReader().read();
        oController.abort();
        await Promise.race([oClosed, wait(5000, undefined, { ref: false })]);
        return oReport;
    });
}
leaveEarly();  // => { Closed: true, Error: "ERR_STREAM_PREMATURE_CLOSE" }

// Stop: Finish the Running Requests, Then Close All Connections
// NOTE: close() refuses new connections and closes the idle ones at once. A connection that is busy now is kept
//       after its answer, unless the answer says "Connection: close". The time limit ends the rest.
async function stopServer(oServer, iLimit) {
    const oClosed = once(oServer, "close");
    oServer.close();
    const iTimer = setTimeout(() => oServer.closeAllConnections(), iLimit);
    await oClosed;
    clearTimeout(iTimer);
}
async function measureStop(bCloseHeader) {
    return withServer(async (request, response) => {
        await wait(100);
        if (bCloseHeader && !request.socket.server.listening) {
            response.setHeader("Connection", "close");
        }
        response.end("done");
    }, async (sURL, oServer) => {
        const oAnswer = fetch(sURL).then((oResponse) => oResponse.text());
        await once(oServer, "request");
        const fStart = performance.now();
        await stopServer(oServer, 1000);
        const sTime = performance.now() - fStart < 900 ? "at once" : "at the time limit";
        return `${await oAnswer}, closed ${sTime}`;
    });
}
measureStop(false);  // => done, closed at the time limit
measureStop(true);   // => done, closed at once
