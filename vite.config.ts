import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

function resolveBuildId(): string {
  if (process.env.VITE_APP_BUILD_ID) return process.env.VITE_APP_BUILD_ID
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 8)
  try {
    return execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    }).trim()
  } catch {
    return 'v1.5-local'
  }
}

const appBuildId = resolveBuildId()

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
  define: {
    __APP_VERSION__: JSON.stringify('v1.6'),
    __APP_VERSION_CODE__: 7,
    __APP_BUILD_ID__: JSON.stringify(appBuildId),
  },
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
})
