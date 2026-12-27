
import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

function getEncryptionKey() {
  const encodedKey = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;

  if (!encodedKey) {
    throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY is not configured.");
  }

  const key = Buffer.from(encodedKey, "base64");

  if (key.length !== 32) {
    throw new Error("Google token encryption key must be 32 bytes.");
  }

  return key;
}

export function encryptToken(token) {
  if (!token || typeof token !== "string") {
    throw new Error("A valid token is required.");
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(
    ALGORITHM,
    getEncryptionKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(".");
}

export function decryptToken(encryptedToken) {
  if (!encryptedToken || typeof encryptedToken !== "string") {
    throw new Error("A valid encrypted token is required.");
  }

  const parts = encryptedToken.split(".");

  if (parts.length !== 3) {
    throw new Error("Invalid encrypted token format.");
  }

  const [ivEncoded, authTagEncoded, encryptedData] = parts;

  const iv = Buffer.from(ivEncoded, "base64");
  const authTag = Buffer.from(authTagEncoded, "base64");
  const ciphertext = Buffer.from(encryptedData, "base64");

  if (iv.length !== 12 || authTag.length !== 16 || !ciphertext.length) {
    throw new Error("Invalid encrypted token data.");
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    iv
  );

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
