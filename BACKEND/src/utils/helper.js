import crypto from "crypto";
import { promisify } from "util";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_PREFIX = "scrypt";
const SCRYPT_KEY_LEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };

export const generatenanoid = (length) => {
  return nanoid(length);
};

export const generateOtpCode = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

export const hashOtp = (email, purpose, otp) => {
  const normalizedEmail = String(email).toLowerCase().trim();
  const secret = process.env.JWT_ACCESS_SECRET || "otp-fallback-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${normalizedEmail}:${purpose}:${String(otp).trim()}`)
    .digest("hex");
};

export const compareOtpHash = (expectedHash, candidateHash) => {
  const a = Buffer.from(expectedHash, "hex");
  const b = Buffer.from(candidateHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

export const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(
    password,
    salt,
    SCRYPT_KEY_LEN,
    SCRYPT_OPTIONS,
  );
  return `${SCRYPT_PREFIX}:${salt}:${Buffer.from(derivedKey).toString("hex")}`;
};

export const verifyPassword = async (password, storedHash) => {
  if (typeof storedHash !== "string" || !storedHash) {
    return { valid: false, needsUpgrade: false };
  }

  if (storedHash.startsWith(`${SCRYPT_PREFIX}:`)) {
    const parts = storedHash.split(":");
    if (parts.length !== 3) {
      return { valid: false, needsUpgrade: false };
    }
    const [, salt, keyHex] = parts;
    const expectedKey = Buffer.from(keyHex, "hex");
    const derivedKey = Buffer.from(
      await scryptAsync(password, salt, expectedKey.length, SCRYPT_OPTIONS),
    );
    if (expectedKey.length !== derivedKey.length) {
      return { valid: false, needsUpgrade: false };
    }
    return {
      valid: crypto.timingSafeEqual(expectedKey, derivedKey),
      needsUpgrade: false,
    };
  }

  // Backward-compatible fallback for existing bcryptjs hashes
  const valid = await bcrypt.compare(password, storedHash);
  return { valid, needsUpgrade: valid };
};
