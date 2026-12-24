// Page: 400 Boxes in a List
const oList = document.createElement("div");
oList.innerHTML = "<div class=\"box\">Text</div>".repeat(400);
document.body.append(oList);

const aBoxes = [...oList.children];

// Forced Layout: A Read after a Write Must Be Exact, So the Browser Calculates at Once
oList.style.width = "300px";
aBoxes[0].offsetWidth;  // => 300

oList.style.width = "200px";
aBoxes[0].offsetWidth;  // => 200

// Helper: Compare the Time of Two Ways
function measure(work) {
    const fStart = performance.now();
    work();
    document.body.offsetHeight;  // include the layout that is still open
    return performance.now() - fStart;
}
function getMedianTime(work) {
    const aTimes = Array.from({ length: 5 }, () => measure(work));
    return aTimes.sort((fFirst, fSecond) => fFirst - fSecond)[2];
}
let iRun = 0;  // changes in each run, so that every write is a real change

// Trap: Reading in the Loop, One Layout per Box
function setWidthsMixed() {
    iRun += 1;
    for (const oBox of aBoxes) {
        oBox.style.width = `${oList.offsetWidth - iRun}px`;
    }
}

// Better: Read Once, Then Write
function setWidthsSeparated() {
    iRun += 1;
    const iWidth = oList.offsetWidth;
    for (const oBox of aBoxes) {
        oBox.style.width = `${iWidth - iRun}px`;
    }
}
getMedianTime(setWidthsMixed) > 5 * getMedianTime(setWidthsSeparated);  // => true

// Trap: The Read Hides in a Helper
const isTooWide = (oBox) => oBox.scrollWidth > 100;                         // reads
const markBox = (oBox, bWide) => oBox.classList.toggle("wide", bWide);      // writes
const oStyle = document.createElement("style");
oStyle.textContent = ".wide { border: 1px solid }";
document.head.append(oStyle);

function markMixed() {
    aBoxes.forEach((oBox) => oBox.classList.remove("wide"));
    aBoxes.forEach((oBox) => markBox(oBox, isTooWide(oBox)));
}
function markSeparated() {
    aBoxes.forEach((oBox) => oBox.classList.remove("wide"));
    const aWide = aBoxes.map(isTooWide);
    aBoxes.forEach((oBox, i) => markBox(oBox, aWide[i]));
}
getMedianTime(markMixed) > 5 * getMedianTime(markSeparated);  // => true

// Batch: Collect Reads and Writes for the Next Picture
function createLayoutQueue(requestFrame = requestAnimationFrame) {
    const aReads = [];
    const aWrites = [];
    let bRequested = false;
    const run = () => {
        bRequested = false;
        aReads.splice(0).forEach((read) => read());
        aWrites.splice(0).forEach((write) => write());
    };
    const add = (aJobs) => (job) => {
        aJobs.push(job);
        if (!bRequested) {
            bRequested = true;
            requestFrame(run);
        }
    };
    return { read: add(aReads), write: add(aWrites) };
}
function showQueueOrder() {
    return new Promise((resolve) => {
        const oQueue = createLayoutQueue();
        const aOrder = [];
        for (const sPart of ["header", "list"]) {
            oQueue.read(() => aOrder.push(`read ${sPart}`));
            oQueue.write(() => aOrder.push(`write ${sPart}`));
        }
        oQueue.write(() => resolve(aOrder.join(", ")));
    });
}
showQueueOrder();  // => read header, read list, write header, write list

// Many Events, One Write per Picture
function createFrameUpdate(update, requestFrame = requestAnimationFrame) {
    let bRequested = false;
    let xLast;
    return (xValue) => {
        xLast = xValue;
        if (!bRequested) {
            bRequested = true;
            requestFrame(() => {
                bRequested = false;
                update(xLast);
            });
        }
    };
}
function countUpdates() {
    return new Promise((resolve) => {
        const aUpdates = [];
        const showPosition = createFrameUpdate((iPosition) => aUpdates.push(iPosition));
        for (let i = 1; i <= 100; i += 1) {
            showPosition(i);  // like 100 pointermove events before the next picture
        }
        requestAnimationFrame(() => resolve(aUpdates.join(", ")));
    });
}
countUpdates();  // => 100 (one update, with the last position)

// Read w/out a Forced Layout: The Observer Reports after the Layout
function getWidthLater(oElement) {
    return new Promise((resolve) => {
        const oObserver = new ResizeObserver(([oEntry]) => {
            oObserver.disconnect();
            resolve(oEntry.contentRect.width);
        });
        oObserver.observe(oElement);
    });
}
oList.style.width = "250px";
getWidthLater(oList);  // => 250

// Move: transform Changes the Picture, Not the Layout
function moveWithTop(oBox) {
    oBox.style.position = "relative";
    oBox.style.top = "20px";
}
function moveWithTransform(oBox) {
    oBox.style.transform = "translateY(20px)";
}
function getMove(move) {
    const oBox = document.createElement("div");
    document.body.append(oBox);
    const fBefore = oBox.getBoundingClientRect().top;
    const iOffsetBefore = oBox.offsetTop;
    move(oBox);
    const oMove = { Visible: oBox.getBoundingClientRect().top - fBefore, Layout: oBox.offsetTop - iOffsetBefore };
    oBox.remove();
    return oMove;
}
getMove(moveWithTop);        // => { Visible: 20, Layout: 20 }
getMove(moveWithTransform);  // => { Visible: 20, Layout: 0 }

// Containment: Changes Inside a Box Stay Inside
// NOTE: contain: strict needs a fixed size, because the content no longer counts for it.
function getHeightWith(sContain) {
    const oCard = document.createElement("div");
    oCard.style.contain = sContain;
    oCard.innerHTML = "<div style=\"height: 80px\"></div>";
    document.body.append(oCard);
    const iHeight = oCard.offsetHeight;
    oCard.remove();
    return iHeight;
}
getHeightWith("content");  // => 80
getHeightWith("strict");   // => 0

// Insert Many Elements: One Call Instead of a Read per Row
function addRowsMixed(oTarget) {
    for (let i = 0; i < 300; i += 1) {
        oTarget.append(document.createElement("p"));
        oTarget.scrollTop = oTarget.scrollHeight;  // scrollHeight forces a layout
    }
}
function addRowsAtOnce(oTarget) {
    oTarget.append(...Array.from({ length: 300 }, () => document.createElement("p")));
    oTarget.scrollTop = oTarget.scrollHeight;
}
function withLog(addRows) {
    return () => {
        const oLog = document.createElement("div");
        oLog.style.cssText = "height: 100px; overflow: auto";
        document.body.append(oLog);
        addRows(oLog);
        oLog.remove();
    };
}
getMedianTime(withLog(addRowsMixed)) > 5 * getMedianTime(withLog(addRowsAtOnce));  // => true
