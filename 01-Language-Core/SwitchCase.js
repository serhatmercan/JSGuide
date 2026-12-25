const iValue = 1;

switch (iValue) {
	case 0:
		console.log("Value is " + iValue);
		break;
	case 1:
		console.log("Value is " + iValue); // => Value is 1
		break;
	default:
		console.log("Value is " + iValue);
		break;
}

// Strict Comparison: "1" Does Not Match 1, and NaN Matches Nothing
const getName = (xValue) => {
	switch (xValue) {
		case 1:
			return "One";
		case NaN:
			return "Not a Number";
		default:
			return "Unknown";
	}
};

getName(1);   // => "One"
getName("1"); // => "Unknown"
getName(NaN); // => "Unknown"

// Fall Through: Several Cases, One Result
const getDayType = (iDay) => {
	switch (iDay) {
		case 0:
		case 6:
			return "Weekend";
		default:
			return "Workday";
	}
};

getDayType(0); // => "Weekend"
getDayType(3); // => "Workday"

// Trap: w/out break the Next Case Runs Too
const getSteps = (iStatus) => {
	const aSteps = [];

	switch (iStatus) {
		case 1:
			aSteps.push("Pack");
		case 2:
			aSteps.push("Send");
			break;
		case 3:
			aSteps.push("Bill");
	}

	return aSteps;
};

getSteps(1); // => ["Pack", "Send"]
getSteps(2); // => ["Send"]

// Trap: default w/out break, Not at the End
// NOTE: All cases are compared first, then default runs. From there it falls through like any other case.
const getLabels = (iStatus) => {
	const aLabels = [];

	switch (iStatus) {
		default:
			aLabels.push("Unknown");
		case 1:
			aLabels.push("New");
	}

	return aLabels;
};

getLabels(1); // => ["New"]
getLabels(9); // => ["Unknown", "New"]

// Trap: All Cases Share One Scope
// NOTE: new Function() only reads the code here. Written directly, the error would stop the whole file.
const getErrorName = (sCode) => {
	try {
		new Function(sCode);
		return "no error";
	} catch (oError) {
		return oError.name;
	}
};

getErrorName("switch (1) { case 1: let a = 1; break; case 2: let a = 2; }");         // => SyntaxError
getErrorName("switch (1) { case 1: { let a = 1; break; } case 2: { let a = 2; } }"); // => no error

// switch (true): The First Condition That Is true
// NOTE: The comparison is strict here too, so each case needs a real boolean.
const getSize = (iCount) => {
	switch (true) {
		case iCount > 100:
			return "Large";
		case iCount > 10:
			return "Medium";
		default:
			return "Small";
	}
};

getSize(500); // => "Large"
getSize(50);  // => "Medium"
getSize(5);   // => "Small"
