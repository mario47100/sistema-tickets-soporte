import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const API_URL = process.env.VITE_API_PROXY_TARGET ?? "http://localhost:3000";

export default defineConfig({
  plugins: [
    // Genera src/routeTree.gen.ts a partir de los archivos en src/routes (file-based routing).
    // Debe ir antes del plugin de React.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    // Proxy: el navegador llama a /api/... en el mismo origen (localhost:5173)
    // y Vite reenvía la petición al backend. Así no hay problemas de CORS
    // y la cookie de sesión es del mismo sitio.
    proxy: {
      "/api": { target: API_URL, changeOrigin: false },
    },
  },
});
