import { defineConfig } from "vite";
export default defineConfig({
  root: "web",
  envDir: "..",
  base: "./",
  build: { outDir: "../dist", emptyOutDir: true, chunkSizeWarningLimit: 650 },
});
