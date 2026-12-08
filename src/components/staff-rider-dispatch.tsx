import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Bike, CheckCircle2, MapPin, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import { DeliveryQrCard } from "@/components/delivery-qr-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

type RiderRow = Database["public"]["Tables"]["rider_profiles"]["Row"];
type RiderAppRow = Database["public"]["Tables"]["rider_applications"]["Row"];
type AlertRow = Database["public"]["Tables"]["rider_safety_alerts"]["Row"];
type ProofRow = Database["public"]["Tables"]["delivery_verification_proofs"]["Row"];
type OrderRow = Database["public"]["Tables"]["customer_orders"]["Row"];

function formatSec(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return "—";
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export function StaffRiderDispatchSection({
  confirmedOrders,
  onDispatched,
}: {
  confirmedOrders: OrderRow[];
  onDispatched: () => Promise<void>;
}) {
  const [riders, setRiders] = useState<RiderRow[]>([]);
  const [applications, setApplications] = useState<RiderAppRow[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [proofs, setProofs] = useState<ProofRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  // Approve Rider form
  const [riderEmail, setRiderEmail] = useState("");
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [approving, setApproving] = useState(false);

  // Assign Delivery form
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [selectedRiderId, setSelectedRiderId] = useState("");
  const [dispatchNotes, setDispatchNotes] = useState("");
  const [regenQr, setRegenQr] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [generatedQr, setGeneratedQr] = useState<{
    orderId: string;
    payload: string;
    token: string;
  } | null>(null);

  const loadDispatch = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [ridersRes, appsRes, alertsRes, proofsRes] = await Promise.all([
        supabase.from("rider_profiles").select("*").order("on_duty", { ascending: false }).order("full_name"),
        supabase
          .from("rider_applications")
          .select("*")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("rider_safety_alerts")
          .select("*")
          .in("status", ["open", "acknowledged"])
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("delivery_verification_proofs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(15),
      ]);
      if (!ridersRes.error && ridersRes.data) setRiders(ridersRes.data);
      if (!appsRes.error && appsRes.data) setApplications(appsRes.data);
      if (!alertsRes.error && alertsRes.data) setAlerts(alertsRes.data);
      if (!proofsRes.error && proofsRes.data) setProofs(proofsRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDispatch();
  }, [loadDispatch]);

  async function handleApproveRider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setApproving(true);
    setNotice("");
    try {
      const { data, error } = await supabase.rpc("approve_rider_by_email", {
        p_email: riderEmail.trim(),
        p_full_name: riderName.trim(),
        p_phone: riderPhone.trim(),
        p_vehicle_type: "motorbike",
        p_vehicle_plate: vehiclePlate.trim(),
      });
      if (error || !data) throw error ?? new Error("Could not approve rider.");
      setNotice(`Approved rider ${data.full_name} (${data.phone}). They can now sign in to the Rider App.`);
      setRiderEmail("");
      setRiderName("");
      setRiderPhone("");
      setVehiclePlate("");
      await loadDispatch();
    } catch (err: unknown) {
      setNotice(`Rider approval failed: ${messageOf(err)}`);
    } finally {
      setApproving(false);
    }
  }

  async function handleAssignOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selectedOrderId || !selectedRiderId) return;
    setAssigning(true);
    setNotice("");
    setGeneratedQr(null);
    try {
      const { data, error } = await supabase.rpc("assign_order_to_rider", {
        p_order_id: selectedOrderId,
        p_rider_user_id: selectedRiderId,
        p_notes: dispatchNotes.trim(),
        p_regenerate_qr: regenQr,
      });
      if (error || !data) throw error ?? new Error("Could not assign delivery.");
      setNotice(
        `Order ${selectedOrderId.slice(0, 8)} assigned to rider. Compulsory QR hint: ${data.handoff_code_hint}.`,
      );
      if (data.delivery_qr_payload && data.delivery_qr_token) {
        setGeneratedQr({
          orderId: data.order_id,
          payload: data.delivery_qr_payload,
          token: data.delivery_qr_token,
        });
      }
      setSelectedOrderId("");
      setDispatchNotes("");
      setRegenQr(false);
      await Promise.all([loadDispatch(), onDispatched()]);
    } catch (err: unknown) {
      setNotice(`Dispatch failed: ${messageOf(err)}`);
    } finally {
      setAssigning(false);
    }
  }

  async function handleReviewApplication(appId: string, approve: boolean) {
    if (!supabase) return;
    const { error } = await supabase.rpc("review_rider_application", {
      p_application_id: appId,
      p_approve: approve,
      p_review_note: approve ? "Approved by shop dispatch" : "Application declined",
    });
    if (error) {
      setNotice(`Application review failed: ${messageOf(error)}`);
      return;
    }
    setNotice(approve ? "Rider account approved and activated!" : "Rider application declined.");
    await loadDispatch();
  }

  async function handleResolveAlert(alertId: string, status: "acknowledged" | "resolved") {
    if (!supabase) return;
    const { error } = await supabase.rpc("resolve_rider_safety_alert", {
      p_alert_id: alertId,
      p_status: status,
    });
    if (error) {
      setNotice(`Alert update failed: ${messageOf(error)}`);
      return;
    }
    setNotice(`Safety alert marked ${status}.`);
    await loadDispatch();
  }

  const activeRiders = riders.filter((r) => r.active);
  const assignableOrders = confirmedOrders.filter(
    (o) => o.status === "confirmed" && o.delivery_status !== "delivered",
  );

  return (
    <section
      id="staff-riders"
      className="scroll-mt-24 space-y-6 rounded-3xl border border-border/70 bg-surface p-5 shadow-[var(--shadow-border)] sm:p-6"
      data-print-hide
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-muted uppercase">
            Rider Safety &amp; QR Dispatch
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold">
            Riders, Live Safety Alerts &amp; Double-Verified Proofs
          </h2>
          <p className="mt-1 text-sm text-muted">
            Approve riders, dispatch confirmed orders, monitor crash/SOS alerts, and audit signed customer proofs.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadDispatch()} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} />
          Refresh dispatch
        </Button>
      </div>

      {notice && (
        <p className="rounded-xl border border-border bg-bg px-4 py-3 text-sm" role="status">
          {notice}
        </p>
      )}

      {/* Open Rider Safety / Crash / SOS Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-950">
          <p className="flex items-center gap-2 text-sm font-bold text-rose-800">
            <AlertTriangle className="size-4" />
            Active Rider Safety Alerts ({alerts.length})
          </p>
          {alerts.map((alert) => {
            const rider = riders.find((r) => r.user_id === alert.rider_id);
            return (
              <div key={alert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-xs shadow-xs">
                <div className="space-y-0.5">
                  <p className="font-bold uppercase text-rose-700">
                    {alert.alert_type.replace("_", " ")} · {rider?.full_name ?? "Rider"} ({rider?.phone ?? "—"})
                  </p>
                  <p className="text-fg">{alert.message || "Emergency safety alert received."}</p>
                  <p className="text-muted">
                    {alert.g_force ? `Impact: ${alert.g_force.toFixed(2)}G · ` : ""}
                    {alert.battery_pct !== null ? `Battery: ${alert.battery_pct}% · ` : ""}
                    {new Date(alert.created_at).toLocaleString()}
                  </p>
                  {alert.lat !== null && alert.lng !== null && (
                    <a
                      href={`https://maps.google.com/?q=${alert.lat},${alert.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary underline"
                    >
                      <MapPin className="size-3" />
                      Open GPS ({alert.lat.toFixed(5)}, {alert.lng.toFixed(5)})
                    </a>
                  )}
                </div>
                <div className="flex gap-2">
                  {alert.status === "open" && (
                    <Button type="button" size="sm" variant="outline" onClick={() => void handleResolveAlert(alert.id, "acknowledged")}>
                      Acknowledge
                    </Button>
                  )}
                  <Button type="button" size="sm" onClick={() => void handleResolveAlert(alert.id, "resolved")}>
                    Mark Safe / Resolved
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {applications.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="text-sm font-bold">Pending Rider Account Applications ({applications.length})</p>
          {applications.map((app) => (
            <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-xs shadow-xs">
              <div>
                <p className="font-bold text-fg">
                  {app.full_name} · {app.phone} ({app.email})
                </p>
                <p className="text-muted">
                  Vehicle: {app.vehicle_type} {app.vehicle_plate ? `(${app.vehicle_plate})` : ""} ·
                  Emergency: {app.emergency_contact_name} ({app.emergency_contact_phone})
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={() => void handleReviewApplication(app.id, true)}>
                  Approve Rider
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void handleReviewApplication(app.id, false)}>
                  Decline
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Dispatch Confirmed Order to Rider */}
        <form onSubmit={(e) => void handleAssignOrder(e)} className="space-y-3 rounded-2xl bg-bg p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Bike className="size-4 text-primary" />
            Assign confirmed order to rider
          </p>
          <div className="space-y-1">
            <Label htmlFor="dispatch-order" className="text-xs">Confirmed Order</Label>
            <select
              id="dispatch-order"
              value={selectedOrderId}
              onChange={(e) => setSelectedOrderId(e.target.value)}
              required
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg"
            >
              <option value="">Choose confirmed order…</option>
              {assignableOrders.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.customer_name} · {order.quantity}× {order.product_id} ({order.delivery_status ?? "unassigned"})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dispatch-rider" className="text-xs">Approved Rider</Label>
            <select
              id="dispatch-rider"
              value={selectedRiderId}
              onChange={(e) => setSelectedRiderId(e.target.value)}
              required
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg"
            >
              <option value="">Choose active rider…</option>
              {activeRiders.map((r) => (
                <option key={r.user_id} value={r.user_id}>
                  {r.full_name} ({r.on_duty ? "ON DUTY" : "Off duty"} · {r.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dispatch-note" className="text-xs">Dispatch note (optional)</Label>
            <Input
              id="dispatch-note"
              value={dispatchNotes}
              onChange={(e) => setDispatchNotes(e.target.value)}
              placeholder="Landmark, call before gate, etc."
              maxLength={300}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={regenQr}
              onChange={(e) => setRegenQr(e.target.checked)}
              className="size-4 accent-primary"
            />
            Generate a fresh QR code to send to customer (for phone/WhatsApp orders)
          </label>

          <Button type="submit" className="w-full" disabled={assigning || !selectedOrderId || !selectedRiderId}>
            {assigning ? "Dispatching…" : "Assign Order to Rider"}
          </Button>

          {generatedQr && (
            <DeliveryQrCard
              payload={generatedQr.payload}
              secretCode={generatedQr.token}
              orderId={generatedQr.orderId}
            />
          )}
        </form>

        {/* Approve Rider by Email */}
        <form onSubmit={(e) => void handleApproveRider(e)} className="space-y-3 rounded-2xl bg-bg p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <UserPlus className="size-4 text-primary" />
            Approve delivery rider account
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="new-rider-email" className="text-xs">Rider Account Email</Label>
              <Input
                id="new-rider-email"
                type="email"
                value={riderEmail}
                onChange={(e) => setRiderEmail(e.target.value)}
                placeholder="rider@example.com"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-rider-name" className="text-xs">Full Name</Label>
              <Input
                id="new-rider-name"
                value={riderName}
                onChange={(e) => setRiderName(e.target.value)}
                placeholder="Rider full name"
                required
              />
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="new-rider-phone" className="text-xs">Phone</Label>
              <Input
                id="new-rider-phone"
                type="tel"
                value={riderPhone}
                onChange={(e) => setRiderPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-rider-plate" className="text-xs">Vehicle Plate (optional)</Label>
              <Input
                id="new-rider-plate"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="Ba 99 Pa 1234"
              />
            </div>
          </div>
          <Button type="submit" variant="outline" className="w-full" disabled={approving}>
            {approving ? "Approving…" : "Approve Rider"}
          </Button>

          {activeRiders.length > 0 && (
            <div className="space-y-1.5 border-t border-border pt-3">
              <p className="text-xs font-semibold text-muted">Active Riders ({activeRiders.length})</p>
              {activeRiders.map((r) => (
                <div key={r.user_id} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold">
                      {r.full_name} {r.on_duty ? "· ON DUTY" : "· Off duty"}
                    </p>
                    <p className="text-muted">
                      {r.phone}
                      {r.last_speed_kmh !== null ? ` · ${r.last_speed_kmh.toFixed(0)} km/h` : ""}
                      {r.last_battery_pct !== null ? ` · ${r.last_battery_pct}% bat` : ""}
                      {` · Avg accept: ${formatSec(r.avg_accept_sec)} · Avg drop: ${formatSec(r.avg_delivery_sec)}`}
                    </p>
                  </div>
                  {r.last_lat !== null && r.last_lng !== null && (
                    <a
                      href={`https://maps.google.com/?q=${r.last_lat},${r.last_lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-primary underline"
                    >
                      GPS ↗
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Immutable Double-Verified Delivery Proofs */}
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 text-emerald-700" />
          Recent Double-Verified Delivery Proofs ({proofs.length})
        </p>
        {proofs.length === 0 ? (
          <p className="rounded-2xl bg-bg p-4 text-xs text-muted">
            No completed double-verified deliveries yet. Proofs appear here once riders complete QR + Customer Agreement + Photo verification.
          </p>
        ) : (
          <div className="space-y-2">
            {proofs.map((proof) => (
              <article key={proof.id} className="rounded-2xl bg-bg p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 className="size-3.5" />
                    Agreed &amp; Signed by {proof.customer_name_confirmed}
                  </span>
                  <span className="text-muted">{new Date(proof.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-muted">
                  Order: <span className="font-mono">{proof.order_id.slice(0, 8)}</span> · GPS:{" "}
                  <a
                    href={`https://maps.google.com/?q=${proof.delivery_lat},${proof.delivery_lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary underline"
                  >
                    {proof.delivery_lat.toFixed(5)}, {proof.delivery_lng.toFixed(5)}
                  </a>
                </p>
                <p className="mt-1 break-all font-mono text-[11px] text-muted">
                  SHA-256 Digest: {proof.proof_digest_sha256}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
