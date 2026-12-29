// Server: The Answers That This File Expects
// NOTE: A service worker needs HTTPS. Only http://localhost and http://127.0.0.1 work without it, for development.
/*
GET /shop/<name>/                   200  a page with the text "online"
GET /shop/<name>/offline            200  a page with the text "You are offline"
GET /shop/<name>/text?version=<n>   200  "text <n>", for the versions 1 and 2, otherwise 404
GET /shop/<name>/logo, /list        200  the number of requests for this address until now
GET /shop/<name>/news               the same for the first request, then the connection is closed without an answer
GET /shop/<name>/down               the connection is closed without an answer
GET /shop/<name>/error              500  "sorry"
GET /shop/<name>/balance            200  "100", Cache-Control: private, no-store
GET /shop/<name>/ServiceWorker.js   200  this file
*/

// One File for Both Sides: The Page Registers It, and Then It Also Runs as the Service Worker
// NOTE: In a project the service worker has its own file, for example /sw.js, and always the same address. Here
// "?version=" plays a new release.
const bInPage = "document" in self;
const sFile = bInPage ? document.currentScript.src : null;
const inPage = (run) => (bInPage ? run() : undefined);

// SERVICE WORKER

// Store: What Belongs in the Cache
// SAFETY: Only what is the same for every user. put() takes nearly everything and does not look at Cache-Control, so
// decide it here. "basic" means: an answer of the own origin.
function isStorable(oRequest, oResponse) {
    const sControl = oResponse.headers.get("Cache-Control") ?? "";
    return oRequest.method === "GET" && oResponse.status === 200 && oResponse.type === "basic"
        && !/no-store|private/i.test(sControl);
}

function runShop(sVersion) {
    // NOTE: All apps of an origin share the caches. The scope in the name keeps them apart, the version comes last.
    const sPrefix = `shop ${self.registration.scope} `;
    const sCacheName = `${sPrefix}v${sVersion}`;
    const getURL = (sName) => new URL(sName, self.registration.scope).href;
    const findStored = async (xRequest) => (await caches.open(sCacheName)).match(xRequest);

    // Install: Everything or Nothing
    // NOTE: If the promise in waitUntil() is rejected, this version is thrown away and the old one stays.
    // "reload" goes past the HTTP cache, otherwise an old file could get into the new version.
    async function fillCache() {
        const oCache = await caches.open(sCacheName);
        await oCache.addAll([new Request(getURL("offline"), { cache: "reload" })]);
        const oText = await fetch(getURL(`text?version=${sVersion}`), { cache: "reload" });
        if (!oText.ok) throw new Error(`text: status ${oText.status}`);
        await oCache.put(getURL("text"), oText);
    }
    self.addEventListener("install", (oEvent) => oEvent.waitUntil(fillCache()));

    // Activate: Now No Page Uses the Old Version Any More, So Delete Its Cache
    async function deleteOldCaches() {
        const aNames = await caches.keys();
        const aOld = aNames.filter((sName) => sName.startsWith(sPrefix) && sName !== sCacheName);
        await Promise.all(aOld.map((sName) => caches.delete(sName)));
    }
    self.addEventListener("activate", (oEvent) => oEvent.waitUntil(deleteOldCaches()));

    // Message: The Page Decides When
    self.addEventListener("message", (oEvent) => {
        if (oEvent.data === "skipWaiting") oEvent.waitUntil(self.skipWaiting());
        if (oEvent.data === "claim") oEvent.waitUntil(self.clients.claim());
    });

    // Strategies: Cache First, Network First, Stale While Revalidate
    // NOTE: waitUntil() keeps the service worker alive until the copy is stored, also when the page has its answer.
    async function load(oEvent) {
        const oResponse = await fetch(oEvent.request);
        if (isStorable(oEvent.request, oResponse)) {
            const oCopy = oResponse.clone();
            oEvent.waitUntil(caches.open(sCacheName).then((oCache) => oCache.put(oEvent.request, oCopy)));
        }
        return oResponse;
    }
    const cacheFirst = async (oEvent) => (await findStored(oEvent.request)) ?? load(oEvent);

    async function networkFirst(oEvent) {
        try {
            return await load(oEvent);
        } catch (oError) {  // no answer at all; an answer with status 500 does not come here
            const oStored = await findStored(oEvent.request);
            if (!oStored) throw oError;
            return oStored;
        }
    }
    function staleWhileRevalidate(oEvent) {
        const oStored = findStored(oEvent.request);
        const oFresh = oStored.then(() => load(oEvent));
        oEvent.waitUntil(oFresh.catch(() => {}));
        return oStored.then((oResponse) => oResponse ?? oFresh);
    }
    async function getPage(oEvent) {  // pages are not stored here: they often show personal data
        try {
            return await fetch(oEvent.request);
        } catch {
            return (await findStored(getURL("offline"))) ?? Response.error();
        }
    }
    const oStrategies = new Map([
        ["text", cacheFirst], ["logo", cacheFirst], ["news", networkFirst], ["list", staleWhileRevalidate]
    ]);

    // Fetch: Answer Only What You Know, Everything Else Goes the Normal Way
    // NOTE: respondWith() must be called at once, not after an await.
    self.addEventListener("fetch", (oEvent) => {
        const { request: oRequest } = oEvent;
        const oURL = new URL(oRequest.url);
        if (oRequest.method !== "GET" || oURL.origin !== self.location.origin) return;
        const answer = oStrategies.get(oURL.pathname.split("/").at(-1));
        if (oRequest.mode === "navigate") oEvent.respondWith(getPage(oEvent));
        else if (answer) oEvent.respondWith(answer(oEvent));
    });
}

// Emergency Exit: A Version That Removes Itself
// NOTE: Put it at the address of the broken one. Pages that are open are loaded again, now without a service worker.
function removeItself() {
    async function clean() {
        const aNames = await caches.keys();
        const aOwn = aNames.filter((sName) => sName.startsWith(`shop ${self.registration.scope} `));
        await Promise.all(aOwn.map((sName) => caches.delete(sName)));
        await self.registration.unregister();
        const aPages = await self.clients.matchAll({ type: "window" });
        aPages.forEach((oPage) => oPage.navigate(oPage.url));
    }
    self.addEventListener("install", () => self.skipWaiting());
    self.addEventListener("activate", (oEvent) => oEvent.waitUntil(clean()));
}

if (!bInPage) {
    const sVersion = new URL(self.location).searchParams.get("version");
    if (sVersion === "remove") removeItself();
    else runShop(sVersion);
}

// PAGE

// Helper: Register a Version, Wait for a State, Open a Page in a Frame
// NOTE: Each example has its own scope, so they do not disturb each other.
const getScope = (sName) => `/shop/${sName}/`;
const register = (sName, sVersion) =>
    navigator.serviceWorker.register(`${sFile}?version=${sVersion}`, { scope: getScope(sName) });

function waitForState(oWorker, ...aStates) {
    return new Promise((resolve) => {
        const check = () => aStates.includes(oWorker.state) && resolve(oWorker.state);
        oWorker.addEventListener("statechange", check);
        check();
    });
}
async function start(sName, sVersion = "1", sState = "activated") {
    const oRegistration = await register(sName, sVersion);
    await waitForState(oRegistration.installing ?? oRegistration.waiting ?? oRegistration.active, sState);
    return oRegistration;
}
async function openPage(sName, sFileName = "") {
    const oFrame = document.createElement("iframe");
    const oLoaded = new Promise((resolve) => oFrame.addEventListener("load", resolve, { once: true }));
    oFrame.src = getScope(sName) + sFileName;
    document.body.append(oFrame);
    await oLoaded;
    return oFrame;
}
const getController = (oFrame) => oFrame.contentWindow.navigator.serviceWorker.controller;
const read = async (oFrame, sFileName) => (await oFrame.contentWindow.fetch(sFileName)).text();

async function end(oRegistration, ...aFrames) {
    aFrames.forEach((oFrame) => oFrame.remove());
    await oRegistration.unregister();
    const aNames = await caches.keys();
    const aOwn = aNames.filter((sName) => sName.includes(` ${oRegistration.scope} `));
    await Promise.all(aOwn.map((sName) => caches.delete(sName)));
}

// Scope: The Place of the File Decides
// NOTE: A file can control its own folder and everything below. So it belongs in the root folder. The header
// Service-Worker-Allowed can allow more.
async function showScope() {
    const oRegistration = await navigator.serviceWorker.register("/shop/place/ServiceWorker.js?version=1");
    const sTooWide = await navigator.serviceWorker
        .register("/shop/place/ServiceWorker.js?version=1", { scope: "/shop/" })
        .catch((oError) => oError.name);
    await waitForState(oRegistration.installing ?? oRegistration.active, "activated");
    await end(oRegistration);
    return [new URL(oRegistration.scope).pathname, sTooWide];
}
inPage(showScope);  // => ["/shop/place/", "SecurityError"]

// First Visit: The Page That Registers Is Not Controlled Until the Next Load
async function showFirstVisit() {
    const oFirst = await openPage("first");
    const oRegistration = await start("first");
    const oSecond = await openPage("first");
    const aBefore = [getController(oFirst), getController(oSecond)].map(Boolean);
    const oChange = new Promise((resolve) => {
        oFirst.contentWindow.navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
    });
    oRegistration.active.postMessage("claim");
    await oChange;
    const bAfterClaim = Boolean(getController(oFirst));
    await end(oRegistration, oFirst, oSecond);
    return [...aBefore, bAfterClaim];
}
inPage(showFirstVisit);  // => [false, true, true]

// Update: The New Version Waits Until No Page Uses the Old One
// NOTE: A reload is not enough, because the old page is still there while the new one loads.
async function showWaiting() {
    const oRegistration = await start("update");
    const oPage = await openPage("update");
    await start("update", "2", "installed");
    const aStates = [oRegistration.active.state, oRegistration.waiting.state, await read(oPage, "text")];
    const oNew = oRegistration.waiting;
    oPage.remove();
    await waitForState(oNew, "activated");
    const oNextPage = await openPage("update");
    aStates.push(await read(oNextPage, "text"));
    await end(oRegistration, oNextPage);
    return aStates;
}
inPage(showWaiting);  // => ["activated", "installed", "text 1", "text 2"]

// Install Failed: The Old Version Stays
async function showFailedInstall() {
    const oRegistration = await start("failed");
    const oUpdate = await register("failed", "3");  // the server has no text for version 3
    const sState = await waitForState(oUpdate.installing, "installed", "redundant");
    const aLog = [sState, oRegistration.active.state, oRegistration.waiting];
    await end(oRegistration);
    return aLog;
}
inPage(showFailedInstall);  // => ["redundant", "activated", null]

// Trap: skipWaiting() Gives an Old Page the New Files
// NOTE: The page has loaded its script from version 1 and now gets everything else from version 2. If its files have a
// hash in the name, the old names are gone with the old cache.
async function showSkipWaiting() {
    const oRegistration = await start("skip");
    const oOldPage = await openPage("skip");
    const aTexts = [await read(oOldPage, "text")];
    await start("skip", "2", "installed");
    const oWaiting = oRegistration.waiting;
    oWaiting.postMessage("skipWaiting");
    await waitForState(oWaiting, "activated");
    aTexts.push(await read(oOldPage, "text"));
    await end(oRegistration, oOldPage);
    return aTexts;
}
inPage(showSkipWaiting);  // => ["text 1", "text 2"]

// Update: Better Ask the User, Then Load the Page Again
// NOTE: The version can be waiting already when the page opens, so look at "waiting" first. Without a controller it is
// the first installation, and there is nothing to ask. All other tabs get the new version, too: each page needs this
// code.
function watchUpdates(oWindow, oRegistration, askUser) {
    const { serviceWorker: oContainer } = oWindow.navigator;
    const offer = async (oWaiting) => {
        if (oContainer.controller && await askUser()) oWaiting.postMessage("skipWaiting");
    };
    let bHadController = Boolean(oContainer.controller);
    oContainer.addEventListener("controllerchange", () => {
        if (bHadController) oWindow.location.reload();
        bHadController = true;
    });
    if (oRegistration.waiting) offer(oRegistration.waiting);
    oRegistration.addEventListener("updatefound", async () => {
        const oInstalling = oRegistration.installing;
        if (await waitForState(oInstalling, "installed", "redundant") === "installed") offer(oInstalling);
    });
}
async function showUpdateQuestion() {
    const oRegistration = await start("ask");
    const oPage = await openPage("ask");
    const aLog = [await read(oPage, "text")];
    watchUpdates(oPage.contentWindow, oRegistration, async () => {
        aLog.push("user says yes");
        return true;
    });
    const oReloaded = new Promise((resolve) => oPage.addEventListener("load", resolve, { once: true }));
    await register("ask", "2");
    await oReloaded;
    aLog.push(await read(oPage, "text"));
    await end(oRegistration, oPage);
    return aLog;
}
inPage(showUpdateQuestion);  // => ["text 1", "user says yes", "text 2"]

// Cache Names: Delete Only Your Own
async function showCacheNames() {
    await caches.open("other app v1");
    const oRegistration = await start("names");
    await start("names", "2");  // no page is open, so it does not wait
    const aNames = (await caches.keys()).filter((sName) => /other|names/.test(sName));
    await end(oRegistration);
    await caches.delete("other app v1");
    return aNames.map((sName) => sName.replace(location.origin, ""));
}
inPage(showCacheNames);  // => ["other app v1", "shop /shop/names/ v2"]

// Strategies: Which Answer Is It? The Server Counts Its Requests
// NOTE: Cache first: files that never change under this name. Network first: what must be current, with the old state
// as a help without a network. Stale while revalidate: at once and nearly current, a list or a picture of a user.
// NOTE: The copy is stored a little after the answer. So the example waits for it before it reads again.
async function waitForCopy(sURL, sText) {
    while (await (await caches.match(sURL))?.text() !== sText) await new Promise((resolve) => setTimeout(resolve, 20));
}
async function readWithCopies(oPage, sName, aCopies) {
    const aTexts = [];
    for (const sCopy of aCopies) {
        aTexts.push(await read(oPage, sName));
        await waitForCopy(getScope("strategies") + sName, sCopy);
    }
    return aTexts;
}
async function showStrategies() {
    const oRegistration = await start("strategies");
    const oPage = await openPage("strategies");
    const oResult = {
        CacheFirst: await readWithCopies(oPage, "logo", ["1", "1"]),
        NetworkFirst: await readWithCopies(oPage, "news", ["1", "1"]),
        Stale: await readWithCopies(oPage, "list", ["1", "2", "3"])
    };
    await end(oRegistration, oPage);
    return oResult;
}
inPage(showStrategies);
// => { CacheFirst: ["1", "1"], NetworkFirst: ["1", "1"], Stale: ["1", "1", "2"] }

// Offline Page: Instead of the Error Page of the Browser
// NOTE: Only when no answer comes. A status 500 is an answer, the user sees it as before.
async function showOffline() {
    const oRegistration = await start("offline");
    const aPages = [await openPage("offline"), await openPage("offline", "down"), await openPage("offline", "error")];
    const aTexts = aPages.map((oPage) => oPage.contentDocument.body.textContent);
    await end(oRegistration, ...aPages);
    return aTexts;
}
inPage(showOffline);  // => ["online", "You are offline", "sorry"]

// Trap: put() Stores Errors and Private Answers, Too
// NOTE: The cache stays on the disk, also after the logout, until your code deletes it or the browser needs the room.
// add() at least refuses errors.
async function tryStore(sName, sMethod = "GET") {
    const sCacheName = `test ${sMethod} ${sName}`;
    const oCache = await caches.open(sCacheName);
    const oRequest = new Request(getScope("store") + sName, { method: sMethod });
    const oResponse = await fetch(oRequest);
    const bStorable = isStorable(oRequest, oResponse);
    const sPut = await oCache.put(oRequest, oResponse).then(() => "stored", (oError) => oError.name);
    const sAdd = await oCache.add(oRequest).then(() => "stored", (oError) => oError.name);
    await caches.delete(sCacheName);
    return [bStorable, sPut, sAdd];
}
inPage(() => tryStore("logo"));          // => [true, "stored", "stored"]
inPage(() => tryStore("balance"));       // => [false, "stored", "stored"]
inPage(() => tryStore("error"));         // => [false, "stored", "TypeError"]
inPage(() => tryStore("logo", "POST"));  // => [false, "TypeError", "TypeError"]

// Trap: An Opaque Answer Says Nothing, Not Even Whether It Is an Error
// NOTE: A file of another origin w/out CORS. Its size counts far more than it is, see the chapter. Load it with
// crossorigin="anonymous" instead. Open this page with 127.0.0.1, then localhost is another origin.
async function showOpaque() {
    const sURL = location.origin.replace("127.0.0.1", "localhost") + getScope("store") + "error";
    const oResponse = await fetch(sURL, { mode: "no-cors" });
    const aLog = [oResponse.type, oResponse.status, isStorable(new Request(sURL), oResponse)];
    const oCache = await caches.open("test opaque");
    aLog.push(await oCache.put(sURL, oResponse).then(() => "stored"));
    await caches.delete("test opaque");
    return aLog;
}
inPage(showOpaque);  // => ["opaque", 0, false, "stored"]

// Update Check: The Browser Compares the File Byte by Byte
// NOTE: It checks when a page of the scope is opened, not more often than your visitors come. For a page that stays
// open for days call update() now and then. "imports" means: the HTTP cache is not used for the file itself, but for
// the files that it loads with importScripts().
async function showUpdateCheck() {
    const oRegistration = await start("check");
    await oRegistration.update();
    const aLog = [oRegistration.updateViaCache, oRegistration.installing, oRegistration.waiting];
    await end(oRegistration);
    return aLog;
}
inPage(showUpdateCheck);  // => ["imports", null, null]

// Get Rid of It: unregister() from a Page
// NOTE: Pages that are open keep the service worker until they are closed. The caches stay, delete them yourself.
async function showUnregister() {
    const oRegistration = await start("away");
    const oOpenPage = await openPage("away");
    await oRegistration.unregister();
    const oNextPage = await openPage("away");
    const aLog = [getController(oOpenPage), getController(oNextPage)].map(Boolean);
    aLog.push((await caches.keys()).some((sName) => sName.includes("/away/ ")));
    await end(oRegistration, oOpenPage, oNextPage);
    return aLog;
}
inPage(showUnregister);  // => [true, false, true]

// Get Rid of It: The Version That Removes Itself
// NOTE: This also helps users whose page comes from the cache and never runs your new code.
async function showRemoval() {
    const oRegistration = await start("remove");
    const oPage = await openPage("remove");
    const oReloaded = new Promise((resolve) => oPage.addEventListener("load", resolve, { once: true }));
    await register("remove", "remove");
    await oReloaded;
    const aLog = [getController(oPage), await navigator.serviceWorker.getRegistration(getScope("remove"))];
    aLog.push((await caches.keys()).some((sName) => sName.includes("/remove/ ")));
    oPage.remove();
    return aLog;
}
inPage(showRemoval);  // => [null, undefined, false]
