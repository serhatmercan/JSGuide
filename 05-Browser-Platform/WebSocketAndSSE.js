// Which One: The Direction Decides
// NOTE: Only the server has news (prices, progress, a log): EventSource. It is plain HTTP, connects again by itself and
// tells the server where it stopped. Both sides talk often (a chat, a shared document): WebSocket, but then connecting
// again, the order and lost messages are your work. News every few minutes: fetch() with a timer is enough.

// Server: The Answers That This File Expects
/*
GET /news          200  text/event-stream, then the connection is closed. Each block ends with an empty line:
                          retry: 100                    wait 100 ms before connecting again
                          : a comment, also good as a sign of life

                          id: 1                         comes back in the header Last-Event-ID
                          event: price                  without this line the name is "message"
                          data: 2.5
                        with "Last-Event-ID: 1" the next one: id: 2, data: closed at 6
                        with "Last-Event-ID: 2" status 204
GET /news/html     200  text/html
GET /news/busy     503  text/event-stream
GET /news/token    200  one event with the text of the header Authorization, or "none"
GET /news/endless  200  text/event-stream that stays open, allowed for all origins (CORS)
GET /done          200  "done", allowed for all origins (CORS)

WebSocket /socket  sends each message back, except these:
                     { "Type": "ping" }   answer { "Type": "pong" }
                     { "Type": "bytes" }  answer 1, 2, 3 as binary data
                     { "Type": "drop" }   cuts the connection without a close frame
                     { "Type": "leave" }  closes with the code 4001 and the reason "session over"
WebSocket /silent  accepts the connection and never answers
WebSocket /refused status 403
*/
const wait = (iMilliseconds) => new Promise((resolve) => setTimeout(resolve, iMilliseconds));
const getNext = (oTarget, sType) => new Promise((resolve) => {
    oTarget.addEventListener(sType, resolve, { once: true });
});

// EVENTSOURCE

// Listen: Names, IDs and the End
// NOTE: The error event has no reason. Look at readyState: CONNECTING means that the browser tries again, CLOSED that
// it has given up.
function listen(sURL) {
    const oSource = new EventSource(sURL);
    const aLog = [];
    const note = (oEvent) => aLog.push(`${oEvent.type} ${oEvent.lastEventId}: ${oEvent.data}`);
    oSource.addEventListener("open", () => aLog.push("open"));
    oSource.addEventListener("message", note);  // only events without a name
    oSource.addEventListener("price", note);
    return new Promise((resolve) => {
        oSource.addEventListener("error", () => {
            const bOver = oSource.readyState === EventSource.CLOSED;
            aLog.push(bOver ? "over" : "again");
            if (bOver) resolve(aLog);
        });
    });
}
listen("/news");
// => ["open", "price 1: 2.5", "again", "open", "message 2: closed at 6", "again", "over"]

// End: What the Browser Does Not Try Again
// NOTE: A lost connection is tried again. Every status except 200 and every other Content-Type ends it, also a 503
// while the server restarts. For that case start a new EventSource yourself, with a growing pause as below.
listen("/news/html");  // => ["over"]
listen("/news/busy");  // => ["over"]

// Trap: EventSource Has No Own Headers
// NOTE: The option is ignored without an error. For the own origin the cookie goes along, for another one use
// withCredentials. If it must be a header, read the stream with fetch(): ./WebStreams.md in 04-Async-and-Concurrency.
async function askWithToken() {
    const oSource = new EventSource("/news/token", { headers: { Authorization: "Bearer xxx" } });
    const { data: sText } = await getNext(oSource, "message");
    oSource.close();
    return sText;
}
askWithToken();  // => none

// Limit: Six Connections per Origin with HTTP/1.1, for All Tabs Together
// NOTE: So the seventh tab hangs, and with it every normal request. HTTP/2 puts all of them into one connection.
// localhost is another origin than 127.0.0.1, so the other examples are not disturbed.
const sOtherOrigin = location.origin.replace("127.0.0.1", "localhost");

async function useAllConnections() {
    const aSources = Array.from({ length: 6 }, () => new EventSource(`${sOtherOrigin}/news/endless`));
    await Promise.all(aSources.map((oSource) => getNext(oSource, "open")));
    const oAnswer = fetch(`${sOtherOrigin}/done`).then((oResponse) => oResponse.text());
    const sFirst = await Promise.race([oAnswer, wait(1000)]);
    aSources[0].close();
    const sThen = await oAnswer;
    aSources.forEach((oSource) => oSource.close());
    return [sFirst ?? "waits", sThen];
}
useAllConnections();  // => ["waits", "done"]

// WEBSOCKET

// Address: https Gives wss, http Gives ws
// SAFETY: Always wss in production. Put no token into the address, it ends up in logs; send it as the first message
// (team advice). A foreign page can connect, too, and cookies can go along: CORS does not protect a WebSocket. So the
// server must check the header Origin, as for each request that changes something: ./CSRF.md in 07-Security.
const getSocketURL = (sPath, sOrigin = location.origin) => sOrigin.replace(/^http/, "ws") + sPath;
getSocketURL("/socket", "https://shop.example");  // => wss://shop.example/socket

async function connectToOtherOrigin() {
    const oSocket = new WebSocket(getSocketURL("/socket", sOtherOrigin));
    const oEvent = await getNext(oSocket, "open");
    oSocket.close();
    return oEvent.type;
}
connectToOtherOrigin();  // => open

// States: Too Early Is an Error, Too Late Is Lost Quietly
async function showStates() {
    const oSocket = new WebSocket(getSocketURL("/socket"));
    const aLog = [oSocket.readyState];
    try {
        oSocket.send("too early");
    } catch (oError) {
        aLog.push(oError.name);
    }
    await getNext(oSocket, "open");
    aLog.push(oSocket.readyState);
    oSocket.close();
    aLog.push(oSocket.readyState);
    await getNext(oSocket, "close");
    aLog.push(oSocket.readyState, oSocket.send("too late"));
    return aLog;
}
showStates();  // => [0, "InvalidStateError", 1, 2, 3, undefined]

// Close: The Code Says What Happened
// NOTE: 1000 is the normal end, 1005 means that no code was sent, 1006 that the connection just broke. Pages may send
// 1000 and 3000 to 4999. The error event has no reason: scripts must not find out which servers exist.
async function getClose(sPath, act) {
    const oSocket = new WebSocket(getSocketURL(sPath));
    let sError = "no error event";
    oSocket.addEventListener("error", (oEvent) => { sError = `error event: ${oEvent.message}`; });
    oSocket.addEventListener("open", () => act(oSocket));
    const { code: iCode, reason: sReason, wasClean: bClean } = await getNext(oSocket, "close");
    return [iCode, sReason, bClean, sError];
}
const sendType = (oSocket, sType) => oSocket.send(JSON.stringify({ Type: sType }));

getClose("/socket", (oSocket) => oSocket.close(1000, "done"));  // => [1000, "done", true, "no error event"]
getClose("/socket", (oSocket) => oSocket.close());              // => [1005, "", true, "no error event"]
getClose("/socket", (oSocket) => sendType(oSocket, "leave"));   // => [4001, "session over", true, "no error event"]
getClose("/socket", (oSocket) => sendType(oSocket, "drop"));    // => [1006, "", false, "no error event"]
getClose("/refused");                                           // => [1006, "", false, "error event: undefined"]

// Message: Check the Shape Before Use
// NOTE: The text comes from outside, as with postMessage(): ./CrossContext.js.
function parseMessage(xData) {
    try {
        const oMessage = JSON.parse(xData);
        return typeof oMessage?.Type === "string" ? oMessage : null;
    } catch {
        return null;
    }
}
parseMessage('{"Type":"note","Text":"Tea"}');  // => { Type: "note", Text: "Tea" }
parseMessage("null");                          // => null
parseMessage("<h1>Error</h1>");                // => null

// Pause: Longer After Each Failure, and Random
// NOTE: After a restart of the server all pages come back. Without the random part they come at the same moment.
const getPause = (iFailures, fRandom = Math.random()) => Math.round(fRandom * Math.min(30_000, 1000 * 2 ** iFailures));

[0, 1, 2, 3, 4, 5, 6].map((iFailures) => getPause(iFailures, 1));  // => [1000, 2000, 4000, 8000, 16000, 30000, 30000]

// Live Connection: Queue, Sign of Life, Connect Again
// NOTE: A page cannot send the ping of the protocol, so it needs an own message. Without it, a dead network can stay
// unnoticed for minutes.
// NOTE: "Sent" does not mean "arrived". What must not be lost needs an ID and an answer from the server.
class LiveSocket {
    #sURL;
    #oOptions;
    #oSocket;
    #oListening;
    #aQueue = [];
    #iFailures = 0;
    #iTimer;
    #bEnded = false;

    constructor(sURL, oOptions) {
        this.#sURL = sURL;
        this.#oOptions = { getPause, SignOfLife: 30_000, MaxQueue: 100, ...oOptions };
        this.#connect();
    }
    send(oMessage) {
        if (this.#bEnded) throw new Error("connection ended");
        if (this.#oSocket.readyState === WebSocket.OPEN) {
            this.#oSocket.send(JSON.stringify(oMessage));
        } else if (this.#aQueue.length < this.#oOptions.MaxQueue) {
            this.#aQueue.push(oMessage);
        } else {
            throw new Error("queue full");
        }
    }
    close() {
        this.#end("closed by the page");
    }
    #connect() {
        this.#oSocket = new WebSocket(this.#sURL);
        this.#oListening = new AbortController();
        const oListening = { signal: this.#oListening.signal };
        let bHeard = true;

        this.#oSocket.addEventListener("open", () => {
            this.#iTimer = setInterval(() => {
                if (!bHeard) return this.#connectAgain();
                bHeard = false;
                this.#oSocket.send(JSON.stringify({ Type: "ping" }));  // not through the queue
            }, this.#oOptions.SignOfLife);
            this.#aQueue.splice(0).forEach((oMessage) => this.send(oMessage));
            this.#oOptions.onState("open");  // last, because the page may call close() in it
        }, oListening);
        this.#oSocket.addEventListener("message", (oEvent) => {
            bHeard = true;
            this.#iFailures = 0;  // not at "open": a server can accept and then fail at once
            const oMessage = parseMessage(oEvent.data);
            if (oMessage && oMessage.Type !== "pong") this.#oOptions.onMessage(oMessage);
        }, oListening);
        this.#oSocket.addEventListener("close", (oEvent) => {
            const bOwnCode = oEvent.code >= 4000;  // here: the server does not want this page any more
            if (bOwnCode) this.#end(oEvent.reason);
            else this.#connectAgain();
        }, oListening);
    }
    #drop() {
        clearInterval(this.#iTimer);
        this.#oListening.abort();  // on a dead network the close event would come much later
        this.#oSocket.close();
    }
    #connectAgain() {
        this.#drop();
        this.#iTimer = setTimeout(() => this.#connect(), this.#oOptions.getPause(this.#iFailures));
        this.#iFailures += 1;
        this.#oOptions.onState("lost");
    }
    #end(sReason) {
        if (this.#bEnded) return;
        this.#bEnded = true;
        this.#drop();
        this.#oOptions.onState(`ended: ${sReason}`);
    }
}

// Live Connection: Three Bad Moments
function playConnection(sPath, iSignOfLife, act) {
    return new Promise((resolve) => {
        const aLog = [];
        const note = (sText) => {
            aLog.push(sText);
            act(oLive, sText, aLog);
            if (sText.startsWith("ended")) resolve(aLog);
        };
        const oLive = new LiveSocket(getSocketURL(sPath), {
            getPause: () => 50,
            SignOfLife: iSignOfLife,
            onState: note,
            onMessage: (oMessage) => note(oMessage.Text)
        });
        act(oLive, "start", aLog);
    });
}

// NOTE: Cut in the middle: "B" waits in the queue until the connection is back.
playConnection("/socket", 5000, (oLive, sText) => {
    if (sText === "start") oLive.send({ Type: "note", Text: "A" });
    if (sText === "A") oLive.send({ Type: "drop" });
    if (sText === "lost") oLive.send({ Type: "note", Text: "B" });
    if (sText === "B") oLive.close();
});
// => ["open", "A", "lost", "open", "B", "ended: closed by the page"]

// NOTE: Silence: no answer to the ping, so the connection counts as lost.
playConnection("/silent", 200, (oLive, sText, aLog) => {
    if (aLog.join() === "open,lost,open") oLive.close();
});
// => ["open", "lost", "open", "ended: closed by the page"]

// NOTE: Sent away: connecting again would not help.
playConnection("/socket", 5000, (oLive, sText) => {
    if (sText === "open") oLive.send({ Type: "leave" });
});
// => ["open", "ended: session over"]

// Leaving the Page: Close Early, Connect Again After the Return
// NOTE: Close at pagehide, and start again at pageshow if "persisted" is true. In Firefox 162 an open WebSocket or
// EventSource keeps the page out of the back/forward cache, also if you close it at pagehide: ./PageLifecycle.md.

// Sending: Too Fast Fills the Memory
// NOTE: send() never waits. bufferedAmount says how much is still there, but there is no event for it. For receiving
// there is nothing like this: a fast server can fill the memory of a slow page.
async function sendParts(iParts, iLimit) {
    const oSocket = new WebSocket(getSocketURL("/silent"));
    await getNext(oSocket, "open");
    const oPart = new Uint8Array(1_000_000);
    let iMost = 0;
    for (let i = 0; i < iParts; i += 1) {
        while (oSocket.bufferedAmount > iLimit && oSocket.readyState === WebSocket.OPEN) await wait(5);
        oSocket.send(oPart);
        iMost = Math.max(iMost, oSocket.bufferedAmount);
    }
    oSocket.close();
    return iMost;
}
async function comparePressure() {
    const iFree = await sendParts(20, Infinity);
    const iLimited = await sendParts(20, 0);
    return [Math.round(iFree / 1e6), Math.round(iLimited / 1e6)];
}
comparePressure();  // => [20, 1]

// Binary Data: Blob, Unless You Ask for a Buffer
async function getBytes(sType) {
    const oSocket = new WebSocket(getSocketURL("/socket"));
    if (sType) oSocket.binaryType = sType;
    await getNext(oSocket, "open");
    sendType(oSocket, "bytes");
    const { data: xData } = await getNext(oSocket, "message");
    oSocket.close();
    return [xData.constructor.name, ...new Uint8Array(await new Response(xData).arrayBuffer())];
}
getBytes();               // => ["Blob", 1, 2, 3]
getBytes("arraybuffer");  // => ["ArrayBuffer", 1, 2, 3]
