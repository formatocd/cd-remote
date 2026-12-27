import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(async () => ({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          i18n: ["i18next", "react-i18next"],
          ui: ["lucide-react", "react-resizable-panels", "@tanstack/react-virtual"],
          xterm: ["@xterm/xterm", "@xterm/addon-fit", "@xterm/addon-search", "@xterm/addon-web-links"],
          codemirror: [
            "@codemirror/view",
            "@codemirror/state",
            "@codemirror/language",
            "@codemirror/commands",
            "@codemirror/search",
            "@codemirror/theme-one-dark",
          ],
          "codemirror-langs": [
            "@codemirror/lang-css",
            "@codemirror/lang-html",
            "@codemirror/lang-javascript",
            "@codemirror/lang-json",
            "@codemirror/lang-markdown",
            "@codemirror/lang-php",
            "@codemirror/lang-python",
            "@codemirror/lang-rust",
            "@codemirror/lang-sql",
            "@codemirror/lang-xml",
            "@codemirror/lang-yaml",
            "@codemirror/legacy-modes/mode/shell",
            "@codemirror/legacy-modes/mode/properties",
            "@codemirror/legacy-modes/mode/toml",
            "@codemirror/legacy-modes/mode/nginx",
            "@codemirror/legacy-modes/mode/dockerfile",
            "@codemirror/legacy-modes/mode/powershell",
            "@codemirror/legacy-modes/mode/diff",
            "@codemirror/legacy-modes/mode/go",
            "@codemirror/legacy-modes/mode/ruby",
            "@codemirror/legacy-modes/mode/lua",
            "@codemirror/legacy-modes/mode/clike",
          ],
          tauri: ["@tauri-apps/api", "@tauri-apps/plugin-dialog", "zustand"],
        },
      },
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
}));
