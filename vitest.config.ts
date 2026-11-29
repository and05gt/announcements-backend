import "dotenv/config";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL,
    },
    setupFiles: ["./tests/setup.ts"],
    fileParallelism: false,
  },
});
