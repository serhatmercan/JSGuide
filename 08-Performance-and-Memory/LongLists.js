// VERSION-DEPENDENT: content-visibility: auto, Baseline newly available (2025-09-15)

// Page: Styles and 10,000 Orders
const oStyle = document.createElement("style");
oStyle.textContent = `
    .box { height: 300px; overflow: auto; position: relative }
    .box ul { margin: 0; padding: 0; list-style: none; position: relative }
    .row { box-sizing: border-box; height: 30px; padding: 4px }
    .skip { content-visibility: auto; contain-intrinsic-height: auto 3000px }`;
document.head.append(oStyle);

const aOrders = Array.from({ length: 10000 }, (_, i) => ({ ID: i + 1, Text: `Order ${i + 1}` }));

function createRow(oOrder) {
    const oRow = document.createElement("li");
    const oButton = document.createElement("button");
    oRow.className = "row";
    oButton.textContent = "Open";
    oRow.append(`${oOrder.Text} `, oButton);
    return oRow;
}
function createBox() {
    const oBox = document.createElement("div");
    const oRows = document.createElement("ul");
    oBox.className = "box";
    oRows.role = "list";  // some browsers drop the list without its bullets
    oBox.append(oRows);
    document.body.append(oBox);
    return { Box: oBox, Rows: oRows };
}

// All Rows: Every Row Costs Style, Layout and Memory, Also the Invisible Ones
function showAllRows() {
    const { Box: oBox, Rows: oRows } = createBox();
    oRows.append(...aOrders.map(createRow));
    return oBox;
}

// Rows in Portions: The Next 100 When the End Comes Near
function showPortions(iSize = 100) {
    const { Box: oBox, Rows: oRows } = createBox();
    const oEnd = document.createElement("div");  // an empty element behind the list
    let iShown = 0;
    const addPortion = () => {
        oRows.append(...aOrders.slice(iShown, iShown + iSize).map(createRow));
        iShown = Math.min(iShown + iSize, aOrders.length);
        if (iShown === aOrders.length) {
            oObserver.disconnect();
        }
    };
    const oObserver = new IntersectionObserver(([oEntry]) => {
        if (oEntry.isIntersecting) {
            addPortion();
        }
    }, { root: oBox });
    addPortion();
    oBox.append(oEnd);
    oObserver.observe(oEnd);
    return oBox;
}
const waitForPicture = () => new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve));
});
async function countPortions() {
    const oBox = showPortions();
    const aCounts = [oBox.querySelectorAll("li").length];
    await waitForPicture();
    oBox.scrollTop = oBox.scrollHeight;
    while (oBox.querySelectorAll("li").length === aCounts[0]) {
        await waitForPicture();
    }
    aCounts.push(oBox.querySelectorAll("li").length);
    oBox.remove();
    return aCounts;
}
countPortions();  // => [100, 200]

// content-visibility: All Rows Are in the Page, the Browser Skips the Groups out of Sight
function showGroups(iSize = 100) {
    const { Box: oBox, Rows: oRows } = createBox();
    oRows.remove();
    for (let i = 0; i < aOrders.length; i += iSize) {
        const oGroup = document.createElement("ul");
        oGroup.role = "list";
        oGroup.className = "skip";  // one class per group, not per row
        oGroup.append(...aOrders.slice(i, i + iSize).map(createRow));
        oBox.append(oGroup);
    }
    return oBox;
}
async function countGroups() {
    const oBox = showGroups();
    await waitForPicture();
    const isRendered = (oGroup) => oGroup.firstChild.checkVisibility({ contentVisibilityAuto: true });
    const iRendered = [...oBox.children].filter(isRendered).length;
    const oResult = { Groups: oBox.children.length, FewRendered: iRendered < 10, Height: oBox.scrollHeight };
    oBox.remove();
    return oResult;
}
CSS.supports("content-visibility", "auto");  // => true
countGroups();  // => { Groups: 100, FewRendered: true, Height: 300000 }

// Trap: A Wrong Estimate, and the List Grows While the User Scrolls
async function getHeightWithEstimate(iEstimate) {
    const oBox = showGroups();
    [...oBox.children].forEach((oGroup) => { oGroup.style.containIntrinsicHeight = `auto ${iEstimate}px`; });
    await waitForPicture();
    const iHeight = oBox.scrollHeight;
    oBox.remove();
    return iHeight;
}
getHeightWithEstimate(3000);  // => 300000
getHeightWithEstimate(1000).then((iHeight) => iHeight < 300000 / 2);  // => true

// Virtual Rows: Which Rows Are Visible?
function getVisibleRange(iTop, iHeight, iRowHeight, iCount, iExtra = 5) {
    const iFirst = Math.max(0, Math.floor(iTop / iRowHeight) - iExtra);
    const iEnd = Math.min(iCount, Math.ceil((iTop + iHeight) / iRowHeight) + iExtra);
    return { First: iFirst, End: iEnd };
}
getVisibleRange(0, 300, 30, 10000);       // => { First: 0, End: 15 }
getVisibleRange(150000, 300, 30, 10000);  // => { First: 4995, End: 5015 }
getVisibleRange(299700, 300, 30, 10000);  // => { First: 9985, End: 10000 }

// Virtual List: Only the Visible Rows Exist, the List Keeps Its Full Height
function showVirtualRows({ Accessible: bAccessible = true } = {}) {
    const iRowHeight = 30;
    const { Box: oBox, Rows: oRows } = createBox();
    const oShown = new Map();
    oRows.style.height = `${aOrders.length * iRowHeight}px`;

    const addRow = (i) => {
        const oRow = createRow(aOrders[i]);
        oRow.style.cssText = `position: absolute; top: ${i * iRowHeight}px; width: 100%`;
        if (bAccessible) {
            oRow.ariaPosInSet = i + 1;
            oRow.ariaSetSize = aOrders.length;
        }
        const iNext = [...oShown.keys()].filter((iKey) => iKey > i).sort((iA, iB) => iA - iB)[0];
        oRows.insertBefore(oRow, oShown.get(iNext) ?? null);  // the order in the page is the order for Tab
        oShown.set(i, oRow);
    };
    const render = () => {
        const oRange = getVisibleRange(oBox.scrollTop, oBox.clientHeight, iRowHeight, aOrders.length);
        for (const [i, oRow] of oShown) {
            const bKeep = bAccessible && oRow.contains(document.activeElement);
            if ((i < oRange.First || i >= oRange.End) && !bKeep) {
                oRow.remove();
                oShown.delete(i);
            }
        }
        for (let i = oRange.First; i < oRange.End; i += 1) {
            if (!oShown.has(i)) {
                addRow(i);
            }
        }
    };
    const scrollToRow = (i) => {
        oBox.scrollTop = i * iRowHeight;
        render();
        return oShown.get(i);
    };
    oBox.addEventListener("scroll", render);
    render();
    return { Box: oBox, scrollToRow };
}

// Compare: Number of Elements and Time until the Layout Is Ready
function countElements(show) {
    const oBox = show();
    const iElements = oBox.querySelectorAll("*").length;
    oBox.remove();
    return iElements;
}
countElements(showAllRows);                      // => 20001
countElements(() => showVirtualRows().Box);      // => 31

function getMedianTime(show) {
    const aTimes = Array.from({ length: 5 }, () => {
        const fStart = performance.now();
        const oBox = show();
        oBox.offsetHeight;  // include the layout
        const fTime = performance.now() - fStart;
        oBox.remove();
        return fTime;
    });
    return aTimes.sort((fFirst, fSecond) => fFirst - fSecond)[2];
}
getMedianTime(showAllRows) > 5 * getMedianTime(showPortions);                     // => true
getMedianTime(showAllRows) > 5 * getMedianTime(() => showVirtualRows().Box);      // => true

// What Breaks 1: Find in Page Sees Only the Rows That Exist
const hasText = (oBox, sText) => oBox.textContent.includes(sText);
function checkSearch() {
    const oGroups = showGroups();
    const oVirtual = showVirtualRows().Box;
    const aFound = [hasText(oGroups, "Order 9000 "), hasText(oVirtual, "Order 9000 ")];
    oGroups.remove();
    oVirtual.remove();
    return aFound;
}
checkSearch();  // => [true, false]

// Softer: An Own Search over the Data, Then Scroll to the Row and Focus It
function searchOrder(oList, sText) {
    const iIndex = aOrders.findIndex((oOrder) => oOrder.Text === sText);
    if (iIndex < 0) {
        return "no result";
    }
    const oRow = oList.scrollToRow(iIndex);
    oRow.querySelector("button").focus();
    return oRow.firstChild.data.trim();
}
function showSearch() {
    const oList = showVirtualRows();
    const aResult = [searchOrder(oList, "Order 9000"), document.activeElement.parentElement.ariaPosInSet];
    oList.Box.remove();
    return aResult;
}
showSearch();  // => ["Order 9000", "9000"]

// What Breaks 2: The Focus Is Lost When Its Row Is Removed
function scrollAwayFromFocus(bAccessible) {
    const oList = showVirtualRows({ Accessible: bAccessible });
    oList.scrollToRow(0).querySelector("button").focus();
    oList.scrollToRow(5000);
    const sFocus = document.activeElement.tagName;
    oList.Box.remove();
    return sFocus;
}
scrollAwayFromFocus(false);  // => BODY (Tab starts again at the top of the page)
scrollAwayFromFocus(true);   // => BUTTON (the row with the focus stays)

// What Breaks 3: A Screen Reader Counts Only the Rows That Exist
function describeRow(bAccessible) {
    const oList = showVirtualRows({ Accessible: bAccessible });
    const oRow = oList.scrollToRow(500);
    const iPosition = [...oRow.parentElement.children].indexOf(oRow) + 1;
    const sText = `${oRow.ariaPosInSet ?? iPosition} of ${oRow.ariaSetSize ?? oRow.parentElement.children.length}`;
    oList.Box.remove();
    return sText;
}
describeRow(false);  // => 6 of 20
describeRow(true);   // => 501 of 10000

// Rows of Unknown Height: Estimate First, Replace by the Measured Height
function createHeights(iCount, iEstimate) {
    const aHeights = new Array(iCount).fill(iEstimate);
    return {
        setHeight: (i, iHeight) => { aHeights[i] = iHeight; },
        getTop: (i) => aHeights.slice(0, i).reduce((iSum, iHeight) => iSum + iHeight, 0),
        findRow: (iTop) => {
            let iSum = 0;
            return aHeights.findIndex((iHeight) => (iSum += iHeight) > iTop);
        }
    };
}
const oHeights = createHeights(1000, 30);
oHeights.getTop(100);   // => 3000
oHeights.findRow(3000); // => 100

// Trap: A Measured Row above the Window Moves Everything below It
oHeights.setHeight(10, 80);
oHeights.getTop(100);   // => 3050 (add the 50 to scrollTop, or the text jumps)
oHeights.findRow(3000); // => 98
