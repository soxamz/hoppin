const databaseUrl = process.env.DATABASE_URL;
const storageUrl = process.env.S3_ENDPOINT;
if (!databaseUrl || !storageUrl) throw new Error("Run bun run setup first.");

const database = new URL(databaseUrl);
const storage = new URL(storageUrl);
const loopback = ["localhost", "127.0.0.1"];
const local = loopback.includes(database.hostname);
if (local !== loopback.includes(storage.hostname)) {
  throw new Error("Select a matching database and object storage environment.");
}
if (local) {
  database.hostname = "db";
  database.port = "5432";
  storage.hostname = "storage";
  storage.port = "8333";
}

// All Python processes must use the same database and bucket as the web app.
const env = {
  ...process.env,
  DATABASE_URL: database.toString(),
  S3_ENDPOINT: storage.toString(),
};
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
if (local) await compose("up", "-d", "--wait", "db", "storage");
await compose("up", "-d", "--wait", "redis", "ml", "worker", "beat");
if (!local) await compose("stop", "db", "storage");
export {};
