import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/vide.ts", import.meta.url)) } },
  test: { testTimeout: 20000, hookTimeout: 60000,
    // Certains tests comptent des lignes de toute la base : un fichier à la fois.
    fileParallelism: false },
});
