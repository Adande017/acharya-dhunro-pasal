# Master Session Audit & Handoff — 2026-12-07

> **Purpose:** Read this file FIRST at the start of the next session so the AI assistant and the user have the exact, verified state of every project, file, GitHub repository, live URL, local Git checkpoint, and pending deployment step without losing any context.

---

## 1. Projects Overview (Two Separate Projects)

| Project | Local Path | GitHub Repository | Live Public URL | Deployment Status |
| :--- | :--- | :--- | :--- | :--- |
| **1. Acharya Dhunro Pasal** (Main Shop Website + Android App + Supabase Backend) | `c:\Users\USER\Documents\acharya-dhunro-pasal-main\acharya-dhunro-pasal-main` | `https://github.com/Adande017/acharya-dhunro-pasal` | `https://adande017.github.io/acharya-dhunro-pasal/` | **Saved locally + local Git checkpoint (`work/2026-12-07-upgrades`). NOT pushed/deployed to GitHub/Supabase yet** (awaiting user review & explicit deploy approval). |
| **2. Phone Preview Lab** (Standalone Public Multi-Phone Preview Tool) | `c:\Users\USER\Documents\acharya-dhunro-pasal-main\phone-preview-lab` | `https://github.com/Adande017/phone-preview-lab` | `https://adande017.github.io/phone-preview-lab/` | **LIVE & Verified** (GitHub Pages `legacy` build from `main` root, HTTP `200`, `robots.txt` + `sitemap.xml` HTTP `200`, visually verified via headless Edge). |

---

## 2. Project 1: Acharya Dhunro Pasal — Complete Audit of Work Saved Locally

**Project Root:** `c:\Users\USER\Documents\acharya-dhunro-pasal-main\acharya-dhunro-pasal-main`  
**Local Git Branch:** `work/2026-12-07-upgrades` (all work committed locally; remote `origin` = `https://github.com/Adande017/acharya-dhunro-pasal.git`, **NOT pushed**).  
**Last Verified Build:** `npm run build` (`tsc -b && vite build && node scripts/prepare-pages.mjs`) -> **PASS**; `npm audit` -> **0 vulnerabilities**.

### A. Full Security Remediation (High / Medium / Low)
Full details documented in `SECURITY_REMEDIATION_REPORT.md`:
- **4 Forward-Only Supabase Security Migrations (`supabase/migrations/`):**
  - `20261206000001_secure_customer_orders.sql` — Order RLS hardening, server-side totals, safe access.
  - `20261206000002_secure_arcade_vouchers.sql` — Server-validated arcade voucher issuance/redemption.
  - `20261206000003_strengthen_staff_and_owner_auth.sql` — Strengthened staff & owner authentication/authorization checks.
  - `20261206000004_community_antispam_blocking_storage.sql` — Community anti-spam, user blocking, and storage policy hardening.
- **Secure Order Edge Function:** `supabase/functions/submit-order/index.ts`.
- **Android Hardening (`android/` + `public/.well-known/assetlinks.json`):**
  - PKCE auth + Verified HTTPS Android App Links (`public/.well-known/assetlinks.json`).
  - Hardened `MainActivity.java` and `AndroidManifest.xml`.
  - R8 `minifyEnabled true` + `shrinkResources true` verified (2.12 MB release APK).
- **CI/CD & Web Hardening:**
  - Hardened `.github/workflows/build-apk.yml`.
  - Hardened Content Security Policy (CSP) in `index.html`.
  - Security helper module: `src/lib/security.ts`.

### B. Apple-Inspired Redesign + Mobile-Native Polish + Humanized Copy
- **Design & Mobile-Native Files:** `src/styles.css`, `index.html`, `src/components/shop-page.tsx`, `src/components/products-page.tsx`, `src/components/about-page.tsx`, `src/components/download-page.tsx`, `src/components/order-page.tsx`.
- **Mobile-Native Fixes:** `viewport-fit=cover`, `interactive-widget=resizes-content`, 16px touch inputs (prevents iOS auto-zoom), `overscroll-behavior: none`, `touch-action: manipulation`, clean safe-area padding.
- **Humanizer Audit:** Removed `<Sparkles>` AI tells, em-dash overuse, forced triads, and inflated AI marketing copy so all English/Nepali copy reads naturally like a real family-run Kathmandu shop.

### C. Remotion Video Readiness + Pasal Reel
- **Component:** `src/components/video-reel-section.tsx` (4-scene interactive **Pasal Reel** showcase built for future Remotion video renders).
- **Video Asset Guide:** `public/videos/README.md`.
- **14 Remotion skills** installed in `.agents/skills/remotion-*` for future video creation.

### D. SEO, CRO & Marketing Foundation
- **SEO Files:** `index.html` (canonical URL, Open Graph, Twitter Card, `LocalBusiness` & `WebSite` JSON-LD), `public/robots.txt`, `public/sitemap.xml`.
- **CRO Sections:** Zero-risk Trust Strip, Buyer FAQ, and direct WhatsApp CTA.
- **Product Marketing Context:** `.agents/product-marketing.md`.

### E. Option C Hybrid Pasal Assistant + Appointment Booking (Free Now, AI-Ready Later)
- **Database Migration:** `supabase/migrations/20261207000001_customer_appointments.sql` (strict RLS, validated appointment booking, staff-only read/update).
- **Optional Future AI Edge Function:** `supabase/functions/pasal-assistant/index.ts` (when ready to enable paid AI later, simply set `AI_PROVIDER_API_KEY` secret in Supabase — zero frontend rewrite needed).
- **Frontend Logic & UI:**
  - `src/lib/assistant.ts` — Bilingual Nepali/English rule-based Q&A engine + live product catalog & stock awareness + fallback appointment trigger.
  - `src/components/pasal-assistant.tsx` — Floating Apple-style helper drawer with quick replies, bilingual answers, and in-drawer human appointment booking form.
  - Integrated into `src/App.tsx` and Staff Stock Desk (`#staff-appointments` tab) in `src/components/inventory-page.tsx`.

### F. Local Multi-Phone Preview Server (For Local Dev Testing)
- `scripts/mobile-preview.mjs` + `scripts/mobile-preview.html`
- Run anytime with: `npm run preview:mobile` (serves local preview studio on `http://localhost:4179/`).

### G. 111 Installed AI Skills (Available in Both Outer & Inner `.agents/skills/`)
Registered in `AGENTS.md` (along with `GLOSSARY.md` and `docs/adr/0001-*.md`):
1. **Matt Pocock Skills (22):** `grill-me`, `grilling`, `tdd`, `code-review`, `diagnosing-bugs`, `codebase-design`, `domain-modeling`, `prototype`, `pr`, `research`, etc.
2. **Emil Kowalski Design & Motion Skills (21):** `apple-design`, `emil-design-eng`, `mobile-native`, `animate`, `choreograph`, `gestures`, `fix-layout-shift`, `break-ui`, `emil-prototype`, etc.
3. **Humanizer (1):** `blader/humanizer` v4.0.0.
4. **Remotion Skills (14):** `remotion-best-practices`, `remotion-create`, `remotion-captions`, `remotion-render`, etc.
5. **Marketing Skills (53):** `coreyhaines31/marketingskills` (`seo-audit`, `cro`, `copywriting`, `copy-editing`, `schema`, `ai-seo`, `social`, `ads`, `pricing`, `launch`, `product-marketing`, etc.).

---

## 3. Project 2: Phone Preview Lab — Standalone Live Project

**Local Path:** `c:\Users\USER\Documents\acharya-dhunro-pasal-main\phone-preview-lab`  
**GitHub Repo (Public):** `https://github.com/Adande017/phone-preview-lab`  
**Live Website:** `https://adande017.github.io/phone-preview-lab/`

### Files Live on `Adande017/phone-preview-lab@main`
- `index.html` (47.9 KB single-file standalone app — zero build dependencies)
- `404.html` (clean fallback copy)
- `.nojekyll`
- `README.md`
- `robots.txt`
- `sitemap.xml`

### Verified Capabilities
- **3 Preview Modes:**
  1. **Website URL Mode:** Preview any `http://` or `https://` website (strict protocol validation), presets, reload, shareable URL (`?url=...&device=...`).
  2. **HTML / CSS Code Mode:** Live sandboxed (`sandbox="allow-scripts"`) `srcdoc` editor + `.html` file upload (works even for designs without hosting).
  3. **Upload Mockup Mode:** Upload PNG/JPG/WebP screenshots (Figma/Canva) inside scrollable phone frames.
- **25+ Phone & Foldable Devices:** `iPhone Duo (Unfolded 780×860)` with toggleable Fold Crease hinge guide, `iPhone Duo Cover`, `iPhone 15–18`, `17 Air`, `Pro Max`, `SE`, `Galaxy S24–S27` + `Ultra`, `Galaxy Z Fold (Open & Cover)`, `Z Flip`, `Pixel 9 Pro`, `Android Standard`, `iPad Mini`, plus `Custom W×H`.
- **Pro Controls:** Instant zero-reload device switch (persistent `<iframe>` + CSS `zoom`), Side-by-Side Compare, Auto Fit / 75% / 100%, Rotate, Fold Guide, Dark Status Bar, Frame toggle, Live CSS Breakpoint readout.
- **Publishing Note:** Uses GitHub Pages `build_type: "legacy"` (`main` branch `/` root), so it deploys cleanly without needing GitHub Actions minutes.

---

## 4. Known Constraints & Important Gotchas for Next Session

1. **DO NOT deploy `acharya-dhunro-pasal` to production without explicit user approval.** All upgrades are safely committed locally on branch `work/2026-12-07-upgrades`.
2. **GitHub Actions Billing Lock:** The GitHub account previously had an Actions billing lock preventing Actions workflows from running. For static GitHub Pages deployments, use `legacy` branch publishing or `gh api` (just like we did for `phone-preview-lab`).
3. **PowerShell 5.1 Environment (Windows):** Do not use `&&` / `||` chaining or bash-only commands (`head`, `tail`, `rm -rf`). Use `;`, `$LASTEXITCODE`, PowerShell cmdlets, or Node scripts.
4. **GitHub CLI (`gh`):** Located at `C:\Program Files\GitHub CLI\gh.exe` and authenticated as `Adande017`.
5. **Capacitor `--no-save` packages:** `package.json` intentionally omits `@capacitor/*` to keep `npm audit` at 0 vulnerabilities; if running Android sync later, install transiently with `--no-save`.

---

## 5. Recommended Next Steps for Tomorrow's Session

When starting tomorrow's session, simply tell the assistant:
> *"Read `SESSION_HANDOFF_AUDIT.md` and let's continue from where we left off."*

Suggested items to tackle next (user chooses):
1. **Review Acharya Dhunro Pasal upgrades locally** in Chrome / Phone Preview Lab (`npm run preview:mobile`), and once happy:
   - Push the `acharya-dhunro-pasal` upgrades to GitHub (`Adande017/acharya-dhunro-pasal`).
   - Run the 5 pending Supabase SQL migrations (`20261206000001`–`20261206000004` + `20261207000001_customer_appointments.sql`).
   - Deploy the 2 Supabase Edge Functions (`submit-order` and `pasal-assistant`).
   - Publish the updated live Acharya Dhunro Pasal website & signed Android APK.
2. **Design phone-specific layouts** (e.g. `iPhone Duo` dual-pane polish) using the live **Phone Preview Lab** (`https://adande017.github.io/phone-preview-lab/`).
3. **Create a Remotion promo video** for Acharya Dhunro Pasal using the installed Remotion skills.
4. **Optional:** Add a custom domain or extra phone models/features to `Adande017/phone-preview-lab`.
