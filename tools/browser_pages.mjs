// Used by run_browser_examples.mjs: what each browser file needs, and which files are not covered. The paths are the
// same as in the folder READMEs. A browser file must be in one of the two lists.
//
// A page has these properties, all optional:
// - html         the body, or a function that takes it from the source of the example
// - answer       the server: gets { route, count, isWorkerScript, source, request, response } and returns [status, body,
//                type, headers], null if it has answered by itself, or undefined for a 404. "count" is the number of requests
//                for this address until now.
// - secondPage   the text of a page on another port; "prepare" writes the address of that page into the example
// - prints       a file without a result comment is done after this number of printed lines
// - denied       permissions that the user has refused
import { gzipSync } from "node:zlib";

const TEXT = "text/plain";
const HTML = "text/html";
const JSON_TYPE = "application/json";

const asJSON = (iStatus, xValue, oHeaders) => [iStatus, JSON.stringify(xValue), JSON_TYPE, oHeaders];
const firstBlockComment = (sSource) => sSource.slice(sSource.indexOf("/*") + 2, sSource.indexOf("*/"));

// Stands for https://jsonplaceholder.typicode.com. The titles and post 3 are read from the
// comments of AJAX.js, so the text is there only once; Http.js shows only the IDs.
function answerPosts({ route: sRoute, source: sSource }) {
    switch (sRoute) {
        case "GET /demo/posts/1": case "GET /demo/posts/2": {
            const iID = Number(sRoute.at(-1));
            return asJSON(200, { userId: 1, id: iID, title: new RegExp(`// => Post ${iID}: (.+)`).exec(sSource)?.[1] });
        }
        case "GET /demo/posts/3": return [200, firstBlockComment(sSource).trim(), JSON_TYPE];
        case "GET /demo/posts/0": return asJSON(404, {});
        case "DELETE /demo/posts/1": return asJSON(200, {});
    }
}

const REPORT = "x".repeat(100_000);
const PACKED = gzipSync(REPORT);
function answerOrders({ route: sRoute, count: iCount, request: oRequest, response: oResponse }) {
    switch (sRoute) {
        case "GET /api/orders": return asJSON(200, [{ ID: 1, Text: "Tea" }, { ID: 2, Text: "Milk" }]);
        case "GET /api/orders/99": return asJSON(404, { Message: "No such order" });
        case "GET /api/orders/bad": return [502, "<h1>Bad Gateway</h1>", HTML];
        case "GET /api/orders/empty": return asJSON(500, null);
        case "DELETE /api/orders/1": return [204];
        case "GET /api/old": return [302, "", TEXT, { Location: "/api/orders" }];
        case "GET /api/packed":
            return [200, PACKED, TEXT, {
                "Content-Encoding": "gzip", "Content-Length": PACKED.length, "Access-Control-Allow-Origin": "*"
            }];
        case "GET /api/counter": return asJSON(200, { Requests: iCount }, { "Cache-Control": "max-age=60" });
        case "GET /api/slow":
            setTimeout(() => oResponse.writeHead(200, { "Content-Type": TEXT }).end("done"), 2000);
            return null;
        case "GET /api/report":
            oResponse.writeHead(200, { "Content-Type": TEXT, "Content-Length": REPORT.length });
            sendParts(oResponse, 5);
            return null;
    }
    if (sRoute.endsWith(" /api/echo")) {
        const { "content-type": sType = null, cookie: sCookie } = oRequest.headers;
        return asJSON(200, { Method: oRequest.method, Type: sType, Cookie: sCookie !== undefined });
    }
}
function sendParts(oResponse, iParts) {
    oResponse.write(REPORT.slice(0, REPORT.length / 5));
    if (iParts > 1) setTimeout(sendParts, 40, oResponse, iParts - 1);
    else oResponse.end();
}

function answerShop({ route: sRoute, count: iCount, isWorkerScript: bWorkerScript, source: sSource, response: oResponse }) {
    if (bWorkerScript) return [200, sSource, "text/javascript"];
    const [, sName, sQuery] = /^GET \/shop\/[^/]+\/([^?]*)(.*)$/.exec(sRoute) ?? [];
    switch (sName) {
        case "": return [200, "<!doctype html><title>Shop</title><p>online</p>", HTML];
        case "offline": return [200, "<!doctype html><title>Shop</title><p>You are offline</p>", HTML];
        case "text": return /^\?version=[12]$/.test(sQuery) ? [200, `text ${sQuery.at(-1)}`, TEXT] : undefined;
        case "error": return [500, "sorry", TEXT];
        case "balance": return [200, "100", TEXT, { "Cache-Control": "private, no-store" }];
        case "logo": case "list": return [200, String(iCount), TEXT];
        case "news": case "down":
            if (sName === "news" && iCount === 1) return [200, "1", TEXT];
            oResponse.destroy();  // no answer
            return null;
    }
}

// The second block comment of ImportMaps.js lists the files: address, spaces, text
function answerFiles({ route: sRoute, source: sSource }) {
    const [sAddress, sText] = sSource.split("/*")[2].split("*/")[0].split("\n").map((sLine) => sLine.split(/ {2,}/))
        .find(([sFile]) => sRoute === `GET ${sFile}`) ?? [];
    return sAddress && [200, sText, sAddress.endsWith(".js") ? "text/javascript" : TEXT];
}

export const PAGES = {
    "04-Async-and-Concurrency/Promise.js": { html: "<button>Go</button><p></p>", denied: ["geolocation"], prints: 3 },
    "05-Browser-Platform/AJAX.js": { answer: answerPosts },
    "05-Browser-Platform/BOM.js": { html: `<button>Copy</button><p>Text to copy</p><p id="demo"></p>` },
    "05-Browser-Platform/CrossContext.js": {
        secondPage: (sSource, sOrigin) => firstBlockComment(sSource).replace("http://127.0.0.1:8080", sOrigin),
        prepare: (sSource, sSecondOrigin) => sSource.replace(/(?<=const PRICE_ORIGIN = ")[^"]+/, sSecondOrigin)
    },
    "05-Browser-Platform/DOM.js": {
        html: `<div><div id="Item"></div></div><p id="Element" class="intro">Intro</p><form name="Form"><input name="Email">
            </form><button id="Button">Say Hello</button><div id="Div">\n  <p id="Demo">Demo Paragraph</p>\n</div>
            <ul id="List"></ul>`
    },
    "05-Browser-Platform/DOMUpdates.js": {},
    "05-Browser-Platform/Event.js": { html: "<button>Click</button>" },
    "05-Browser-Platform/EventModel.js": {},
    "05-Browser-Platform/FetchAdvanced.js": { answer: answerOrders },
    "05-Browser-Platform/Files.js": {},
    "05-Browser-Platform/Forms.js": {},
    "05-Browser-Platform/Http.js": { html: firstBlockComment, answer: answerPosts },
    "05-Browser-Platform/IndexedDB.js": {},
    "05-Browser-Platform/Navigation.js": {},
    "05-Browser-Platform/Observers.js": {},
    "05-Browser-Platform/PageLifecycle.js": { answer: () => [204] },
    "05-Browser-Platform/ServiceWorker.js": { answer: answerShop },
    "05-Browser-Platform/Storage.js": {},
    "05-Browser-Platform/UIPrimitives.js": {},
    "05-Browser-Platform/WebComponents.js": {},
    "05-Browser-Platform/WebWorkers.js": {},
    "07-Security/XSS.js": {},
    "08-Performance-and-Memory/LayoutThrashing.js": {},
    "10-Modules-and-Tooling/ImportMaps.js": { html: firstBlockComment, answer: answerFiles }
};

export const NOT_COVERED = {
    "05-Browser-Platform/WebSocketAndSSE.js": "needs a WebSocket server",
    "08-Performance-and-Memory/LongLists.js": "its examples disturb each other when all run at once",
    "08-Performance-and-Memory/LongTasks.js": "its examples disturb each other when all run at once",
    "08-Performance-and-Memory/ResourceLoading.js": "its examples disturb each other when all run at once",
    "12-Third-Party/Axios.js": "needs a library",
    "12-Third-Party/GoogleMap.js": "needs a library and a key",
    "12-Third-Party/jQuery.js": "needs a library"
};
