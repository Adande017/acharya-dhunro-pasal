# AGENTS.md — Acharya Dhunro Pasal

Project instructions and agent engineering setup for **Acharya Dhunro Pasal** (`Adande017/acharya-dhunro-pasal`).

## Project Overview

- **Product:** Acharya Dhunro Pasal — handmade traditional maize Corn Puff Pipes (*Dhungro*) in Kathmandu, Nepal.
- **Live Web App:** `https://adande017.github.io/acharya-dhunro-pasal/` (React 19, TypeScript, Vite 8, Tailwind CSS v4, GitHub Pages).
- **Android App:** Capacitor 7 Android APK (`com.acharya.dhunropasal`) with R8 optimization and Verified HTTPS App Links.
- **Backend:** Supabase PostgreSQL (RLS + `SECURITY DEFINER` RPCs), Supabase Auth (PKCE + Google OAuth), Supabase Storage (`avatars`, `staff_documents`), and Supabase Edge Functions (`submit-order`).

## Engineering Standards

- Run `npm run build` (`tsc -b && vite build && node scripts/prepare-pages.mjs`) before committing frontend changes.
- Run `npm audit` and `npm audit --omit=dev` whenever dependencies change; never run `npm audit fix --force` blindly.
- Never edit or delete previously applied SQL migrations in `supabase/migrations/`. Always create new forward-only timestamped migrations with RLS enabled, `SET search_path = ''` on `SECURITY DEFINER` functions, and least-privilege `GRANT`/`REVOKE`.
- Never trust client-side state for inventory stock, order confirmation, arcade points/vouchers, or staff/owner roles.
- Never hardcode secrets, keystore passwords, or `service_role` keys in tracked files.
- Preserve existing branding, UI/UX, and backward compatibility for live customers and Android APK users.

## Communication & Language

- Always respond in **English** by default, even when the user writes or speaks in Nepali or any other language (unless the user explicitly requests a specific reply in another language).

## Token-saving rules for AI agents

- Do not read `package-lock.json`, `android/` binaries, `public/` images or `supabase/migrations/` unless the task needs them.
- Large files (`game-page.tsx`, `inventory-page.tsx`, `community-page.tsx`, `rider-portal-page.tsx`, `shop-page.tsx`, `styles.css`): grep for the part you need and read only those lines.
- Optional local skills live in `.agents/skills/` (gitignored, not in the repo). Load one only when the task asks for it.
- Marketing context: `.agents/product-marketing.md`.

### Issue tracker

Issues, specs, and tickets are tracked in GitHub Issues for `Adande017/acharya-dhunro-pasal` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical five-role triage vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context domain model using root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.
