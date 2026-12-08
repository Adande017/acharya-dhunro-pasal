# Security Remediation Report — Acharya Dhunro Pasal

**Date:** 2026-12-06  
**Scope:** Full remediation of High, Medium, and Low severity findings from the Acharya Dhunro Pasal Security Audit across Web (React/Vite/TypeScript), Backend (Supabase PostgreSQL RLS, RPCs, Storage, Edge Functions), Android (Capacitor/WebView/Manifest/R8), and CI/CD (GitHub Actions).  
**Production Deployment Status:** **NOT DEPLOYED YET** — all changes are staged locally and verified; production deployment awaits explicit owner authorization.

---

## 1. Complete List of Modified and Added Files

### Added Files
- `supabase/migrations/20261206000001_secure_customer_orders.sql` — Pending-only customer orders, phone rate limiting, idempotency deduplication, security event logging, and atomic staff-only `confirm_customer_order` / `cancel_customer_order` RPCs.
- `supabase/migrations/20261206000002_secure_arcade_vouchers.sql` — Server-authoritative arcade reward catalog, wallets, replay-protected run validation (`record_arcade_run`), 72-bit CSPRNG hashed voucher issuance (`issue_arcade_voucher`), and staff-only single-use verification (`redeem_arcade_voucher`).
- `supabase/migrations/20261206000003_strengthen_staff_and_owner_auth.sql` — UUID-bound `staff_roles` table, email confirmation enforcement (`auth.users.email_confirmed_at IS NOT NULL`), hardened `is_inventory_owner()` / `is_inventory_staff()`, and role sync trigger.
- `supabase/migrations/20261206000004_community_antispam_blocking_storage.sql` — `user_blocks` table + `block_user`/`unblock_user` RPCs, friend-only `start_conversation`, declined friend-request cooldown & rate limits, server-side rate-limit triggers on `posts`/`comments`/`messages`, hardened 2 MB `avatars` storage policy, and separate private `staff_documents` bucket.
- `supabase/functions/submit-order/index.ts` — Supabase Edge Function verifying Cloudflare Turnstile CAPTCHA tokens server-side before invoking `place_customer_order(..., p_captcha_verified: true)`.
- `src/lib/security.ts` — Strict HTTPS URL allowlist (`isApprovedExternalUrl`), Supabase Google OAuth URL validator (`isApprovedOAuthAuthorizeUrl`), and avatar file validator enforcing 2 MB cap, MIME, extension, and binary JPEG/PNG/WebP magic bytes (`validateAvatarFile`).
- `public/.well-known/assetlinks.json` — Android Digital Asset Links manifest binding `com.acharya.dhunropasal` to the release signing certificate SHA-256 fingerprint.
- `android/app/src/main/res/xml/data_extraction_rules.xml` — Android 12+ (API 31+) cloud-backup and device-transfer exclusion rules.
- `android/app/src/main/res/xml/backup_rules.xml` — Android <= 11 full-backup exclusion rules.
- `SECURITY_REMEDIATION_REPORT.md` — This remediation report.

### Modified Files
- `src/lib/supabase.ts` — Switched Supabase Auth client to `flowType: "pkce"`, replaced custom callback scheme with Verified HTTPS App Link (`APP_LINK_AUTH_CALLBACK_URL`), added Edge Function URL helper.
- `src/lib/database.types.ts` — Added full TypeScript schemas for all new tables, order lifecycle columns, and RPC signatures.
- `src/App.tsx` — Removed custom-scheme `#access_token`/`#refresh_token` handling; implemented PKCE authorization code exchange (`exchangeCodeForSession`), server-authoritative `is_inventory_owner()` RPC check (replacing email string comparison), and passed `user` to `GamePage`.
- `src/components/auth-page.tsx` — Switched native Android Google OAuth to PKCE `skipBrowserRedirect: true` + validated `openOAuthUrl` via Verified App Link callback, preserving back-button/cancel hang protection.
- `src/components/order-page.tsx` — Added per-order `idempotencyKey`, optional Cloudflare Turnstile widget integration (`VITE_TURNSTILE_SITE_KEY` -> `submit-order` Edge Function), fallback to rate-limited `place_customer_order`, and updated copy to reflect pending confirmation workflow.
- `src/components/game-page.tsx` — Integrated server-authoritative `arcade_wallets`, `record_arcade_run`, and `issue_arcade_voucher` for signed-in accounts; separated unauthenticated play into clearly labeled **Guest Practice Mode** (blocking client-forged official vouchers).
- `src/components/inventory-page.tsx` — Added pending order status badges with atomic **Confirm & deduct stock** / **Cancel** actions, plus dedicated **Verify & redeem arcade voucher** staff desk (`redeem_arcade_voucher`).
- `src/components/community-page.tsx` — Enforced `validateAvatarFile` magic-byte & 2 MB validation, automated old avatar deletion on replacement, added `user_blocks` Block/Unblock UI & blocked-users list, and restricted direct messaging to accepted friends.
- `android/app/src/main/AndroidManifest.xml` — Set `android:allowBackup="false"`, linked `data_extraction_rules` and `backup_rules`, removed custom-scheme `com.acharya.dhunropasal://auth-callback`, added `android:autoVerify="true"` Verified HTTPS App Link.
- `android/app/src/main/java/com/acharya/dhunropasal/MainActivity.java` — Added strict `URI` parsing allowlists in `openExternalUrl` (3 approved HTTPS destinations only) and `openOAuthUrl` (Supabase Google authorize endpoint only), WebView origin checks, and PKCE `?code=...`-only Verified App Link intent capture.
- `android/app/build.gradle` — Enabled `minifyEnabled true` and `shrinkResources true` with `proguard-android-optimize.txt` for `release` builds.
- `android/app/proguard-rules.pro` — Added R8 keep rules for `@JavascriptInterface`, `MainActivity$AndroidAppBridge`, Capacitor plugins/annotations, and AndroidX WebKit.
- `.github/workflows/build-apk.yml` — Removed all hardcoded keystore passwords (`acharya123`), enforced GitHub Encrypted Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) using `env:` flags and `trap` cleanup, with zero secret printing.
- `index.html` — Added `Referrer-Policy: strict-origin-when-cross-origin` and scoped meta `Content-Security-Policy`.
- `.env.example` — Documented optional `VITE_TURNSTILE_SITE_KEY`.
- `package-lock.json` — Upgraded `vite` (`8.4.1`) and `source-map-js` (`1.3.0`) via safe `npm audit fix` (without `--force`).

*(All 7 previously applied SQL migrations in `supabase/migrations/20261111*`–`20261114*` were preserved untouched.)*

---

## 2. New Forward-Only SQL Migrations

1. `supabase/migrations/20261206000001_secure_customer_orders.sql`
2. `supabase/migrations/20261206000002_secure_arcade_vouchers.sql`
3. `supabase/migrations/20261206000003_strengthen_staff_and_owner_auth.sql`
4. `supabase/migrations/20261206000004_community_antispam_blocking_storage.sql`

Every new migration adheres to least-privilege database security:
- `ENABLE ROW LEVEL SECURITY` on every new table (`security_config`, `security_events`, `arcade_reward_catalog`, `arcade_wallets`, `arcade_runs`, `arcade_vouchers`, `staff_roles`, `user_blocks`).
- `REVOKE ALL ... FROM PUBLIC` and `anon` where appropriate, with explicit minimal `GRANT EXECUTE` per RPC.
- `SET search_path = ''` on every `SECURITY DEFINER` function.
- `FOR UPDATE` row-level locks on inventory deductions, wallet deductions, and single-use voucher redemptions to prevent race conditions.

---

## 3. Summary of Vulnerabilities Remediated

| Severity | Finding | Status | Remediation Summary |
|---|---|---|---|
| **High** | Anonymous fake orders & instant inventory exhaustion | **Fixed (Code + SQL)** | Orders now land in `pending` state without deducting stock; per-phone hourly rate limiting (`3/hr`), idempotency keys, `security_events` logging, Turnstile Edge Function, and atomic staff-only `confirm_customer_order` / `cancel_customer_order`. |
| **High** | Client-side arcade points & forged Dhungro vouchers | **Fixed (Code + SQL)** | Server-authoritative `arcade_wallets`, replay-protected `record_arcade_run` with plausibility bounds, 72-bit CSPRNG vouchers stored as SHA-256 hashes (`issue_arcade_voucher`), and staff-only single-use `redeem_arcade_voucher`. Guest mode isolated to local practice only. |
| **High** | Android OAuth access/refresh token exposure via custom scheme | **Fixed (Code + Android)** | Migrated to Supabase `flowType: "pkce"`, Verified HTTPS Android App Links (`assetlinks.json` + `android:autoVerify="true"`), and `?code=...`-only exchange via `exchangeCodeForSession`. Zero raw tokens in URLs or intents. |
| **High** | Arbitrary URL / intent launch in Android WebView bridge | **Fixed (Code + Android)** | Strict `java.net.URI` allowlist in `MainActivity.openExternalUrl` (exact HTTPS hosts/paths for GitHub Pages, `wa.me/<digits>`, `github.com/Adande017/`), separate locked-down `openOAuthUrl` (Supabase Google authorize only), plus WebView origin check and `CATEGORY_BROWSABLE`. |
| **High** | Hardcoded keystore password (`acharya123`) in GitHub Actions | **Fixed (CI/CD)** | Removed hardcoded password completely; workflow now requires GitHub Encrypted Secrets passed via `env:` and shreds temporary keystore on exit. |
| **Medium** | Email-based staff/owner authorization & client-side owner check | **Fixed (Code + SQL)** | Created UUID-bound `staff_roles`, enforced `auth.users.email_confirmed_at IS NOT NULL` inside `is_inventory_owner()` / `is_inventory_staff()`, and replaced `user.email === SHOP.email` in `src/App.tsx` with `supabase.rpc("is_inventory_owner")`. |
| **Medium** | Community spam, unsolicited DMs, no blocking, weak avatar validation | **Fixed (Code + SQL)** | Enforced accepted-friendship requirement in `start_conversation`, added `user_blocks` + UI controls, declined friend-request 24h cooldown, DB rate-limit triggers on posts/comments/messages/friend requests, 2 MB + magic-byte avatar validation, old avatar deletion, and separate private `staff_documents` bucket. |
| **Medium** | Android `allowBackup="true"` & R8 disabled (`minifyEnabled false`) | **Fixed (Android)** | Disabled backup (`allowBackup="false"` + `data_extraction_rules.xml` + `backup_rules.xml`), enabled R8 `minifyEnabled true` and `shrinkResources true` with Capacitor/JavascriptInterface keep rules. |
| **Medium** | Missing CSP & Referrer-Policy headers | **Fixed (Web)** | Added `Referrer-Policy: strict-origin-when-cross-origin` and scoped meta `Content-Security-Policy` in `index.html`; documented Cloudflare HTTP response header setup for `frame-ancestors 'none'`. |
| **Low** | Vulnerable dev dependencies (`vite`, `source-map-js`) | **Fixed** | Safely upgraded via `npm audit fix` to `vite@8.4.1` and `source-map-js@1.3.0`; `npm audit` and `npm audit --omit=dev` both report `0 vulnerabilities`. |
| **Low** | Public contact email coupled to owner identity | **Fixed (Code + SQL)** | Owner privilege is now checked server-side via UUID-bound `staff_roles` and `is_inventory_owner()` RPC rather than comparing `user.email` against public `SHOP.email`. |

---

## 4. Implementation Overview

1. **Order Protection (`20261206000001`, `submit-order`, `order-page.tsx`, `inventory-page.tsx`):**
   - `place_customer_order` normalizes phone digits, deduplicates retries via partial unique index on `idempotency_key`, enforces configurable hourly phone rate limits from `security_config` (logging violations as hashed identifiers in `security_events`), and writes `status = 'pending'` without touching `inventory_items.quantity_on_hand`.
   - When `VITE_TURNSTILE_SITE_KEY` is configured, `OrderPage` renders Cloudflare Turnstile and posts to `supabase/functions/submit-order`, which verifies the CAPTCHA server-side before calling `place_customer_order(..., p_captcha_verified: true)`.
   - Staff review pending orders in `InventoryPage` and call `confirm_customer_order` (which locks the order and inventory row `FOR UPDATE`, validates sufficient stock, deducts stock, and logs to `inventory_transactions`) or `cancel_customer_order`.

2. **Server-Authoritative Arcade & Vouchers (`20261206000002`, `game-page.tsx`, `inventory-page.tsx`):**
   - Authenticated runs call `record_arcade_run` with a unique `run_nonce` (replay protection), rate limits, and server-side score plausibility caps.
   - `issue_arcade_voucher` locks the user's `arcade_wallets` row `FOR UPDATE`, deducts cost atomically, generates a 72-bit CSPRNG code using `pgcrypto.gen_random_bytes(9)`, stores only `digest(code, 'sha256')` plus masked `code_hint`, and returns the plaintext code once to the user.
   - Staff enter the customer's voucher code in `InventoryPage` (`#staff-vouchers`), invoking `redeem_arcade_voucher`, which hashes the submitted code, locks the matching `active` non-expired voucher `FOR UPDATE`, and atomically marks it `redeemed`.

3. **PKCE Verified Android App Links & WebView Hardening (`MainActivity.java`, `AndroidManifest.xml`, `assetlinks.json`, `App.tsx`, `auth-page.tsx`):**
   - `supabase.ts` uses `flowType: "pkce"`. Native Google sign-in calls `signInWithOAuth({ skipBrowserRedirect: true, redirectTo: APP_LINK_AUTH_CALLBACK_URL })`, keeping `code_verifier` inside the APK WebView storage.
   - `MainActivity.openOAuthUrl` launches ONLY `https://wcsmynjxwfsvnzozsiuq.supabase.co/auth/v1/authorize?provider=google...` in the system browser; `MainActivity.openExternalUrl` strictly enforces ONLY the 3 approved HTTPS destinations.
   - Verified HTTPS App Links intercept `https://adande017.github.io/acharya-dhunro-pasal/auth-callback?code=...`, pass ONLY the one-time `code` (or error) to `App.tsx`, and exchange it via `supabase.auth.exchangeCodeForSession(code)`.

4. **Staff/Owner UUID Auth & Community Anti-Abuse (`20261206000003`, `20261206000004`, `community-page.tsx`):**
   - `staff_roles` binds `user_id uuid PRIMARY KEY` to `'owner'` / `'staff'` and requires `auth.users.email_confirmed_at IS NOT NULL`.
   - `user_blocks` prevents blocked pairs from sending friend requests, starting conversations, or inserting messages. `posts`, `comments`, and `messages` enforce sliding-window rate limits in `BEFORE INSERT` triggers.
   - Avatar uploads validate actual JPEG/PNG/WebP magic bytes and a 2 MB size cap client-side and server-side, cleaning up old avatar files on replacement.

---

## 5. Verification & Test Results

| Test Case | Environment | Status | Details |
|---|---|---|---|
| `npm audit` (all deps) | Local workspace | **PASS** | `found 0 vulnerabilities` |
| `npm audit --omit=dev` (prod deps) | Local workspace | **PASS** | `found 0 vulnerabilities` |
| TypeScript & Vite production build (`npm run build`) | Local workspace | **PASS** | `tsc -b` + `vite v8.4.1` clean build; `dist/.well-known/assetlinks.json` present |
| URL allowlist — approved HTTPS URLs (`isApprovedExternalUrl`) | Automated Node test | **PASS** | 4/4 approved destinations accepted |
| URL allowlist — malicious schemes, spoofing, userinfo, ports, traversal | Automated Node test | **PASS** | 15/15 malicious URLs blocked (`javascript:`, `file:`, `data:`, `intent:`, `http:`, subdomain spoofing, `@`, `:8443`, `..`, `%2e%2e`, malformed `%ZZ`) |
| OAuth authorize URL validator (`isApprovedOAuthAuthorizeUrl`) | Automated Node test | **PASS** | Allows only configured Supabase host + `/auth/v1/authorize` + `provider=google` |
| Avatar file validator (`validateAvatarFile`) | Automated Node test | **PASS** | Accepts genuine JPEG/PNG/WebP; rejects spoofed HTML-as-JPG, SVG, extension mismatch, and >2 MB files |
| Static SQL RLS, `SECURITY DEFINER` `search_path = ''`, append-only check | Automated Node test | **PASS** | All 4 new migrations verified; all 7 original migrations intact |
| `public/.well-known/assetlinks.json` format & SHA-256 fingerprint | Automated Node test | **PASS** | Valid JSON; matches `com.acharya.dhunropasal` & keystore SHA-256 |
| `AndroidManifest.xml` backup & Verified App Links check | Automated Node test | **PASS** | `allowBackup="false"`, extraction/backup rules linked, `autoVerify="true"`, old custom scheme removed |
| Tracked files secret & insecure pattern scan | Automated Node test | **PASS** | 0 hardcoded passwords (`acharya123`), 0 custom auth schemes, 0 `refresh_token=` deep links |
| `index.html` CSP & `Referrer-Policy` check | Automated Node test | **PASS** | Both meta policies present with `object-src 'none'` |
| Android R8 Release Build (`gradlew assembleRelease`) | Local JDK 21 + Android 35 SDK | **PASS** | `minifyEnabled true` + `shrinkResources true` succeeded (`2.12 MB` APK) |
| Live Supabase SQL migration execution, RLS/race-condition/replay/rate-limit DB tests | Supabase Staging / Prod | **MANUAL ACTION REQUIRED** | Local environment has no Supabase DB superuser/CLI credentials; must be run against a Supabase staging/dev database before production rollout (see Section 10). |
| End-to-end Android Verified App Link OAuth on physical device | Android Device + Live Pages | **MANUAL ACTION REQUIRED** | Requires `dist/.well-known/assetlinks.json` to be live over HTTPS on `adande017.github.io` and signed release APK installed on device. |

---

## 6. `npm audit` Results

- Upgraded `vite` to **`8.4.1`** and `source-map-js` to **`1.3.0`** (via `npm audit fix`, no `--force`).
- `npm audit`: **`found 0 vulnerabilities`**
- `npm audit --omit=dev`: **`found 0 vulnerabilities`**

---

## 7. Production Web Build Results

- Command: `npm run build` (`tsc -b && vite build && node scripts/prepare-pages.mjs`)
- Status: **PASS** (exit code `0`, built in `2.87s` with Vite `8.4.1`)
- Key outputs:
  - `dist/index.html` (`2.11 kB`, gzip `0.87 kB`)
  - `dist/assets/index-BBtM65Yx.css` (`93.66 kB`, gzip `17.62 kB`)
  - `dist/assets/inventory-page-CdJJp1XC.js` (`100.88 kB`, gzip `20.05 kB`)
  - `dist/assets/index-BQwbRBSz.js` (`425.63 kB`, gzip `129.31 kB`)
  - `dist/.well-known/assetlinks.json` — verified present
  - `dist/404.html` & `dist/.nojekyll` — verified generated

---

## 8. Android Release Build Results

- Command: `npx cap sync android` followed by `.\gradlew.bat assembleRelease --no-daemon` (JDK 21, Android SDK 35, Gradle 9.7.1)
- Status: **PASS** (`BUILD SUCCESSFUL in 5m 22s`)
- R8 code minification (`:app:minifyReleaseWithR8`) and resource shrinking (`:app:shrinkReleaseRes`) both completed without errors.
- Output artifact: `android/app/build/outputs/apk/release/app-release-unsigned.apk` (**`2.12 MB`**).
- Signing & GitHub Release upload intentionally deferred until you explicitly approve production deployment.

---

## 9. Remaining Security Risks & Considerations

1. **Migrations Not Yet Applied to Live Supabase:** Until the 4 new SQL migrations are applied in Supabase, the live database still runs the legacy `place_customer_order` (which deducts stock immediately) and lacks the server-side arcade/voucher tables and community rate limits.
2. **Existing Release Keystore Password Exposure History:** Prior commits in `.github/workflows/build-apk.yml` contained the keystore password `acharya123` (though the `.jks` file itself was never committed to GitHub — it exists only locally on your machine, and the workflow generated ephemeral keys on CI). Even though the local `.jks` file was not exposed, you should **change the keystore and key passwords** locally (`keytool -storepasswd` / `keytool -keypasswd`) to strong random passwords before base64-encoding it into GitHub Secrets, so upgrade compatibility for existing APK installs is preserved without reusing a previously exposed password!
3. **GitHub Pages HTTP Headers Limitation:** GitHub Pages does not allow custom HTTP response headers, so `frame-ancestors 'none'` cannot be enforced via `<meta http-equiv="Content-Security-Policy">`. Fronting the site with Cloudflare (Section 12) closes clickjacking protection completely.
4. **GitHub Actions Account Billing Lock:** Your GitHub account previously reported a billing lock preventing GitHub Actions runners from starting. Until resolved, signed release APKs can be built locally using the hardened scripts once you approve release.
5. **Turnstile CAPTCHA Optional Until Configured:** Until `VITE_TURNSTILE_SITE_KEY` + `submit-order` Edge Function + `TURNSTILE_SECRET_KEY` are configured, `OrderPage` falls back to direct `place_customer_order` (which is still protected by pending-only state, per-phone hourly rate limits, and idempotency keys, but lacks bot CAPTCHA).

---

## 10. Manual Supabase Dashboard Configuration Steps

Perform these steps in a **Staging** project first (recommended), then in your live Supabase project (`wcsmynjxwfsvnzozsiuq`):

1. **Apply the 4 New Forward-Only SQL Migrations in Order** (Supabase Dashboard -> **SQL Editor**):
   - Run `supabase/migrations/20261206000001_secure_customer_orders.sql`
   - Run `supabase/migrations/20261206000002_secure_arcade_vouchers.sql`
   - Run `supabase/migrations/20261206000003_strengthen_staff_and_owner_auth.sql`
   - Run `supabase/migrations/20261206000004_community_antispam_blocking_storage.sql`
2. **Verify Owner UUID Binding:**
   - In SQL Editor, run: `SELECT * FROM public.staff_roles;`
   - Confirm your owner account's `user_id` is present with `role = 'owner'` and that your `auth.users` row has `email_confirmed_at IS NOT NULL`.
3. **Auth Settings (Authentication -> Providers / URL Configuration):**
   - Enable **Confirm email** under Authentication -> Providers -> Email.
   - Under **Redirect URLs**, add:
     - `https://adande017.github.io/acharya-dhunro-pasal/`
     - `https://adande017.github.io/acharya-dhunro-pasal/auth-callback`
   - Remove the old `com.acharya.dhunropasal://auth-callback` redirect URL once all users have upgraded to the new APK.
4. **Deploy Turnstile Order Edge Function (Optional but Strongly Recommended):**
   - Using Supabase CLI:
     ```bash
     supabase secrets set TURNSTILE_SECRET_KEY="<your-cloudflare-turnstile-secret-key>"
     supabase functions deploy submit-order --no-verify-jwt
     ```
   - *(Once verified working, optionally revoke `anon` execute on `place_customer_order` if you want 100% of orders forced through the Turnstile Edge Function.)*

---

## 11. Manual GitHub Secrets Configuration Steps

1. **Rotate the local keystore password first** (preserves the same signing certificate & SHA-256 fingerprint so existing APK users can upgrade cleanly!):
   ```powershell
   keytool -storepasswd -keystore C:\Users\USER\.android-tools\acharya-release.jks
   keytool -keypasswd -alias acharya -keystore C:\Users\USER\.android-tools\acharya-release.jks
   ```
2. **Base64-encode the keystore** locally (never commit the output):
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Users\USER\.android-tools\acharya-release.jks")) | Set-Clipboard
   ```
3. In GitHub Repository **Settings -> Secrets and variables -> Actions**, add these **Repository Secrets**:
   - `ANDROID_KEYSTORE_BASE64` — Base64 string from step 2
   - `ANDROID_KEYSTORE_PASSWORD` — New strong keystore password
   - `ANDROID_KEY_ALIAS` — `acharya`
   - `ANDROID_KEY_PASSWORD` — New strong key password
4. Under **Variables** (or Secrets), ensure public build values are set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_TURNSTILE_SITE_KEY` *(once Cloudflare Turnstile is created)*

---

## 12. Cloudflare Configuration Requirements

1. **Cloudflare Turnstile (Bot Protection for Orders):**
   - Create a Turnstile widget in the Cloudflare Dashboard for hostnames `adande017.github.io` and `localhost`.
   - Put the **Site Key** in `VITE_TURNSTILE_SITE_KEY` (frontend build env) and the **Secret Key** in Supabase Function Secret `TURNSTILE_SECRET_KEY`.
2. **Optional Reverse Proxy / Custom Domain HTTP Security Headers:**
   - Because GitHub Pages cannot emit custom HTTP headers, configure a Cloudflare Transform Rule (Response Header Modification) if you connect a custom domain:
     - `Content-Security-Policy`: `default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://*.supabase.co https://adande017.github.io; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
     - `Referrer-Policy`: `strict-origin-when-cross-origin`
     - `X-Content-Type-Options`: `nosniff`
     - `Permissions-Policy`: `camera=(self), microphone=(), geolocation=()`

---

## 13. Deployment Instructions (Execute ONLY After Explicit Approval)

1. Apply the 4 SQL migrations in Supabase (Section 10) and verify `staff_roles`, `arcade_reward_catalog`, and `customer_orders.status`.
2. Update Supabase Redirect URLs to include `https://adande017.github.io/acharya-dhunro-pasal/auth-callback`.
3. Push updated source files to `main` and deploy `dist/` (including `dist/.well-known/assetlinks.json`) to `gh-pages`.
4. Verify `https://adande017.github.io/acharya-dhunro-pasal/.well-known/assetlinks.json` returns HTTP 200 with valid JSON (`application/json`).
5. Bump `versionCode` -> `6` and `versionName` -> `"1.5"` in `android/app/build.gradle` (and `APP_DOWNLOAD` in `src/lib/shop.ts`), build & sign `acharya-dhunro-pasal-v1.5.apk` with the rotated keystore password, verify with `apksigner verify --verbose`, and publish to GitHub Release `apk-latest`.
6. Run post-deployment smoke tests:
   - Place a test order -> confirm it lands as `pending` without deducting stock -> confirm/cancel in Staff Inventory.
   - Sign in with Google in Android APK -> verify Verified App Link PKCE sign-in completes cleanly and Back button never hangs.
   - Play a run in Dhunro Inferno -> verify server wallet credits points -> issue voucher -> verify & redeem in Staff Inventory -> verify second redemption fails.
   - Test blocking a user and trying to DM a non-friend in Community.

---

## 14. Rollback Instructions

- **Frontend / GitHub Pages Rollback:** Redeploy previous `gh-pages` commit (`41e8184`) and revert `main` commit (`836e924`).
- **Android APK Rollback:** Re-attach previously verified `acharya-dhunro-pasal-v1.4.apk` to GitHub Release `apk-latest` (the signing certificate remains identical, though downgrading versionCode requires reinstall).
- **Database Rollback (Non-Destructive):**
  - Do **not** drop new tables (`arcade_vouchers`, `arcade_runs`, `staff_roles`, `user_blocks`, `security_events`) to avoid data loss.
  - All new columns on `customer_orders` have safe defaults (`status = 'confirmed'` for historical rows), so existing queries remain backward-compatible.
  - If an emergency rollback of `place_customer_order` or `start_conversation` behavior is needed, re-run only the `CREATE OR REPLACE FUNCTION` definition from `20261114000000_customer_orders.sql` or `20261111000000_community.sql` inside Supabase SQL Editor.
