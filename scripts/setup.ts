import { randomBytes } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";

const developmentPath = ".env.development.local";
const productionPath = ".env.production.local";

if (await Bun.file(".env").exists()) {
  if (await Bun.file(developmentPath).exists()) {
    throw new Error(
      "Both .env and .env.development.local exist. Reconcile the files before setup.",
    );
  }
  await rename(".env", developmentPath);
  console.log("Moved the legacy .env to .env.development.local.");
}

for (const path of [developmentPath, productionPath]) {
  const template = await Bun.file(path.replace(/\.local$/, ".example")).text();
  const defaults = template
    .split(/\r?\n/)
    .filter((line) => /^[A-Z0-9_]+=/.test(line));
  const file = Bun.file(path);
  const exists = await file.exists();
  const original = exists ? await file.text() : template;
  let content = original;
  for (const line of defaults) {
    const key = line.split("=", 1)[0];
    const pattern = new RegExp(`^${key}=.*$`, "m");
    if (!pattern.test(content)) {
      content = `${content.trimEnd()}\n${line}\n`;
    }
  }
  for (const key of ["ML_SERVICE_TOKEN", "NEON_AUTH_COOKIE_SECRET"]) {
    const pattern = new RegExp(`^${key}=[^\\S\\r\\n]*$`, "m");
    content = content.replace(
      pattern,
      () => `${key}=${randomBytes(32).toString("hex")}`,
    );
  }
  if (!exists || content !== original) {
    await writeFile(path, content, { mode: 0o600, flag: exists ? "w" : "wx" });
  }
  console.log(`Configured ${path}. Existing credentials were retained.`);
}
