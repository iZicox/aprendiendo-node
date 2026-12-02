// @ts-check
import { defineConfig, envField } from "astro/config"
import cloudflare from "@astrojs/cloudflare"
import tailwindcss from "@tailwindcss/vite"

// https://astro.build/config
export default defineConfig({
  output: "server",
  adapter: cloudflare(),
  env: {
    schema: {
      // URL del backend (sin /api al final). Solo se usa en el servidor:
      // el navegador siempre habla con el proxy same-origin /api/*.
      API_URL: envField.string({
        context: "server",
        access: "secret",
        optional: true,
        default: "https://sistema-inventario-2.lifud-iberia.workers.dev",
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
})
