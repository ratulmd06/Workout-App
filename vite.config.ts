import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // The pictures are kept on the phone too, so lists look the same offline.
      workbox: { globPatterns: ["**/*.{js,css,html,webp}"] },
      includeAssets: ["icon.svg", "icon-180.png"],
      manifest: {
        name: "Workout App", short_name: "Workout", display: "standalone", start_url: ".",
        background_color: "#12100e", theme_color: "#12100e",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  build: { assetsInlineLimit: (file) => (file.endsWith(".webp") ? false : undefined) },
  test: { include: ["src/**/*.test.ts"] },
});
