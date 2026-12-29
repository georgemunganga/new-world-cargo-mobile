import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  define: {
    __DEV__: "false",
  },
  test: {
    setupFiles: ["./tests/setup.ts"],
    exclude: [...configDefaults.exclude, "scripts/tests/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      "@shared": path.resolve(__dirname, "shared"),
    },
  },
});
