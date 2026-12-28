// Required HTML
/*
<section id="new-post">
  <form>
    <input id="title">
    <textarea id="content"></textarea>
    <button>Add</button>
  </form>
</section>
<section id="available-posts">
  <button>Fetch Posts</button>
  <ul class="posts"></ul>
</section>
<template id="single-post">
  <li><h2></h2><p></p><button>Delete</button></li>
</template>
*/

// HTML Elements
const oListElement = document.querySelector(".posts");
const oPostTemplate = document.getElementById("single-post");
const oForm = document.querySelector("#new-post form");
const oFetchButton = document.querySelector("#available-posts button");

// NOTE: A public demo API: it answers POST and DELETE like a real one, but stores nothing.
const POSTS_URL = "https://jsonplaceholder.typicode.com/posts";

// Error: The Server Has Answered, but w/ an Error Status
class HttpError extends Error {
    name = "HttpError";

    constructor(iStatus, sBody) {
        super(`The server answered with status ${iStatus}.`);
        this.Status = iStatus;
        this.Body = sBody;
    }
}

// Send a Request
// More: ./FetchAdvanced.js for a time limit, progress and the options of fetch()
// NOTE: fetch() rejects only if there is no answer. A status like 404 or 500 is an answer, so check ok.
const sendHttpRequest = async (sMethod, sURL, oData) => {
    const oOptions = { method: sMethod };

    // NOTE: Content-Type describes the body, so a request w/out a body has none. For another origin,
    // "application/json" makes the browser ask first with an OPTIONS request: ./CORS.md in 07-Security.
    if (oData !== undefined) {
        oOptions.headers = { "Content-Type": "application/json" };
        oOptions.body = JSON.stringify(oData);
    }

    let oResponse;
    let sBody;

    try {
        oResponse = await fetch(sURL, oOptions);
        sBody = await oResponse.text();
    } catch (oError) {
        throw new Error("No answer from the server.", { cause: oError });
    }

    // NOTE: Read as text first. An error page is often HTML, and response.json() would replace the status by a
    // SyntaxError.
    if (!oResponse.ok) throw new HttpError(oResponse.status, sBody);

    // NOTE: An answer w/out a body, such as 204 No Content, is a success.
    if (sBody === "") return null;

    try {
        return JSON.parse(sBody);
    } catch (oError) {
        throw new Error("The answer of the server is not JSON.", { cause: oError });
    }
};

// Results
sendHttpRequest("GET", `${POSTS_URL}/1`).then((oPost) => console.log(oPost.userId, oPost.id));  // => 1 1
sendHttpRequest("DELETE", `${POSTS_URL}/1`).then((oAnswer) => console.log(oAnswer));            // => {}

// Results: The Server Said No
sendHttpRequest("GET", `${POSTS_URL}/0`)
    .catch((oError) => console.log(oError.name, oError.Status));  // => HttpError 404

// Results: No Answer
// NOTE: The text of the cause differs between browsers, and it does not tell the reason, for example CORS or no
// network.
sendHttpRequest("GET", "https://api.example/posts")
    .catch((oError) => console.log(oError.message, oError.cause.name));  // => No answer from the server. TypeError

// Show an Error
const showError = (oError) => {
    console.error(oError);
    alert(oError.message);
};

// Get Data
const fetchPosts = async () => {
    try {
        const aPosts = await sendHttpRequest("GET", POSTS_URL);

        const aItems = aPosts.map(oPost => {
            const oPostEl = document.importNode(oPostTemplate.content, true);

            // NOTE: textContent shows data as plain text, innerHTML would run markup in it: ./XSS.md in 07-Security.
            oPostEl.querySelector("h2").textContent = oPost.title.toUpperCase();
            oPostEl.querySelector("p").textContent = oPost.body;
            oPostEl.querySelector("li").id = oPost.id;

            return oPostEl;
        });

        oListElement.replaceChildren(...aItems); // NOTE: append() would show every post twice after a second click
    } catch (oError) {
        showError(oError);
    }
};

// Send Data
const createPost = async (sTitle, sContent) => {
    try {
        const oPost = await sendHttpRequest("POST", POSTS_URL, { title: sTitle, body: sContent, userId: 1 });

        console.log(`Created: ${oPost.id}`);
    } catch (oError) {
        showError(oError);
    }
};

// Delete Data
// NOTE: Remove the row only after the server has confirmed it. After an error the post is still there.
const deletePost = async (oItem) => {
    try {
        await sendHttpRequest("DELETE", `${POSTS_URL}/${oItem.id}`);

        oItem.remove();
    } catch (oError) {
        showError(oError);
    }
};

// Event Listeners
oFetchButton.addEventListener("click", fetchPosts);

oForm.addEventListener("submit", oEvent => {
    oEvent.preventDefault();

    const sTitle = oForm.querySelector("#title").value;
    const sContent = oForm.querySelector("#content").value;

    if (!sTitle || !sContent) return;

    createPost(sTitle, sContent);
});

oListElement.addEventListener("click", oEvent => {
    if (oEvent.target.tagName === "BUTTON") deletePost(oEvent.target.closest("li"));
});
