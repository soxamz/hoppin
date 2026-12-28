import { defineConfig } from "@playwright/test";
import { loadHoppinEnv } from "./packages/config/env";

loadHoppinEnv("development");
const port = Number(process.env.HOPPIN_E2E_PORT ?? "3000");
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid HOPPIN_E2E_PORT");
}
const baseURL = `http://localhost:${port}`;
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL },
  webServer: {
    command: `bun run --cwd apps/web start --port ${port}`,
    url: `${baseURL}/api/health`,
    timeout: 60000,
    reuseExistingServer: false,
  },
});
