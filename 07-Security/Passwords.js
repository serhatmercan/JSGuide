// VERSION-DEPENDENT: crypto.argon2, Node.js 24.7+; top-level await, ES2022, Baseline newly available (2026-09-14)

import { argon2, createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const argon2Async = promisify(argon2);

// Wrong: A Fast Hash without a Salt
// NOTE: The same password gives the same value, so one look at the table shows who shares a password.
const hashFast = (sPassword) => createHash("sha256").update(sPassword).digest("hex");

hashFast("example phrase one") === hashFast("example phrase one");  // => true

// Speed: Your Server Needs One Hash per Login, an Attacker with the Table Needs Billions
const measure = (runOnce) => {
    const aTimes = [1, 2, 3].map(() => {
        const fStart = performance.now();
        runOnce();
        return performance.now() - fStart;
    });
    return Math.min(...aTimes);
};
const oSalt = randomBytes(16);
const oStrong = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 2 ** 20 };
const fFast = measure(() => hashFast("example phrase one"));
const fSlow = measure(() => scryptSync("example phrase one", oSalt, 32, oStrong));

fSlow;                  // => e.g. 274 (milliseconds)
fSlow / fFast > 1_000;  // => true

// Default of Node.js: Too Weak Today, and Its Memory Limit Stops Stronger Values
// NOTE: scrypt needs about 128 * N * r bytes. maxmem is 32 MiB if you do not set it.
scryptAsync("example phrase one", oSalt, 32, { N: 2 ** 17 }).catch((oError) => oError.code);
// => ERR_CRYPTO_INVALID_SCRYPT_PARAMS

// Unicode: The Same Word Can Have Different Bytes
const sComposed = "caf\u00e9";     // é as one character
const sDecomposed = "cafe\u0301";  // e and an accent

sComposed === sDecomposed;                                    // => false
sComposed.normalize("NFC") === sDecomposed.normalize("NFC");  // => true

// Length: Count Characters, and Set a High Upper Limit
// NOTE: No rules for digits or symbols. A blocklist of known passwords helps more.
function isLengthAllowed(sPassword) {
    const iLength = [...sPassword.normalize("NFC")].length;
    return iLength >= 15 && iLength <= 256;
}
isLengthAllowed("short one");                // => false
isLengthAllowed("four example words here");  // => true

// Hash: Store the Parameters and the Salt Together with the Result
const oCurrentCost = { LogN: 17, R: 8, P: 1 };

function deriveKey(sPassword, oPasswordSalt, { LogN, R, P }) {
    const iMemory = 128 * 2 ** LogN * R;
    return scryptAsync(sPassword.normalize("NFC"), oPasswordSalt, 32, { N: 2 ** LogN, r: R, p: P, maxmem: 2 * iMemory });
}
const toText = (oBuffer) => oBuffer.toString("base64").replaceAll("=", "");

async function hashPassword(sPassword, oCost = oCurrentCost) {
    const oPasswordSalt = randomBytes(16);
    const oKey = await deriveKey(sPassword, oPasswordSalt, oCost);
    return `$scrypt$ln=${oCost.LogN},r=${oCost.R},p=${oCost.P}$${toText(oPasswordSalt)}$${toText(oKey)}`;
}
hashPassword("example phrase one");  // => e.g. $scrypt$ln=17,r=8,p=1$8xq0...$Zk3v...
hashPassword("example phrase one").then((sStored) => sStored.split("$").slice(1, 3));  // => ["scrypt", "ln=17,r=8,p=1"]

// Read: Accept Only the Exact Format
function parseHash(sStored) {
    const oMatch = /^\$scrypt\$ln=(\d\d),r=(\d\d?),p=(\d\d?)\$([A-Za-z\d+/]{22})\$([A-Za-z\d+/]{43})$/.exec(sStored);
    return oMatch && {
        Cost: { LogN: Number(oMatch[1]), R: Number(oMatch[2]), P: Number(oMatch[3]) },
        Salt: Buffer.from(oMatch[4], "base64"),
        Key: Buffer.from(oMatch[5], "base64")
    };
}
parseHash("not a hash");  // => null

// Compare: The Time Must Not Depend on the First Different Byte
// NOTE: timingSafeEqual throws if the lengths differ. Here both keys always have 32 bytes.
async function verifyPassword(sPassword, sStored) {
    const oStored = parseHash(sStored);
    if (!oStored) {
        return false;
    }
    return timingSafeEqual(await deriveKey(sPassword, oStored.Salt, oStored.Cost), oStored.Key);
}
hashPassword(sComposed).then((sStored) => verifyPassword(sDecomposed, sStored));             // => true
hashPassword("example phrase one").then((sStored) => verifyPassword("example two", sStored));  // => false

try {
    timingSafeEqual(Buffer.from("abc"), Buffer.from("abcd"));
} catch (oError) {
    console.log(oError.code);  // => ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH
}

// Login: Same Work for an Unknown User, and a New Hash When the Parameters Have Changed
// NOTE: Only the login has the password as text, so it is the only moment to renew the hash.
// NOTE: The dummy hash uses the current cost, an outdated hash the old one. Until all hashes are renewed, the
// time can still show which names exist.
const mUsers = new Map([["ann", await hashPassword("example phrase one", { LogN: 14, R: 8, P: 1 })]]);
const sDummyHash = await hashPassword(randomBytes(16).toString("hex"));

const isOutdated = (sStored) => {
    const { LogN, R, P } = parseHash(sStored).Cost;
    return LogN !== oCurrentCost.LogN || R !== oCurrentCost.R || P !== oCurrentCost.P;
};
async function login(sName, sPassword) {
    const sStored = mUsers.get(sName);
    const bValid = await verifyPassword(sPassword, sStored ?? sDummyHash);
    if (!sStored || !bValid) {
        return "name or password is wrong";
    }
    if (isOutdated(sStored)) {
        mUsers.set(sName, await hashPassword(sPassword));
        return "welcome, hash renewed";
    }
    return "welcome";
}
await login("ann", "example phrase one");  // => welcome, hash renewed
await login("ann", "example phrase one");  // => welcome
await login("ann", "example phrase two");  // => name or password is wrong
await login("bob", "example phrase one");  // => name or password is wrong

// Argon2id: The First Choice Where It Is Available
// NOTE: "nonce" is the salt, "memory" is in KiB. The secret (pepper) does not belong into the database.
const oPepper = randomBytes(32);

const deriveArgon2 = (sPassword, oPasswordSalt, oSecret) => argon2Async("argon2id", {
    message: sPassword.normalize("NFC"),
    nonce: oPasswordSalt,
    memory: 19_456,
    passes: 2,
    parallelism: 1,
    tagLength: 32,
    secret: oSecret
});
const oArgonKey = await deriveArgon2("example phrase one", oSalt, oPepper);

oArgonKey.length;                                                                      // => 32
oArgonKey.equals(await deriveArgon2("example phrase one", oSalt, oPepper));            // => true
oArgonKey.equals(await deriveArgon2("example phrase one", oSalt, randomBytes(32)));    // => false (other pepper)

// Random Token: For a Password Reset a Fast Hash Is Enough
// NOTE: Nobody can guess 32 random bytes, so there is nothing to slow down. Store only the hash.
const sResetToken = randomBytes(32).toString("base64url");
const oStoredToken = createHash("sha256").update(sResetToken).digest();
const isResetTokenValid = (sToken) => timingSafeEqual(createHash("sha256").update(sToken).digest(), oStoredToken);

sResetToken.length;              // => 43
isResetTokenValid(sResetToken);  // => true
isResetTokenValid("guess");      // => false
