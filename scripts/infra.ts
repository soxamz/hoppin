const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Run bun run setup first.");

const database = new URL(databaseUrl);
const local = ["localhost", "127.0.0.1"].includes(database.hostname);
if (local) {
  database.hostname = "db";
  database.port = "5432";
}

// All Python processes must use exactly the database selected by the web app.
const env = { ...process.env, DATABASE_URL: database.toString() };
async function compose(...args: string[]) {
  const child = Bun.spawn(
    [
      "docker",
      "compose",
      "--env-file",
      ".env",
      "-f",
      "infra/compose.yaml",
      ...args,
    ],
    { env, stdin: "inherit", stdout: "inherit", stderr: "inherit" },
  );
  const status = await child.exited;
  if (status !== 0) process.exit(status);
}

await compose("build", "ml");
if (local) await compose("up", "-d", "--wait", "db");
await compose("up", "-d", "--wait", "redis", "storage", "ml", "worker", "beat");
export {};
