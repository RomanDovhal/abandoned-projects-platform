import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      include: ["src/server/**/*.ts", "src/features/**/*.ts"],
    },
  },
  resolve: {
    alias: {
      "@/types/api": path.resolve(__dirname, "./openapi/generated/api.d.ts"),
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
