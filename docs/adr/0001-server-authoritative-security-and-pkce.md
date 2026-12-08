# ADR-0001: Server-Authoritative Security Boundaries & PKCE Verified App Links

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

Acharya Dhunro Pasal runs a public static frontend on GitHub Pages (`adande017.github.io/acharya-dhunro-pasal/`) and an Android Capacitor APK (`com.acharya.dhunropasal`), both backed directly by Supabase. Client code and local storage are untrusted environments.

## Decision

1. **Database Authority:** All inventory deductions, order confirmations, arcade point balances, single-use voucher issuance/redemption, staff/owner role checks, and community anti-spam rate limits are enforced strictly inside PostgreSQL RLS policies, triggers, and `SECURITY DEFINER` RPCs (`SET search_path = ''`).
2. **Forward-Only Migrations:** Applied files in `supabase/migrations/` are immutable; all schema/policy changes ship as new timestamped forward-only SQL migrations.
3. **PKCE + Verified HTTPS App Links:** Supabase Auth uses `flowType: "pkce"`. Android OAuth uses Verified HTTPS App Links (`assetlinks.json`) returning only a one-time authorization `code` to `MainActivity`, never raw access/refresh tokens via custom URL schemes.
4. **Hardened Android WebView & Release Builds:** `MainActivity.openExternalUrl` enforces a strict HTTPS host/path allowlist, `allowBackup` is `false` with explicit backup/extraction exclusion rules, and release APKs compile with R8 `minifyEnabled true` and `shrinkResources true`.

## Consequences

- Frontend changes cannot bypass stock protection, voucher integrity, or role checks.
- Schema updates require applying new migrations via Supabase SQL Editor or CLI before rolling out dependent frontend code.
- Any Android release signing key change requires updating `public/.well-known/assetlinks.json` with the new SHA-256 certificate fingerprint.
