import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export const serverProxy = {
  "/api": {
    target: process.env.VITE_BACKEND_PROXY_TARGET ?? "http://127.0.0.1:8080",
    changeOrigin: true
  },
  "/ws": {
    target: process.env.VITE_BACKEND_WS_PROXY_TARGET ?? "ws://127.0.0.1:8080",
    ws: true
  }
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    extensions: [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"]
  },
  server: {
    proxy: serverProxy
  }
});
