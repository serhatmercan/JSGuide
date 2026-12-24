// VERSION-DEPENDENT: Event Timing, Baseline newly available (2025-12-12); scheduler, Long Tasks, Long Animation Frames, not yet Baseline

// Helper: Work That Keeps the Main Thread Busy
function keepBusy(iTime) {
    const fEnd = performance.now() + iTime;
    while (performance.now() < fEnd) { /* busy */ }
}
const wait = (iTime) => new Promise((resolve) => setTimeout(resolve, iTime));

// Long Task: The Time above 50 ms Is the Blocking Time
const getBlockingTime = (aTasks) => aTasks.reduce((iSum, iTime) => iSum + Math.max(0, iTime - 50), 0);

getBlockingTime([200]);             // => 150
getBlockingTime([40, 40, 60, 60]);  // => 20 (the same 200 ms in four tasks)

// Yield: scheduler.yield w/ a Fallback
function yieldToMain() {
    if (globalThis.scheduler?.yield) {
        return scheduler.yield();
    }
    return new Promise((resolve) => setTimeout(resolve, 0));
}

// Time Budget: Yield Only When the Time Is Used Up
async function processItems(aItems, handle, { Budget = 10, getTime = () => performance.now(), pause = yieldToMain } = {}) {
    let fStart = getTime();
    for (const xItem of aItems) {
        handle(xItem);
        if (getTime() - fStart >= Budget) {
            await pause();
            fStart = getTime();
        }
    }
}

// Time Budget: Count the Pauses w/ a Simulated Clock
async function countPauses(iItems, iItemTime, iBudget) {
    let iTime = 0;
    let iPauses = 0;
    await processItems(Array(iItems).fill(iItemTime), (iWork) => { iTime += iWork; }, {
        Budget: iBudget,
        getTime: () => iTime,
        pause: () => { iPauses += 1; }
    });
    return iPauses;
}
countPauses(1000, 1, 0);   // => 1000 (after every item)
countPauses(1000, 1, 10);  // => 100
countPauses(3, 80, 10);    // => 3 (an item of 80 ms stays a long task)

// Observer: Find Long Tasks
const isObservable = (sType) => PerformanceObserver.supportedEntryTypes.includes(sType);

async function collectEntries(sType, work) {
    if (!isObservable(sType)) {
        return [];  // no support is not the same as "no long tasks"
    }
    const aEntries = [];
    const oObserver = new PerformanceObserver((oList) => aEntries.push(...oList.getEntries()));
    await wait(0);  // start in a task of its own
    const fStart = performance.now();
    oObserver.observe({ type: sType });
    await work();
    await wait(100);  // entries arrive after the task
    oObserver.disconnect();
    return aEntries.filter((oEntry) => oEntry.startTime + oEntry.duration > fStart);
}
const aSteps = Array(40).fill(5);  // 40 steps of 5 ms

collectEntries("longtask", () => aSteps.forEach(keepBusy)).then((aEntries) => aEntries.length);        // => 1
collectEntries("longtask", () => processItems(aSteps, keepBusy)).then((aEntries) => aEntries.length);  // => 0

// Long Animation Frame: Names the Function That Took the Time
async function findSlowScripts(work) {
    const aFrames = await collectEntries("long-animation-frame", work);
    return aFrames.flatMap((oFrame) => oFrame.scripts).filter((oScript) => oScript.duration > 50)
        .map((oScript) => ({ Function: oScript.sourceFunctionName, Invoker: oScript.invoker, Time: Math.round(oScript.duration) }));
}
function updatePrices() {
    keepBusy(120);
}
findSlowScripts(() => new Promise((resolve) => {
    setTimeout(updatePrices, 0);
    setTimeout(resolve, 10);
}));
// => e.g. [{"Function":"updatePrices","Invoker":"TimerHandler:setTimeout","Time":120}]

// Order: The Rest of the Own Work Goes before Other Waiting Tasks, but after Urgent Ones
async function showYieldOrder() {
    if (!globalThis.scheduler?.yield) {
        return "scheduler.yield is not supported";
    }
    const aOrder = [];
    const aTasks = [
        new Promise((resolve) => setTimeout(() => resolve(aOrder.push("timer")), 0)),
        scheduler.postTask(() => aOrder.push("task")),
        scheduler.postTask(() => aOrder.push("urgent task"), { priority: "user-blocking" })
    ];
    aOrder.push("part 1");
    await scheduler.yield();
    aOrder.push("part 2");
    await Promise.all(aTasks);
    return aOrder.filter((sStep) => sStep !== "timer").join(", ");  // the place of a timer is not defined
}
showYieldOrder();  // => part 1, urgent task, part 2, task

// Trap: forEach Does Not Wait, So All Items Start in One Task
async function countParallelStarts() {
    let iStarted = 0;
    [1, 2, 3].forEach(async () => {
        iStarted += 1;
        await yieldToMain();
    });
    return iStarted;
}
countParallelStarts();  // => 3

// Trap: The Data May Change during a Pause
async function sumOrders(aOrders) {
    let iSum = 0;
    await processItems(aOrders, (iPrice) => { iSum += iPrice; }, { Budget: 0 });
    return iSum;
}
function sumWhileAdding(copy) {
    const aOrders = [10, 20];
    const oSum = sumOrders(copy(aOrders));
    aOrders.push(500);  // another handler runs in the pause
    return oSum;
}
sumWhileAdding((aOrders) => aOrders);       // => 530
sumWhileAdding((aOrders) => [...aOrders]);  // => 30 (a copy from the start)

// Cancel: Newer Input Stops the Outdated Work
let oSearch = null;

async function search(sText, aNames) {
    oSearch?.abort();
    const { signal: oSignal } = oSearch = new AbortController();
    const aFound = [];
    await processItems(aNames, (sName) => {
        oSignal.throwIfAborted();
        if (sName.includes(sText)) {
            aFound.push(sName);
        }
    }, { Budget: 0 });
    return aFound.join(", ");
}
async function typeTwice() {
    const aNames = ["Anna", "Hanna", "John"];
    const aResults = await Promise.allSettled([search("n", aNames), search("Jo", aNames)]);
    return aResults.map((oResult) => oResult.value ?? oResult.reason.name).join(" | ");
}
typeTwice();  // => AbortError | John

// Interaction: Show the Answer First, Then Work
const waitForPaint = () => new Promise((resolve) => {
    setTimeout(resolve, 100);  // a hidden page has no animation frames
    requestAnimationFrame(() => setTimeout(resolve, 0));
});
function addButton(sText, onClick) {
    const oButton = document.createElement("button");
    oButton.textContent = sText;
    oButton.addEventListener("click", () => onClick(oButton));
    document.body.append(oButton);
    return oButton;
}
const oBlockingButton = addButton("Save", (oButton) => {
    oButton.textContent = "Saving";  // visible only after the work
    aSteps.forEach(keepBusy);
});
const oQuickButton = addButton("Save", async (oButton) => {
    oButton.textContent = "Saving";
    await waitForPaint();
    await processItems(aSteps, keepBusy);
});

// Interaction: Measure from the Input to the Next Picture
function observeInteractions(report) {
    if (!isObservable("event")) {
        return;
    }
    new PerformanceObserver((oList) => {
        for (const oEntry of oList.getEntries().filter(({ interactionId }) => interactionId > 0)) {
            report({
                Name: oEntry.name,
                Delay: Math.round(oEntry.processingStart - oEntry.startTime),
                Handlers: Math.round(oEntry.processingEnd - oEntry.processingStart),
                Total: oEntry.duration
            });
        }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 });
}
observeInteractions((oInteraction) => console.log(JSON.stringify(oInteraction)));
// After a real click on oBlockingButton, e.g. {"Name":"click","Delay":1,"Handlers":200,"Total":208}
// After a real click on oQuickButton, e.g.    {"Name":"click","Delay":1,"Handlers":0,"Total":16}

// Trap: A Click from a Script Is Not an Interaction
const countClicks = () => performance.eventCounts.get("click");

function clickByScript() {
    const iBefore = countClicks();
    addButton("Test", () => {}).click();
    return countClicks() - iBefore;
}
clickByScript();  // => 0

// Interaction to Next Paint: The Slowest Interaction, w/out One Outlier per 50
function getInteractionToNextPaint(aEntries) {
    const oLongest = new Map();
    for (const { ID, Total } of aEntries) {
        oLongest.set(ID, Math.max(Total, oLongest.get(ID) ?? 0));
    }
    const aTimes = [...oLongest.values()].sort((iFirst, iSecond) => iSecond - iFirst);
    return aTimes[Math.floor(aTimes.length / 50)];
}
const aClicks = Array.from({ length: 60 }, (_, i) => ({ ID: i, Total: 40 }));

getInteractionToNextPaint([{ ID: 1, Total: 24 }, { ID: 1, Total: 180 }, { ID: 2, Total: 90 }]);  // => 180
getInteractionToNextPaint([...aClicks, { ID: 60, Total: 900 }]);                                 // => 40
