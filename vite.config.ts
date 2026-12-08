import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

// Allow @vitejs/plugin-react inline Fast Refresh preamble only in dev mode; production keeps strict CSP
function devRelaxCsp(): Plugin {
  return {
    name: 'dev-relax-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(
        "script-src 'self' https://challenges.cloudflare.com;",
        "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com;",
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devRelaxCsp()],
  base: process.env.VITE_BASE_PATH || '/acharya-dhunro-pasal/',
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
})
