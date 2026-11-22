import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const keyLength = 64;
const settings = { N: 32_768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const format = "scrypt-v1";

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, settings, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const digest = await derive(password, salt);
  return [format, salt.toString("hex"), digest.toString("hex")].join("$");
}

export async function verifyPassword(password: string, stored?: string) {
  const [algorithm, salt, digest] = stored?.split("$") ?? [];
  const validHash =
    algorithm === format &&
    /^[a-f0-9]{32}$/.test(salt) &&
    /^[a-f0-9]{128}$/.test(digest);
  // Run the same derivation for unknown usernames to reduce timing differences.
  const derived = await derive(
    password,
    validHash ? Buffer.from(salt, "hex") : Buffer.alloc(16),
  );
  return validHash && timingSafeEqual(derived, Buffer.from(digest, "hex"));
}
