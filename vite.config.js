import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves this repo at https://shiny0907.github.io/Photography-Website/
// so the built site lives under that folder. Locally (npm run dev) it stays at "/".
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  base: command === "build" || isPreview ? "/Photography-Website/" : "/",
}));
