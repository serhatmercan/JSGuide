import { once } from "node:events";
import http from "node:http";
import { setImmediate as nextTurn } from "node:timers/promises";
import { gzipSync } from "node:zlib";

// Helper: Start a Server That Counts Its Connections, Run the Requests, Close It
async function withServer(handle, work) {
    const oServer = http.createServer(handle);
    const oCount = { Total: 0, Open: 0, MostOpen: 0 };
    oServer.on("connection", (oSocket) => {
        oCount.Total += 1;
        oCount.Open += 1;
        oCount.MostOpen = Math.max(oCount.MostOpen, oCount.Open);
        oSocket.on("close", () => { oCount.Open -= 1; });
    });
    oServer.listen(0, "127.0.0.1");
    await once(oServer, "listening");
    try {
        return await work(`http://127.0.0.1:${oServer.address().port}`, oCount);
    } finally {
        oServer.close();
        oServer.closeAllConnections();
    }
}

// Helper: Send a Request and Read the Whole Answer
async function send(sURL, oOptions = {}) {
    const oRequest = http.request(sURL, oOptions).end();
    const [oResponse] = await once(oRequest, "response");  // an "error" event rejects this promise
    const sText = (await oResponse.toArray()).join("");
    await nextTurn();  // now the agent has the connection back
    return { Status: oResponse.statusCode, Text: sText, Reused: oRequest.reusedSocket };
}
const answer = (request, response) => response.end("ok");

// Agent: keepAlive Uses One Connection for Many Requests
// NOTE: "agent: false" and "new http.Agent()" close the connection after each answer. The default agent
//       http.globalAgent keeps it, but closes a connection after 5 seconds without traffic.
function countConnections(createAgent) {
    return withServer(answer, async (sURL, oCount) => {
        const oAgent = createAgent();
        for (let i = 0; i < 5; i++) {
            await send(sURL, { agent: oAgent });
        }
        oAgent?.destroy?.();
        return oCount.Total;
    });
}
countConnections(() => new http.Agent({ keepAlive: true }));  // => 1
countConnections(() => undefined);                            // => 1 (http.globalAgent)
countConnections(() => new http.Agent());                     // => 5
countConnections(() => false);                                // => 5

// Trap: A New Agent for Each Request Reuses Nothing
// NOTE: Create one agent when the program starts. Here each agent leaves an open connection behind.
withServer(answer, async (sURL, oCount) => {
    const aAgents = [];
    for (let i = 0; i < 5; i++) {
        const oAgent = new http.Agent({ keepAlive: true });
        aAgents.push(oAgent);
        await send(sURL, { agent: oAgent });
    }
    const iOpen = oCount.Open;
    aAgents.forEach((oAgent) => oAgent.destroy());
    return iOpen;
});  // => 5

// Trap: An Answer Nobody Reads Keeps Its Connection Busy
// NOTE: Also when only the status matters: read the body, or call response.resume() to throw it away.
withServer(answer, async (sURL) => {
    const oAgent = new http.Agent({ keepAlive: true, maxSockets: 1 });
    const countWaiting = () => Object.values(oAgent.requests).flat().length;

    const [oFirst] = await once(http.get(sURL, { agent: oAgent }), "response");
    const oSecond = send(sURL, { agent: oAgent });
    await nextTurn();
    const iBefore = countWaiting();
    oFirst.resume();
    await oSecond;
    const iAfter = countWaiting();
    oAgent.destroy();
    return [iBefore, iAfter];
});  // => [1, 0]

// Limits: maxSockets Is per Host and Port, maxTotalSockets for All
// NOTE: Without a limit, 6 requests at the same time open 6 connections, and 1000 requests open 1000.
//       The requests above the limit wait in the agent, without a time limit of their own.
async function answerLater(request, response) {
    await nextTurn();
    response.end("ok");
}
function countMostOpen(oOptions) {
    return withServer(answerLater, (sFirstURL, oFirst) => withServer(answerLater, async (sSecondURL, oSecond) => {
        const oAgent = new http.Agent({ keepAlive: true, ...oOptions });
        const aURLs = [sFirstURL, sSecondURL].flatMap((sURL) => Array(6).fill(sURL));
        await Promise.all(aURLs.map((sURL) => send(sURL, { agent: oAgent })));
        oAgent.destroy();
        return [oFirst.MostOpen, oSecond.MostOpen];
    }));
}
countMostOpen({});                      // => [6, 6]
countMostOpen({ maxSockets: 2 });       // => [2, 2]
countMostOpen({ maxTotalSockets: 4 });  // => [4, 1] (the second host waits for the first)

// Limits: maxFreeSockets Is the Number of Unused Connections That Stay Open
withServer(answerLater, async (sURL) => {
    const oAgent = new http.Agent({ keepAlive: true, maxFreeSockets: 2 });
    await Promise.all(Array.from({ length: 6 }, () => send(sURL, { agent: oAgent })));
    const iFree = Object.values(oAgent.freeSockets).flat().length;
    oAgent.destroy();
    return iFree;
});  // => 2

// Reset: The Server Closes a Connection That the Client Is about to Reuse
// NOTE: In real life this is a race: the server ends an unused connection while the next request is on its way.
//       To get the same result each time, this server closes the connection when a second request arrives on it.
//       If the server sends "Keep-Alive: timeout=5", the agent stops using the connection one second earlier
//       (since Node.js 24.7). Behind a proxy that does not send this header, expect the reset.
function answerOnce(request, response) {
    if (request.socket.WasUsed) {
        request.socket.destroy();
        return;
    }
    request.socket.WasUsed = true;
    response.end("ok");
}
withServer(answerOnce, async (sURL) => {
    const oAgent = new http.Agent({ keepAlive: true });
    await send(sURL, { agent: oAgent });
    const oRequest = http.get(sURL, { agent: oAgent });
    const [oError] = await once(oRequest, "error");
    oAgent.destroy();
    return [oError.code, oError.message, oRequest.reusedSocket];
});  // => ["ECONNRESET", "socket hang up", true]

// Reset: Repeat Once, and Only What May Run Twice
// NOTE: After a reset nobody knows if the server has worked on the request. GET, HEAD, OPTIONS, PUT and DELETE
//       may run twice, POST may not. A reset on a new connection has another reason, so it is not repeated.
const mRepeatable = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);

async function sendWithRetry(sURL, oOptions) {
    const sendOnce = async (oAgent) => {
        const oRequest = http.request(sURL, { ...oOptions, agent: oAgent }).end();
        try {
            const [oResponse] = await once(oRequest, "response");
            const sText = (await oResponse.toArray()).join("");
            await nextTurn();
            return sText;
        } catch (oError) {
            const bResetOnReuse = oError.code === "ECONNRESET" && oRequest.reusedSocket;
            oError.MayRepeat = bResetOnReuse && mRepeatable.has(oOptions.method);
            throw oError;
        }
    };
    try {
        return await sendOnce(oOptions.agent);
    } catch (oError) {
        if (!oError.MayRepeat) {
            throw oError;
        }
        return sendOnce(false);  // a connection of its own, so it cannot meet the next old one
    }
}
function sendTwice(sMethod) {
    return withServer(answerOnce, async (sURL) => {
        const oOptions = { method: sMethod, agent: new http.Agent({ keepAlive: true }) };
        await sendWithRetry(sURL, oOptions);
        const sResult = await sendWithRetry(sURL, oOptions).catch((oError) => oError.code);
        oOptions.agent.destroy();
        return sResult;
    });
}
sendTwice("GET");   // => ok
sendTwice("POST");  // => ECONNRESET

// Time Limit: The Option timeout Only Reports, It Does Not Stop the Request
// NOTE: It counts the time without traffic. A signal limits the whole request, with the time in the queue.
const keepWaiting = () => {};  // a server that never answers

withServer(keepWaiting, async (sURL) => {
    const oRequest = http.get(sURL, { timeout: 30 });
    await once(oRequest, "timeout");
    const bStopped = oRequest.destroyed;
    oRequest.destroy(new Error("no answer in time"));
    const [oError] = await once(oRequest, "error");
    return [bStopped, oError.message];
});  // => [false, "no answer in time"]

withServer(keepWaiting, async (sURL) => {
    const oRequest = http.get(sURL, { signal: AbortSignal.timeout(30) });
    const [oError] = await once(oRequest, "error");
    return [oError.name, oError.cause.name];
});  // => ["AbortError", "TimeoutError"]

// fetch: Follows Redirects and Unpacks the Body, http.request Does Neither
function answerSpecial(request, response) {
    if (request.url === "/old") {
        response.writeHead(302, { Location: "/new" }).end();
    } else {
        response.writeHead(200, { "Content-Encoding": "gzip" }).end(gzipSync("Hello"));
    }
}
withServer(answerSpecial, async (sURL) => (await send(`${sURL}/old`)).Status);                  // => 302
withServer(answerSpecial, async (sURL) => (await fetch(`${sURL}/old`)).status);                 // => 200
withServer(answerSpecial, async (sURL) => (await send(`${sURL}/new`)).Text.includes("Hello"));  // => false
withServer(answerSpecial, async (sURL) => (await fetch(`${sURL}/new`)).text());                 // => Hello

// fetch: Reuses Connections in a Pool of Its Own
// NOTE: http.Agent has no effect on fetch. For limits, fetch needs a "dispatcher" of the undici package.
// More: ./FetchAdvanced.js in 05-Browser-Platform for the options of fetch in a page
withServer(answer, async (sURL, oCount) => {
    for (let i = 0; i < 5; i++) {
        await (await fetch(sURL, { agent: false })).text();  // the option does not exist, fetch ignores it
    }
    return oCount.Total < 5;
});  // => true

// fetch: The Reason of a Network Error Is in cause
withServer(answer, (sURL) => sURL)
    .then((sClosedURL) => fetch(sClosedURL))
    .catch((oError) => [oError.name, oError.message, oError.cause.code]);
// => ["TypeError", "fetch failed", "ECONNREFUSED"]
