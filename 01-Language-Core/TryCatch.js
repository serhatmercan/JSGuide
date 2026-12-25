// STOPS IN NODE.JS: Error: An error occurred!
// TRY CATCH
try {
	console.log("Welcome John!"); // => Welcome John!
	JSON.parse("{ Name: John }"); // Not valid JSON, the rest of the block is skipped
	console.log("Not reached");
} catch (oError) {
	console.error(oError.name); // => SyntaxError
} finally {
	console.error("TO DO:"); // => TO DO:
}

// Finally: Runs after return, before the Caller Goes On
const aSteps = [];

const readValue = () => {
	try {
		aSteps.push("try");
		return "value";
	} finally {
		aSteps.push("finally");
	}
};

aSteps.push(readValue()); // => aSteps = ["try", "finally", "value"]

// Catch w/out a Variable
const isJSON = (sText) => {
	try {
		JSON.parse(sText);
		return true;
	} catch {
		return false;
	}
};

isJSON("[1, 2]"); // => true
isJSON("[1, 2");  // => false

// Error Message
throw new Error("An error occurred!");
