import { execFileSync } from 'node:child_process'
import { copyFileSync, writeFileSync, existsSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = 'dist'
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'))
writeFileSync(join(dist, '.nojekyll'), '')
if (existsSync(join(dist, 'CNAME'))) rmSync(join(dist, 'CNAME'))

function resolveBuildId() {
  if (process.env.VITE_APP_BUILD_ID) return process.env.VITE_APP_BUILD_ID
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 8)
  try {
    return execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'v1.5-local'
  }
}

// Generate deterministic live release manifest (dist/version.json) for Android APK & iOS in-app auto-updater
const buildId = resolveBuildId()

let baseManifest = {
  version: 'v1.6',
  versionCode: 7,
  apkUrl:
    'https://github.com/Adande017/acharya-dhunro-pasal/releases/download/apk-latest/acharya-dhunro-pasal.apk',
  webUrl: 'https://adande017.github.io/acharya-dhunro-pasal/',
  notes:
    'Multi-Vendor Seller Portal, Shopping Cart, Mandatory 2-Step Double-Verification Checkout, and Pasal Membership (Member COD vs. Non-Member Upfront QR Payment).',
}
try {
  if (existsSync(join('public', 'version.json'))) {
    baseManifest = {
      ...baseManifest,
      ...JSON.parse(readFileSync(join('public', 'version.json'), 'utf8')),
    }
  }
} catch {
  // Keep defaults
}

const versionManifest = {
  ...baseManifest,
  buildId,
  releasedAt: new Date().toISOString(),
}
writeFileSync(join(dist, 'version.json'), JSON.stringify(versionManifest, null, 2) + '\n')
console.log(`Prepared Pages artifacts: 404.html, .nojekyll, version.json (${versionManifest.version} · ${buildId})`)
