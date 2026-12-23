// STOPS IN NODE.JS: Error: An error occurred!
// TRY CATCH
try {
	console.log("Welcome John!");
} catch (oError) {
	console.error(oError.message);
} finally {
	console.error("TO DO:");
}

// Error Message
throw new Error("An error occurred!");