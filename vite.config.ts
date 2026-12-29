import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// `npm run dev` only: serve the api/ functions locally. /api/relay keeps messages in memory so pairing
// can be tried in two browser profiles; /api/ai reads GEMINI_API_KEY and APP_ACCESS_CODE from .env.
// Deployed, Vercel runs api/*.ts itself, with Upstash Redis and the keys from its settings.
const devApi = (): Plugin => ({
  name: 'dev-api',
  apply: 'serve',
  async configureServer(server) {
    const env = loadEnv(server.config.mode, process.cwd(), '')
    for (const k of ['GEMINI_API_KEY', 'APP_ACCESS_CODE', 'GEMINI_MODEL']) if (env[k]) process.env[k] = env[k]
    const { handle } = await server.ssrLoadModule('/api/relay.ts')
    const { memoryStore } = await server.ssrLoadModule('/src/lib/memoryStore.ts')
    const db = memoryStore()

    const serve = (path: string, run: (body: string, req: Request) => Promise<Response>) =>
      server.middlewares.use(path, async (req, res) => {
        let body = ''
        for await (const chunk of req) body += chunk
        const headers = new Headers(Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])) as [string, string][])
        const r = await run(body, new Request(`http://localhost${path}`, { method: req.method, headers, body: req.method === 'POST' ? body : undefined }))
        res.statusCode = r.status
        res.setHeader('content-type', 'application/json')
        res.end(await r.text())
      })

    serve('/api/relay', (body) => {
      let json: unknown = null
      try { json = JSON.parse(body) } catch { /* handle() answers 400 */ }
      return handle(json, db)
    })
    serve('/api/ai', async (_, req) => (await server.ssrLoadModule('/api/ai.ts')).default.fetch(req))
  },
})

export default defineConfig({
  plugins: [
    react(),
    devApi(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Softspot',
        short_name: 'Softspot',
        description: 'Remember what makes them melt',
        theme_color: '#FFEFE9',
        background_color: '#FFEFE9',
        display: 'standalone',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
})
