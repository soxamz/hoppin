import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const grant = () => randomBytes(32).toString("hex");
export const locator = () => randomBytes(5).toString("hex").slice(0, 8);

function derive(pin: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      pin,
      salt,
      32,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function protect(pin: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}.${(await derive(pin, salt)).toString("hex")}`;
}
export async function matches(pin: string, hash: string) {
  const [salt, key] = hash.split(".");
  return (
    !!key &&
    key.length === 64 &&
    timingSafeEqual(await derive(pin, salt), Buffer.from(key, "hex"))
  );
}
