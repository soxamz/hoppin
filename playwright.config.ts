import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3000" },
  webServer: {
    command: "bun run start",
    url: "http://localhost:3000/api/health",
    timeout: 60000,
    reuseExistingServer: false,
  },
});
