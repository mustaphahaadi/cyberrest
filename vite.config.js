import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const root = path.dirname(fileURLToPath(import.meta.url))

// Serves /api from the same process as `vite dev` and `vite preview`, so one command runs everything.
function apiServer() {
  const mount = async (server) => {
    // Imported at run time so that builds never open the database.
    const { createApp } = await import(pathToFileURL(path.join(root, "server/app.js")).href)
    const { handler } = await createApp({ dataDir: process.env.DATA_DIR || path.join(root, "server/data") })
    server.middlewares.use(handler)
  }
  return { name: "cyberrest-api", configureServer: mount, configurePreviewServer: mount }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiServer()],
  resolve: { alias: { "@": path.join(root, "src") } },
  // Embedded fonts would be blocked by the content security policy in server/index.js.
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
  server: { port: 3000, open: true, watch: { ignored: ["**/server/data/**"] } },
})
