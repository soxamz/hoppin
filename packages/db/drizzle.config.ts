import { defineConfig } from "drizzle-kit";
import { loadHoppinEnv } from "../config/env";

loadHoppinEnv();
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
