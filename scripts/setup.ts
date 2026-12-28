import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";

if (await Bun.file(".env").exists()) {
  console.log(
    "Keeping existing .env. Compare it with .env.example for new keys.",
  );
} else {
  const template = await Bun.file(".env.example").text();
  await writeFile(
    ".env",
    template.replace(
      /^(ML_SERVICE_TOKEN|BETTER_AUTH_SECRET)=$/gm,
      (key) => key + randomBytes(32).toString("hex"),
    ),
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    "Created local .env with random service and authentication secrets.",
  );
}
