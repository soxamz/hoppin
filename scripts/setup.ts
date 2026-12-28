import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";

if (await Bun.file(".env").exists()) {
  const original = await Bun.file(".env").text();
  let content = original;
  for (const key of ["ML_SERVICE_TOKEN", "NEON_AUTH_COOKIE_SECRET"]) {
    const line = new RegExp(`^${key}=.*$`, "m");
    const existing = content.match(line)?.[0];
    if (!existing) {
      content = `${content.trimEnd()}\n${key}=${randomBytes(32).toString("hex")}\n`;
    } else if (!existing.slice(key.length + 1).trim()) {
      const secret = randomBytes(32).toString("hex");
      content = content.replace(line, `${key}=${secret}`);
    }
  }
  if (content !== original) await writeFile(".env", content, { mode: 0o600 });
  console.log(
    "Kept existing .env values and generated any missing service secrets.",
  );
} else {
  const template = await Bun.file(".env.example").text();
  await writeFile(
    ".env",
    template.replace(
      /^(ML_SERVICE_TOKEN|NEON_AUTH_COOKIE_SECRET)=$/gm,
      (key) => key + randomBytes(32).toString("hex"),
    ),
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    "Created local .env with random service and authentication secrets.",
  );
}
