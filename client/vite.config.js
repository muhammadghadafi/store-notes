import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        // Supaya web bisa dipasang di HP seperti aplikasi
        VitePWA({
            registerType: "autoUpdate",
            includeAssets: ["favicon.svg", "apple-touch-icon-180x180.png"],
            manifest: {
                name: "Catatan Kedai",
                short_name: "Kedai",
                description: "Catat modal dan untung warung sembako",
                lang: "id",
                start_url: "/dashboard",
                display: "standalone",
                background_color: "#fbf7ef",
                theme_color: "#1f8a4c",
                icons: [
                    { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
                    { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
                    { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
                ]
            }
        })
    ]
});
