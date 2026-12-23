// Helper: Fail After a Delay
const wait = iDelay => new Promise(resolve => setTimeout(resolve, iDelay));

async function loadUser() {
    await wait(1);
    throw new Error("user not found");
}

// Try Catch: Return w/out Await Skips the Catch Block
async function getUser() {
    try {
        return loadUser();
    } catch {
        return "guest";
    }
}
getUser().catch(oError => `caller got: ${oError.message}`);  // => caller got: user not found

// Try Catch: Return w/ Await Uses the Catch Block
async function getUserOrGuest() {
    try {
        return await loadUser();
    } catch {
        return "guest";
    }
}
getUserOrGuest();  // => guest

// Stack: Only an Awaiting Function Appears in It
const passThrough = async () => loadUser();
const awaitInside = async () => await loadUser();
passThrough().catch(oError => oError.stack.includes("passThrough"));  // => false
awaitInside().catch(oError => oError.stack.includes("awaitInside"));  // => true

// Then: The Second Argument Does Not Catch Errors of the First
const failInHandler = () => { throw new Error("handler failed"); };

Promise.resolve("data")
    .then(failInHandler, () => "handled by then")
    .catch(oError => `handled by catch: ${oError.message}`);  // => handled by catch: handler failed

// Catch: The Chain Goes On w/ the Returned Value
loadUser().catch(() => "guest").then(sName => `Hello ${sName}`);  // => Hello guest

// Catch: Log Only and the Caller Sees a Success
loadUser().catch(oError => { console.log(oError.message); }).then(xUser => console.log(xUser));  // => user not found, undefined

// Finally: Runs in Both Cases and Keeps the Result
async function loadWithSpinner() {
    try {
        return await loadUser();
    } finally {
        console.log("spinner off");
    }
}
loadWithSpinner().catch(oError => console.log(oError.message));  // => spinner off, user not found

// Finally: A Return in It Hides the Error
async function hideError() {
    try {
        await loadUser();
    } finally {
        return "looks fine";  // NOTE: overrides the error; never return in finally
    }
}
hideError();  // => looks fine

// Cause: Add Context and Keep the Original Error
async function openProfile() {
    try {
        return await loadUser();
    } catch (oError) {
        throw new Error("profile not available", { cause: oError });
    }
}

function getMessages(oError) {
    const aMessages = [];
    for (let xItem = oError; xItem instanceof Error; xItem = xItem.cause) {
        aMessages.push(xItem.message);
    }
    return aMessages;
}
openProfile().catch(getMessages);  // => ["profile not available", "user not found"]

// Catch: Handle Only the Expected Error
class NotFoundError extends Error {
    name = "NotFoundError";
}

async function findProduct(iID) {
    if (!Number.isInteger(iID)) throw new TypeError("ID must be an integer");
    throw new NotFoundError(`product ${iID}`);
}

async function getProductName(iID) {
    try {
        return await findProduct(iID);
    } catch (oError) {
        if (oError instanceof NotFoundError) return "no product";
        throw oError;
    }
}
getProductName(7);                                 // => no product
getProductName("7").catch(oError => oError.name);  // => TypeError

// Loop: forEach Does Not Wait
async function saveWithForEach(aNames) {
    aNames.forEach(async sName => {
        await wait(1);
        console.log(`saved ${sName}`);
    });
    console.log("done");
}
saveWithForEach(["A", "B"]);  // => done, saved A, saved B

// Loop: for...of Waits, So a Try Block Around It Sees the Errors
async function saveWithLoop(aNames) {
    for (const sName of aNames) {
        await wait(1);
        console.log(`saved ${sName}`);
    }
    console.log("done");
}
saveWithLoop(["A", "B"]);  // => saved A, saved B, done

// Timer Callback: Wrap the Timer, Not the Work
// NOTE: An error thrown inside a setTimeout callback reaches no try block and stops Node.js.
wait(1).then(failInHandler).catch(oError => oError.message);  // => handler failed

// Unhandled: The Last Net Reports, It Does Not Repair
// NOTE: Without this listener Node.js stops w/ exit code 1.
function watchRejections() {
    const { promise: oReport, resolve: report } = Promise.withResolvers();
    process.once("unhandledRejection", oError => report(`unhandled: ${oError.message}`));
    Promise.reject(new Error("nobody listens"));
    return oReport;
}
watchRejections();  // => unhandled: nobody listens
