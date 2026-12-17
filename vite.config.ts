import type { ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createLiveInteraction } from './api/_lib/liveToken.mjs'

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

/**
 * Serves the Vercel serverless `api/live-token` function during `vite dev`, so
 * the live field co-pilot can be exercised locally without `vercel dev`.
 * GEMINI_API_KEY is read from `.env.local` on the server side only.
 */
function liveTokenDevApi(): Plugin {
  return {
    name: 'loose-ends-live-token-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/live-token', (req, res) => {
        void (async () => {
          if (req.method !== 'POST') {
            sendJson(res, 405, { error: 'Use POST to start a live session.' })
            return
          }

          const env = loadEnv(server.config.mode, process.cwd(), '')
          const apiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY
          if (!apiKey) {
            sendJson(res, 200, {
              error:
                'GEMINI_API_KEY is not configured in this environment. Run the simulated field walkthrough instead.',
              demoFallback: true,
            })
            return
          }

          try {
            const payload = await createLiveInteraction(apiKey)
            sendJson(res, 200, payload)
          } catch (error) {
            console.error('[live-token:dev] failed to create live interaction:', error)
            sendJson(res, 502, {
              error:
                'The live co-pilot could not start a session right now. Run the simulated field walkthrough instead.',
              demoFallback: true,
            })
          }
        })()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), liveTokenDevApi()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@supabase/')) {
            return 'vendor-supabase'
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-icons'
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) {
            return 'vendor-react'
          }
          return undefined
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
})
