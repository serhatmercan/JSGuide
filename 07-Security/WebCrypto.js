// VERSION-DEPENDENT: Ed25519, Baseline newly available (2025-05-29); top-level await, ES2022, Baseline newly available (2026-09-14); InvalidAccessError of exportKey, Node.js 24.18+

// Runs in: Node.js and Browser (crypto.subtle is missing on a page without HTTPS, except on the local computer)
// <script src="./WebCrypto.js" type="module"></script>

// Helper: Text and Bytes
const toBytes = (sText) => new TextEncoder().encode(sText);
const toText = (oBytes) => new TextDecoder().decode(oBytes);
const toHex = (oBuffer) => Array.from(new Uint8Array(oBuffer), (iByte) => iByte.toString(16).padStart(2, "0")).join("");

// Digest: A Fingerprint of Data, without a Key
// NOTE: Everybody can calculate it. It finds a damaged file, but it does not prove who made it.
toHex(await crypto.subtle.digest("SHA-256", toBytes("abc")));
// => ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad

// HMAC: A Fingerprint That Needs a Key
const oSignKey = await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const oSignature = await crypto.subtle.sign("HMAC", oSignKey, toBytes("Total=10"));

// NOTE: Do not compare two signatures yourself. verify() does it.
await crypto.subtle.verify("HMAC", oSignKey, oSignature, toBytes("Total=10"));  // => true
await crypto.subtle.verify("HMAC", oSignKey, oSignature, toBytes("Total=99"));  // => false

// AES-GCM: Encrypt with a New IV for Each Message
// NOTE: The IV is not secret. It is stored in front of the encrypted data.
const oSecretKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

async function encryptText(sText, sContext) {
    const oIV = crypto.getRandomValues(new Uint8Array(12));
    const oAlgorithm = { name: "AES-GCM", iv: oIV, additionalData: toBytes(sContext) };
    const oData = await crypto.subtle.encrypt(oAlgorithm, oSecretKey, toBytes(sText));
    return new Uint8Array([...oIV, ...new Uint8Array(oData)]);
}
async function decryptText(oMessage, sContext) {
    const oAlgorithm = { name: "AES-GCM", iv: oMessage.slice(0, 12), additionalData: toBytes(sContext) };
    return toText(await crypto.subtle.decrypt(oAlgorithm, oSecretKey, oMessage.slice(12)));
}
const oFirst = await encryptText("Hello Ann", "user 1");
const oSecond = await encryptText("Hello Ann", "user 1");

oFirst.length;                         // => 37 (12 for the IV, 9 for the text, 16 for the check value)
toHex(oFirst) === toHex(oSecond);      // => false (same text, other IV)
await decryptText(oFirst, "user 1");   // => Hello Ann

// AES-GCM: A Changed Message or the Wrong Context Is Refused
const oChanged = oFirst.map((iByte, iIndex) => (iIndex === 12 ? iByte ^ 1 : iByte));

await decryptText(oChanged, "user 1").catch((oError) => oError.name);  // => OperationError
await decryptText(oFirst, "user 2").catch((oError) => oError.name);    // => OperationError

// Wrong: The Same IV Twice
// NOTE: AES-GCM mixes the text with a stream of bytes. The same key and IV give the same stream.
const oFixedIV = new Uint8Array(12);
const encryptWrong = async (sText) => new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: oFixedIV }, oSecretKey, toBytes(sText))
);
const oWrongA = await encryptWrong("Total: 10 EUR");
const oWrongB = await encryptWrong("Total: 99 EUR");

toHex(oWrongA.slice(0, 7)) === toHex(oWrongB.slice(0, 7));  // => true (the same beginning is visible)
oWrongA[7] === oWrongB[7];                                  // => false

// HKDF: Several Keys from One Random Secret
const oMasterSecret = crypto.getRandomValues(new Uint8Array(32));
const oMasterKey = await crypto.subtle.importKey("raw", oMasterSecret, "HKDF", false, ["deriveBits"]);

const deriveFor = async (sPurpose) => toHex(await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: toBytes(sPurpose) }, oMasterKey, 256
));
await deriveFor("cookies") === await deriveFor("cookies");  // => true
await deriveFor("cookies") === await deriveFor("files");    // => false

// PBKDF2: A Key from a Password
// NOTE: A password can be guessed, so this must be slow. Store the salt and the number of rounds with the data.
async function deriveFromPassword(sPassword, oSalt, iRounds = 600_000) {
    const oPassword = toBytes(sPassword.normalize("NFC"));
    const oBaseKey = await crypto.subtle.importKey("raw", oPassword, "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", hash: "SHA-256", salt: oSalt, iterations: iRounds },
        oBaseKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
    );
}
const oSalt = crypto.getRandomValues(new Uint8Array(16));
const oPasswordKey = await deriveFromPassword("example phrase one", oSalt);

oPasswordKey.algorithm.name;  // => AES-GCM

// Non-Extractable Key: A Script Can Use It, but Not Read It
oPasswordKey.extractable;                                                                // => false
await crypto.subtle.exportKey("raw", oPasswordKey).catch((oError) => oError.name);       // => InvalidAccessError

// Usages: A Key Does Only What It Was Made For
const oEncryptOnly = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]);

await crypto.subtle.decrypt({ name: "AES-GCM", iv: oFixedIV }, oEncryptOnly, oWrongA).catch((oError) => oError.name);
// => InvalidAccessError

// Ed25519: Sign with a Private Key, Check with the Public One
// NOTE: Older browsers throw NotSupportedError for generateKey.
async function signAndVerify(sText) {
    try {
        const { privateKey, publicKey } = await crypto.subtle.generateKey("Ed25519", false, ["sign", "verify"]);
        const oProof = await crypto.subtle.sign("Ed25519", privateKey, toBytes(sText));
        return await crypto.subtle.verify("Ed25519", publicKey, oProof, toBytes(sText));
    } catch (oError) {
        return oError.name;
    }
}
await signAndVerify("Release 1.0");  // => true
