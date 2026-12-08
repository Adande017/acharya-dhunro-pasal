# Glossary — Acharya Dhunro Pasal

Canonical domain vocabulary for **Acharya Dhunro Pasal**. All specs, tickets, code, and tests should use these terms consistently.

## Shop & Catalog

- **Dhungro (Corn Puff Pipes):** Traditional Nepali puffed maize pipes handmade in Kathmandu by Acharya Dhunro Pasal.
- **Pack (`PackId`):** A sellable product SKU in `inventory_products` / `inventory_items` (default packs: `snack`, `party`, `bulk`).
- **Availability Status:** Public-facing stock tier (`in_stock`, `low_stock`, `unavailable`) exposed via the `inventory_availability` view without leaking exact unit counts to anonymous visitors.

## Ordering & Inventory

- **Pending Order:** A customer order submitted online via `place_customer_order` (or the `submit-order` Turnstile Edge Function) with `status = 'pending'`. Pending orders do **not** deduct stock.
- **Confirmed Order:** A pending order verified by phone and atomically approved by staff via `confirm_customer_order`, which locks and deducts `inventory_items.quantity_on_hand` and writes a row to `inventory_transactions`.
- **Cancelled Order:** A pending order rejected via `cancel_customer_order` without changing inventory stock.
- **Stock Desk:** The staff-only inventory dashboard (`#inventory` / `InventoryPage`) for barcode scanning, product management, pending order confirmation, and arcade voucher redemption.

## Roles & Access Control

- **Owner:** Primary shop administrator bound by immutable `auth.users.id` UUID in `public.staff_roles` (`role = 'owner'`) with confirmed email, verified server-side via `is_inventory_owner()`.
- **Staff:** Approved inventory operator in `public.staff_roles` / confirmed `public.inventory_staff_emails`, verified server-side via `is_inventory_staff()`.

## Dhunro Inferno Arcade

- **Server-Verified Run:** An authenticated game session submitted via `record_arcade_run` with a unique `run_nonce` (replay protection) and server-side score plausibility checks, crediting `public.arcade_wallets`.
- **Guest Practice Mode:** Unauthenticated arcade play persisted only in browser `localStorage`; practice points cannot mint official shop vouchers.
- **Arcade Voucher:** A single-use, expiring, 72-bit CSPRNG reward code issued atomically by `issue_arcade_voucher`, stored only as a SHA-256 hash (`code_hash`) + masked `code_hint`, and redeemed once by staff via `redeem_arcade_voucher`.

## Community

- **Member Profile:** Authenticated community profile in `public.profiles` with a signed 2 MB JPEG/PNG/WebP avatar stored in the `avatars` bucket.
- **Accepted Friendship:** Mutual connection in `public.friendships` (`status = 'accepted'`), required before starting a private conversation (`start_conversation`).
- **User Block:** Directional safety entry in `public.user_blocks` preventing blocked pairs from sending friend requests, starting chats, or messaging.

## Android App & Auth

- **Verified App Link:** HTTPS callback (`https://adande017.github.io/acharya-dhunro-pasal/auth-callback`) verified by Android via `public/.well-known/assetlinks.json` (`android:autoVerify="true"`), returning only a one-time PKCE authorization `code` to the APK.
