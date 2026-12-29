import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// `npm run dev` only: serve /api/relay from memory so pairing can be tried in two browser tabs.
// Deployed, Vercel runs api/relay.ts against Upstash Redis instead.
const devRelay = (): Plugin => ({
  name: 'dev-relay',
  apply: 'serve',
  async configureServer(server) {
    const { handle } = await server.ssrLoadModule('/api/relay.ts')
    const { memoryStore } = await server.ssrLoadModule('/src/lib/memoryStore.ts')
    const db = memoryStore()
    server.middlewares.use('/api/relay', async (req, res) => {
      let body = ''
      for await (const chunk of req) body += chunk
      let json: unknown = null
      try { json = JSON.parse(body) } catch { /* handle() answers 400 */ }
      const r: Response = await handle(json, db)
      res.statusCode = r.status
      res.setHeader('content-type', 'application/json')
      res.end(await r.text())
    })
  },
})

export default defineConfig({
  plugins: [
    react(),
    devRelay(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Couple notes',
        short_name: 'Notes',
        description: 'Private notes for two',
        theme_color: '#F1EFF6',
        background_color: '#F1EFF6',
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
