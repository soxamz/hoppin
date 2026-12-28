import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export type HoppinEnvironment = "development" | "production";

export function isHoppinEnvironment(
  value: unknown,
): value is HoppinEnvironment {
  return value === "development" || value === "production";
}

function findRepositoryRoot() {
  // Next.js, Drizzle, Bun and Playwright use different module loaders. Locate
  // the workspace root from the command's working directory in each case.
  let directory = resolve(process.cwd());
  while (
    !existsSync(join(directory, "turbo.json")) ||
    !existsSync(join(directory, ".env.development.example")) ||
    !existsSync(join(directory, ".env.production.example"))
  ) {
    const parent = dirname(directory);
    if (parent === directory)
      throw new Error("Hoppin repository root not found");
    directory = parent;
  }
  return directory;
}

export function loadHoppinEnv(explicit?: HoppinEnvironment): HoppinEnvironment {
  if (
    explicit &&
    process.env.HOPPIN_ENV &&
    process.env.HOPPIN_ENV !== explicit
  ) {
    throw new Error(
      "Cannot switch Hoppin environments in an already configured process",
    );
  }
  const mode =
    explicit ??
    process.env.HOPPIN_ENV ??
    (process.env.NODE_ENV === "production" ? "production" : "development");
  if (!isHoppinEnvironment(mode)) {
    throw new Error("HOPPIN_ENV must be development or production");
  }
  // Always resolve from the monorepo root, including inside a workspace.
  const file = join(findRepositoryRoot(), `.env.${mode}.local`);
  if (existsSync(file)) process.loadEnvFile(file);
  // Deployment-injected environment variables have precedence over the file.
  process.env.HOPPIN_ENV = mode;
  return mode;
}
