const oButton = document.querySelector("button");
const oOutput = document.querySelector("p");

const getPosition = aOptions => {
    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, aOptions);
    });
};

const setTimer = Duration => {
    return new Promise(resolve => {
        setTimeout(() => {
            resolve("Done!");
        }, Duration);
    });
};

async function trackUserHandler() {
    console.log("Getting Position...");

    try {
        const oPosData = await getPosition();
        const oTimerData = await setTimer(2000);
    } catch (oError) {
        console.log(oError);
    }

    setTimer(1000).then(() => { console.log("Timer Done!") });
}

oButton.addEventListener('click', trackUserHandler);

// Return Data
// NOTE: race() and all() reject when the user refuses the position, so they need catch(). allSettled() never rejects.
Promise.race([getPosition(), setTimer(1000)])
    .then(oData => { console.log(oData) })
    .catch(oError => { console.log(oError.message) });

// Return Array
Promise.all([getPosition(), setTimer(1000)])
    .then(oData => { console.log(oData) })
    .catch(oError => { console.log(oError.message) });

// Return Array Object
Promise.allSettled([getPosition(), setTimer(1000)]).then(oData => { console.log(oData) });
