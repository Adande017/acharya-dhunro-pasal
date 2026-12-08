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

## Agent skills

This repository has five skill suites installed under `.agents/skills/` (111 skills total):
- **Matt Pocock Engineering & Grilling Skills** (22 skills: 20 engineering skills + `grill-me` + `grilling`)
- **Emil Kowalski Design & Motion Skills** (21 skills: `apple-design`, `emil-design-eng`, `animate`, `animate-expo`, `animation-performance`, `animation-vocabulary`, `ask-emil`, `ask-sonner`, `break-ui`, `choreograph`, `emil-prototype`, `find-animation-opportunities`, `fix-layout-shift`, `gestures`, `improve-animations`, `learn-taste`, `mobile-native`, `pick-ui-library`, `remove-animations`, `review-animations`, `write-swift`)
- **Humanizer (`blader/humanizer` v4.0.0)** (1 skill: `humanizer` — removes AI writing patterns, em-dash overuse, forced triads, and sales puffery)
- **Remotion Video Skills (`remotion-dev/skills`)** (14 skills: `remotion-best-practices`, `remotion-captions`, `remotion-create`, `remotion-docs`, `remotion-elements`, `remotion-interactivity`, `remotion-license`, `remotion-maps`, `remotion-markup`, `remotion-multimedia`, `remotion-render`, `remotion-saas`, `remotion-studio`, `remotion-upgrade`)
- **Corey Haines Marketing Skills (`coreyhaines31/marketingskills`)** (53 skills: `cro`, `seo-audit`, `ai-seo`, `schema`, `copywriting`, `copy-editing`, `product-marketing`, `offers`, `social`, `referrals`, `marketing-psychology`, `marketing-plan`, `community-marketing`, `ab-testing`, etc. — shared context lives in `.agents/product-marketing.md`)

### Issue tracker

Issues, specs, and tickets are tracked in GitHub Issues for `Adande017/acharya-dhunro-pasal` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical five-role triage vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context domain model using root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.
