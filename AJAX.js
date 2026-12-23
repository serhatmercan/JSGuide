// Create an XMLHttpRequest Object
// eslint-disable-next-line no-unused-vars
function submitAJAX() {
  const xhttp = new XMLHttpRequest();

  xhttp.onreadystatechange = () => {
    // Gets Everytime Fired When the XHR Request State Changes
    // NOTE: arrow functions have no own `this`, so use the `xhttp` reference directly instead of `this`
    if (xhttp.readyState === 4 && xhttp.status === 200) {
      // 4 means Request is Finished & Response is Ready 200 Means OK
      console.log(xhttp.responseText); // This Refers Here to the XHR Object

      if (xhttp.responseXML) {
        decodeXML(xhttp);
      }
    }
  };
  xhttp.open("GET", "https://jsonplaceholder.typicode.com/posts/3", true); // Set the XHR Request Parameters
  xhttp.send(); // Fire the XHR Request
}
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
  const oData = xhr?.responseXML?.getElementsByTagName("p")[0]?.getElementsByTagName("DATA_COLUMN")[0]?.childNodes[0]?.nodeValue;
  // Add any additional processing logic for oData
}

// AJAX: Fetch
async function getPost(iPostID) {
  try {
    const oResponse = await fetch(`https://jsonplaceholder.typicode.com/posts/${iPostID}`);
    const oData = await oResponse?.json();

    console.log(`Post ${oData?.id}: ${oData?.title}`);
  } catch (oError) {
    console.error(oError);
  }
}

getPost(1); // => Post 1: sunt aut facere repellat provident occaecati excepturi optio reprehenderit
getPost(2); // => Post 2: qui est esse

// AJAX: Fetch II with jQuery (third-party library, requires jQuery to be loaded)
let sURL = "/example/service.xsjs";
sURL = "/sap/opu/odata/SAP/ZSM_TST_SRV/ValueSet?$filter=ID eq 'X'";

$.ajax({
  accept: "application/json",
  cache: false,
  contentType: "application/json",
  type: "GET",
  url: sURL,
  dataType: "json",
  success: (oData) => {
    const xData = oData;
  },
  error: (oError) => {
    if (oError?.responseJSON) {
      const sMessage = oError?.responseJSON?.error?.message?.value;
      console.error(sMessage);
    }
  }
});