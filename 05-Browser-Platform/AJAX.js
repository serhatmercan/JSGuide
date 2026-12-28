// Legacy: XMLHttpRequest, Kept for Old Code. New Code Uses fetch().
// Create an XMLHttpRequest Object
function submitAJAX() {
  const xhttp = new XMLHttpRequest();

  xhttp.onreadystatechange = () => {
    // Gets Everytime Fired When the XHR Request State Changes
    // NOTE: arrow functions have no own `this`, so use the `xhttp` reference directly instead of `this`
    if (xhttp.readyState === 4 && xhttp.status === 200) {
      // 4 means Request is Finished & Response is Ready 200 Means OK
      console.log(xhttp.responseText); // This Refers Here to the XHR Object

      // NOTE: responseXML is null for this JSON answer. It has a value only when the server sends XML.
      if (xhttp.responseXML) {
        console.log(decodeXML(xhttp));
      }
    }
  };
  // NOTE: Without an answer, status is 0 and only onerror tells it. An error status such as 404 does not call onerror.
  xhttp.onerror = () => console.error("No answer from the server.");
  xhttp.open("GET", "https://jsonplaceholder.typicode.com/posts/3", true); // Set the XHR Request Parameters
  xhttp.send(); // Fire the XHR Request
}

submitAJAX();
// => Response Text
/*
{
  "userId": 1,
  "id": 3,
  "title": "ea molestias quasi exercitationem repellat qui ipsa sit aut",
  "body": "et iusto sed quo iure\nvoluptatem occaecati omnis eligendi aut ad\nvoluptatem doloribus vel accusantium quis pariatur\nmolestiae porro eius odio et labore et velit aut"
}
*/

function decodeXML(xhr) {
  return xhr.responseXML.getElementsByTagName("p")[0]?.getElementsByTagName("DATA_COLUMN")[0]?.childNodes[0]?.nodeValue;
}

const oXML = new DOMParser().parseFromString("<p><DATA_COLUMN>John</DATA_COLUMN></p>", "application/xml");

decodeXML({ responseXML: oXML }); // => John

// AJAX: Fetch
// More: ./Http.js for POST and DELETE, ./Cancellation.js in 04-Async-and-Concurrency for a time limit
async function getPost(iPostID) {
  try {
    const oResponse = await fetch(`https://jsonplaceholder.typicode.com/posts/${iPostID}`);

    // NOTE: fetch() does not reject for an error status such as 404
    if (!oResponse.ok) throw new Error(`Post ${iPostID}: status ${oResponse.status}`);

    const oData = await oResponse.json();

    console.log(`Post ${oData.id}: ${oData.title}`);
  } catch (oError) {
    console.error(oError.message);
  }
}

getPost(1); // => Post 1: sunt aut facere repellat provident occaecati excepturi optio reprehenderit
getPost(2); // => Post 2: qui est esse
getPost(0); // => Post 0: status 404

// AJAX: jQuery w/ $.ajax (third-party library)
// More: ./jQuery.js in 12-Third-Party
