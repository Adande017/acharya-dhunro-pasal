# Dhungro Rider System — Pages, Accounts Database & Response-Time Documentation

**Applies to:**
- **Standalone Rider App:** `dhunro-rider-app/` (Web & Android APK, `com.acharya.dhunrorider`)
- **Main Shop App:** `acharya-dhunro-pasal-main/` (`#rider` Rider Portal, Order Receipt QR, Staff Dispatch Desk)
- **Shared Backend:** Supabase PostgreSQL (`supabase/migrations/20261208000001_rider_safety_and_qr_verification.sql` & `20261208000002_rider_accounts_and_response_times.sql`)

---

## 1. Dedicated Rider Pages & Flows

### A. Main Shop Website — Rider Portal Page (`#rider`)
- **Component:** `acharya-dhunro-pasal-main/src/components/rider-portal-page.tsx`
- **Entry Point:** Shop Menu → **Rider Portal & SLAs** (`#rider`)
- **Capabilities:**
  1. Explains rider safety sensor protection, compulsory 4-part customer QR verification, and documented response-time SLAs.
  2. Allows signed-in users to submit a **Rider Account Application** (`submit_rider_application`) with vehicle details and compulsory emergency contact info.
  3. Shows live application status (`pending` / `approved` / `rejected`) or approved rider scorecard (`total_deliveries`, `avg_accept_sec`, `avg_delivery_sec`).

### B. Standalone Rider App (`dhunro-rider-app/`)
1. **Rider Auth (`src/components/rider-auth.tsx`):** Sign in or create a new rider auth account (requires confirmed email).
2. **Rider Account Registration (`src/components/rider-application-form.tsx`):** Shown automatically to confirmed accounts not yet approved as riders. Captures full name, phone, vehicle type/plate, license reference, and compulsory emergency contact.
3. **Compulsory Safety Sensor Consent Gate (`src/components/rider-consent-gate.tsx`):** Shown before going on duty. Requests runtime permissions for GPS, Camera, Accelerometer/Gyroscope, and Battery/Wake Lock, and records signed consent in `rider_sensor_consents`.
4. **Deliveries Tab (`src/App.tsx`):**
   - **Accept Delivery** (`accept_delivery_assignment`) — records exact dispatch-to-accept response time (`accept_response_sec`).
   - **Shop Pickup Proof** (`mark_delivery_picked_up`) — requires live GPS + sealed-pack pickup photo (`pickup_response_sec`).
   - **Compulsory Double Verification** (`src/components/double-verification-modal.tsx`) — enforces all 4 checks atomically before completion:
     1. Live camera scan of customer's `ADP-DELIVER:<order_id>:<token>` QR code (`verify_delivery_qr_code`, 5-attempt brute-force lockout).
     2. Bilingual (English + Nepali) Customer Delivery Agreement checkbox + confirmed name + on-screen touch signature (`signature-pad.tsx`, SHA-256 hashed).
     3. Live handoff proof photo (`photo-proof-capture.tsx`, compressed ≤2 MB, SHA-256 hashed).
     4. Live GPS coordinates → sealed into immutable `delivery_verification_proofs` with server-computed SHA-256 proof digest (`complete_delivery_double_verified`).
5. **Safety Cockpit Tab (`src/components/safety-cockpit.tsx`):** Live speed, G-force, gyroscope rotation, tilt, battery, network, 15s crash countdown auto-SOS modal, manual SOS panic button, and 1-tap calls (Shop Dispatch, Police `100`, Ambulance `102`).
6. **Proof Log Tab (`src/App.tsx`):** Immutable history of completed double-verified deliveries and their SHA-256 digests.
7. **Account & SLA Tab (`src/components/rider-account-page.tsx`):** Full rider account profile, consent record, personal response-time scorecard, SLA standards table, and recent API/QR verification latencies.

### C. Staff Dispatch & Safety Desk (`#inventory` → `#staff-riders`)
- **Component:** `acharya-dhunro-pasal-main/src/components/staff-rider-dispatch.tsx`
- Approve/decline pending `rider_applications`, approve riders directly by email, assign confirmed orders to active riders (with optional fresh QR generation for phone/WhatsApp orders), acknowledge/resolve live SOS/crash alerts (auto-recording emergency response times), and inspect immutable delivery proofs.

---

## 2. Rider Accounts & Safety Database Schema

```mermaid
erDiagram
    AUTH_USERS ||--o| RIDER_APPLICATIONS : applies
    AUTH_USERS ||--o| RIDER_PROFILES : "approved rider"
    RIDER_PROFILES ||--o{ RIDER_SENSOR_CONSENTS : signs
    RIDER_PROFILES ||--o{ DELIVERY_ASSIGNMENTS : assigned
    CUSTOMER_ORDERS ||--o{ DELIVERY_ASSIGNMENTS : dispatched
    DELIVERY_ASSIGNMENTS ||--o| DELIVERY_VERIFICATION_PROOFS : "sealed proof (append-only)"
    RIDER_PROFILES ||--o{ RIDER_TELEMETRY : heartbeats
    RIDER_PROFILES ||--o{ RIDER_SAFETY_ALERTS : "crash / SOS"
    RIDER_PROFILES ||--o{ RIDER_RESPONSE_LOGS : "API latency"
```

### Table Reference & RLS Policy Summary

| Table | Purpose | Key Columns | RLS & Mutation Policy |
| :--- | :--- | :--- | :--- |
| `public.rider_applications` | Self-service rider account sign-up applications | `id`, `user_id (UNIQUE)`, `email`, `full_name`, `phone`, `vehicle_type`, `vehicle_plate`, `license_ref`, `emergency_contact_name`, `emergency_contact_phone`, `status (pending\|approved\|rejected)`, `reviewed_by`, `reviewed_at` | `SELECT`: applicant (`user_id = auth.uid()`) or staff. Writes ONLY via `submit_rider_application` / `review_rider_application` RPCs. |
| `public.rider_profiles` | Active approved rider accounts & live status | `user_id (PK -> auth.users)`, `full_name`, `phone`, `vehicle_type`, `vehicle_plate`, `license_ref`, `emergency_contact_*`, `active`, `on_duty`, `total_deliveries`, `avg_accept_sec`, `avg_delivery_sec`, `last_lat/lng/speed_kmh/battery_pct/telemetry_at` | `SELECT`: own rider or staff. Direct writes revoked; mutated only via `SECURITY DEFINER` RPCs and triggers. |
| `public.rider_sensor_consents` | Append-only audit log of rider sensor consent | `id`, `rider_id`, `consent_version`, `gps_granted`, `motion_granted`, `camera_granted`, `battery_granted`, `device_info`, `agreed_at` | `SELECT`: own rider or staff. Insert only via `register_rider_sensor_consent`. |
| `public.delivery_assignments` | Order dispatch, QR hash & delivery stage timings | `id`, `order_id`, `rider_id`, `status`, `handoff_token_hash`, `handoff_code_hint`, `failed_qr_attempts`, `accepted_at`, `accept_response_sec`, `picked_up_at`, `pickup_response_sec`, `delivered_at`, `delivery_duration_sec`, `total_fulfillment_sec` | `SELECT`: assigned rider or staff. Unique active assignment per `order_id`. |
| `public.delivery_verification_proofs` | **Immutable** 4-part double verification ledger | `id`, `assignment_id (UNIQUE)`, `order_id (UNIQUE)`, `rider_id`, `qr_verified (true)`, `customer_agreed (true)`, `customer_agreement_version/text`, `customer_name_confirmed`, `customer_signature_path/sha256`, `delivery_photo_path/sha256`, `delivery_lat/lng/accuracy_m`, `proof_digest_sha256` | **Append-only.** `SELECT`: rider or staff. No `UPDATE` or `DELETE` grants exist for any non-superuser role. |
| `public.rider_telemetry` | Periodic 15s safety sensor snapshots | `id`, `rider_id`, `assignment_id`, `lat`, `lng`, `accuracy_m`, `speed_kmh`, `heading_deg`, `peak_g_force`, `gyro_peak_dps`, `battery_pct`, `is_charging`, `network_type`, `recorded_at` | `SELECT`: own rider or staff. Insert only via `record_rider_telemetry`. |
| `public.rider_safety_alerts` | Crash, fall, manual SOS & low-battery alerts | `id`, `rider_id`, `assignment_id`, `alert_type`, `severity`, `lat`, `lng`, `speed_kmh`, `g_force`, `battery_pct`, `status`, `acknowledged_by/at`, `ack_response_sec`, `resolved_by/at`, `resolve_response_sec` | `SELECT`: own rider or staff. Created via `trigger_rider_safety_alert`, updated via `resolve_rider_safety_alert`. |
| `public.rider_response_logs` | Operational API / QR / upload latency logs | `id`, `rider_id`, `assignment_id`, `operation_name`, `latency_ms`, `success`, `recorded_at` | `SELECT`: own rider or staff. Insert via `record_rider_response_metric`. |

### Private Storage Bucket (`storage.buckets.id = 'delivery_proofs'`)
- `public = false`, `file_size_limit = 2097152` (2 MB), `allowed_mime_types = ['image/jpeg', 'image/png', 'image/webp']`.
- Path pattern enforced by RLS: `<rider_uuid>/<assignment_uuid>/(pickup|delivery|signature)-<uuid>.(jpg|jpeg|png|webp)`.
- Only approved riders can upload to their own `<rider_uuid>/...` prefix; only the rider and shop staff can read signed URLs.

### Server-Side `SECURITY DEFINER` RPC Inventory
All RPCs enforce `SET search_path = ''`, explicit `REVOKE ALL` from `public`/`anon`, and row locking (`FOR UPDATE`):
- `is_approved_rider()` → checks active `rider_profiles` + confirmed `auth.users.email_confirmed_at IS NOT NULL`.
- `submit_rider_application(...)` / `review_rider_application(p_application_id, p_approve, p_review_note)` / `approve_rider_by_email(...)`.
- `register_rider_sensor_consent(...)` → blocks going on duty unless `gps_granted = true` and `camera_granted = true`.
- `assign_order_to_rider(p_order_id, p_rider_user_id, p_notes, p_regenerate_qr)`.
- `accept_delivery_assignment(p_assignment_id)` → computes `accept_response_sec`.
- `mark_delivery_picked_up(p_assignment_id, p_pickup_photo_path, p_lat, p_lng)` → computes `pickup_response_sec`.
- `verify_delivery_qr_code(p_assignment_id, p_scanned_qr_payload)` → verifies SHA-256 token and persists `failed_qr_attempts` (locks at 5 failures).
- `complete_delivery_double_verified(...)` → enforces all 4 proofs atomically, seals `delivery_verification_proofs`, and fires trigger `delivery_proofs_compute_response_times`.
- `record_rider_telemetry(...)` / `trigger_rider_safety_alert(...)` / `resolve_rider_safety_alert(...)` / `record_rider_response_metric(...)`.

---

## 3. Response-Time SLAs, Formulas & Monitoring Reference

Every rider delivery stage and safety event is measured **server-side** using PostgreSQL `now()` timestamps so client clock skew cannot falsify response times.

| Category | Metric | Formula (Server-Side) | Target SLA | Warning Threshold | DB Column / Table |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dispatch** | Dispatch → Rider Accept | `accepted_at - created_at` | **≤ 60 sec** | `> 120 sec` | `delivery_assignments.accept_response_sec` |
| **Dispatch** | Accept → Shop Pickup | `picked_up_at - accepted_at` | **≤ 15 min** (900s) | `> 25 min` (1500s) | `delivery_assignments.pickup_response_sec` |
| **Delivery** | Pickup → Double-Verified Drop | `delivered_at - picked_up_at` | **≤ 35 min** (2100s) | `> 50 min` (3000s) | `delivery_assignments.delivery_duration_sec` |
| **Delivery** | Total End-to-End Fulfillment | `delivered_at - created_at` | **≤ 50 min** (3000s) | `> 70 min` (4200s) | `delivery_assignments.total_fulfillment_sec` |
| **Safety** | Crash / Impact Auto-SOS Countdown | Client countdown after `> 3.2G` or `> 2.2G & > 220°/s` | **15 sec** | Auto-dispatches at `0s` | `rider_safety_alerts (crash_detected)` |
| **Safety** | Emergency Alert → Dispatch Ack | `acknowledged_at - created_at` | **≤ 60 sec** | `> 120 sec` | `rider_safety_alerts.ack_response_sec` |
| **Safety** | Emergency Alert → Resolution | `resolved_at - created_at` | **≤ 15 min** | `> 30 min` | `rider_safety_alerts.resolve_response_sec` |
| **Telemetry** | Safety Sensor Heartbeat Interval | Periodic push while `on_duty = true` | **Every 15 sec** | `> 60 sec` since `last_telemetry_at` | `rider_telemetry` / `rider_profiles.last_telemetry_at` |
| **API / App** | Customer QR Verify RPC | `performance.now()` round-trip | **≤ 800 ms** | `> 2,000 ms` | `rider_response_logs (qr_verify)` |
| **API / App** | Proof Signature + Photo Upload | Storage upload round-trip (≤2 MB) | **≤ 3,500 ms** | `> 8,000 ms` | `rider_response_logs (proof_upload)` |
| **API / App** | Double-Verification Seal RPC | Full atomic verification commit | **≤ 1,500 ms** | `> 4,000 ms` | `rider_response_logs (delivery_seal)` |

### Useful Audit Queries (Supabase SQL Editor)

**1. Rider Response-Time Leaderboard & SLA Compliance:**
```sql
select
  rp.full_name,
  rp.phone,
  rp.total_deliveries,
  rp.avg_accept_sec,
  rp.avg_delivery_sec,
  count(da.id) filter (where da.accept_response_sec <= 60) as accept_within_sla,
  count(da.id) filter (where da.delivery_duration_sec <= 2100) as delivery_within_sla
from public.rider_profiles rp
left join public.delivery_assignments da
  on da.rider_id = rp.user_id and da.status = 'delivered'
group by rp.user_id
order by rp.total_deliveries desc;
```

**2. Emergency SOS / Crash Alert Dispatch Response Audit:**
```sql
select
  a.created_at,
  rp.full_name as rider_name,
  a.alert_type,
  a.severity,
  a.status,
  a.ack_response_sec,
  a.resolve_response_sec
from public.rider_safety_alerts a
join public.rider_profiles rp on rp.user_id = a.rider_id
order by a.created_at desc
limit 50;
```

**3. Operational QR & Proof Latency Percentiles (P50 / P95):**
```sql
select
  operation_name,
  count(*) as samples,
  round(percentile_cont(0.50) within group (order by latency_ms)) as p50_ms,
  round(percentile_cont(0.95) within group (order by latency_ms)) as p95_ms
from public.rider_response_logs
where recorded_at >= now() - interval '7 days'
group by operation_name
order by operation_name;
```
