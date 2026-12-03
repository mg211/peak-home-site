import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

const port = Number(process.env.PORT ?? 26238);
export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  root: import.meta.dirname,
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
    dedupe: ["react", "react-dom"],
  },
  build: { outDir: "dist/public", emptyOutDir: true },
  server: { port, host: "0.0.0.0", strictPort: true, allowedHosts: true },
  preview: { port, host: "0.0.0.0", allowedHosts: true },
});
