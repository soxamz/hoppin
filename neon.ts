import { defineConfig } from "@neon/config/v1";

// Branch services used by the application. Review the target and plan before
// applying this configuration through the Neon CLI.
export default defineConfig({
  auth: true,
  buckets: {
    hoppin: { access: "private" },
  },
});
