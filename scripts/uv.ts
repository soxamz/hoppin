import { resolve } from "node:path";

// Prefer a standard uv installation. Support a pip --target bootstrap on Windows.
const local = resolve(import.meta.dir, "../.tools/bin/uv.exe");
const executable =
  Bun.which("uv") ??
  (process.platform === "win32" && (await Bun.file(local).exists())
    ? local
    : null);
if (!executable) throw new Error("Install uv 0.14.0. See docs/operations.md.");
const child = Bun.spawn([executable, ...process.argv.slice(2)], {
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(await child.exited);
