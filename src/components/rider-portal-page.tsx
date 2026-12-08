import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Activity,
  ArrowLeft,
  Bike,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  LogOut,
  MailCheck,
  Phone,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Timer,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Database } from "@/lib/database.types";
import { SHOP, telHref } from "@/lib/shop";
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from "@/lib/supabase";

type RiderProfileRow = Database["public"]["Tables"]["rider_profiles"]["Row"];
type RiderAppRow = Database["public"]["Tables"]["rider_applications"]["Row"];

type VehicleType = "motorbike" | "scooter" | "bicycle" | "van" | "on_foot";
type AuthPanelMode = "register" | "signin" | "forgot";

interface RiderDraft {
  email: string;
  fullName: string;
  phone: string;
  vehicleType: VehicleType;
  vehiclePlate: string;
  licenseRef: string;
  emergencyName: string;
  emergencyPhone: string;
  consentSensors: boolean;
  consentDoubleVerify: boolean;
}

const DRAFT_STORAGE_KEY = "adp_rider_reg_draft_v1";
const MOTORIZED_VEHICLES: ReadonlySet<string> = new Set(["motorbike", "scooter", "van"]);

const RESPONSE_TIME_SLAS = [
  {
    stage: "Dispatch -> Rider Accept",
    target: "≤ 60 sec",
    warn: "> 120 sec",
    trackedIn: "delivery_assignments.accept_response_sec",
  },
  {
    stage: "Accept -> Shop Pickup (Photo + GPS)",
    target: "≤ 15 min",
    warn: "> 25 min",
    trackedIn: "delivery_assignments.pickup_response_sec",
  },
  {
    stage: "Pickup -> Double-Verified Delivery",
    target: "≤ 35 min",
    warn: "> 50 min",
    trackedIn: "delivery_assignments.delivery_duration_sec",
  },
  {
    stage: "Crash / Fall (>3.2G) Auto-SOS Countdown",
    target: "15 sec",
    warn: "Auto-sends at 0s",
    trackedIn: "rider_safety_alerts (crash_detected)",
  },
  {
    stage: "Dispatch SOS Acknowledgment",
    target: "≤ 60 sec",
    warn: "> 120 sec",
    trackedIn: "rider_safety_alerts.ack_response_sec",
  },
  {
    stage: "Safety Telemetry Heartbeat",
    target: "Every 15 sec",
    warn: "> 60 sec stale",
    trackedIn: "rider_telemetry + rider_profiles.last_telemetry_at",
  },
  {
    stage: "Customer QR Verification RPC",
    target: "≤ 800 ms",
    warn: "> 2,000 ms",
    trackedIn: "rider_response_logs (qr_verify)",
  },
] as const;

function formatSec(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return "—";
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

function phoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("977") && digits.length >= 13) return digits.slice(3);
  if (digits.startsWith("0") && digits.length >= 10) return digits.slice(1);
  return digits;
}

function validateRiderFields(input: {
  fullName: string;
  phone: string;
  vehicleType: string;
  vehiclePlate: string;
  licenseRef: string;
  emergencyName: string;
  emergencyPhone: string;
  consentSensors: boolean;
  consentDoubleVerify: boolean;
}): string | null {
  if (input.fullName.trim().length < 2) {
    return "Please enter your full name (at least 2 characters).";
  }
  const riderNum = phoneDigits(input.phone);
  if (riderNum.length < 9 || riderNum.length > 15) {
    return "Enter a valid mobile phone number (e.g. 98XXXXXXXX).";
  }
  if (MOTORIZED_VEHICLES.has(input.vehicleType)) {
    if (input.vehiclePlate.trim().length < 4) {
      return "Vehicle plate number is required for motorbike, scooter, or van riders (e.g. Ba 99 Pa 1234).";
    }
    if (input.licenseRef.trim().length < 4) {
      return "Driving license / ID reference is required for motorized delivery vehicles.";
    }
  }
  if (input.emergencyName.trim().length < 2) {
    return "Emergency contact name is compulsory for rider safety.";
  }
  const emergencyNum = phoneDigits(input.emergencyPhone);
  if (emergencyNum.length < 9 || emergencyNum.length > 15) {
    return "Enter a valid emergency contact phone number (e.g. 98XXXXXXXX).";
  }
  if (emergencyNum === riderNum) {
    return "Emergency contact phone must be a family member or guardian — it cannot be your own phone number.";
  }
  if (!input.consentSensors) {
    return "You must agree to on-duty safety sensor protection (GPS, crash/fall auto-SOS) to register as a rider.";
  }
  if (!input.consentDoubleVerify) {
    return "You must agree to compulsory 4-part customer double verification (QR + signature + photo + GPS).";
  }
  return null;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    const lower = error.message.toLowerCase();
    if (lower.includes("invalid login credentials")) {
      return "Email and password don’t match. Double-check them or reset your password.";
    }
    if (lower.includes("email not confirmed")) {
      return "Please confirm your email using the verification link we sent before signing in.";
    }
    if (lower.includes("already registered")) {
      return "An account already exists for this email. Switch to 'Rider Sign In' to continue your registration.";
    }
    return error.message;
  }
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

function readDraft(): RiderDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RiderDraft>;
    if (!parsed || typeof parsed.email !== "string") return null;
    return {
      email: parsed.email,
      fullName: parsed.fullName ?? "",
      phone: parsed.phone ?? "",
      vehicleType: (parsed.vehicleType as VehicleType) ?? "motorbike",
      vehiclePlate: parsed.vehiclePlate ?? "",
      licenseRef: parsed.licenseRef ?? "",
      emergencyName: parsed.emergencyName ?? "",
      emergencyPhone: parsed.emergencyPhone ?? "",
      consentSensors: Boolean(parsed.consentSensors),
      consentDoubleVerify: Boolean(parsed.consentDoubleVerify),
    };
  } catch {
    return null;
  }
}

function writeDraft(draft: RiderDraft | null) {
  try {
    if (!draft) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function riderRedirectUrl(): string {
  const base = getAuthRedirectUrl();
  return base.includes("#") ? base : `${base}#rider`;
}

export function RiderPortalPage({
  user,
  onHome,
  onSignOut,
}: {
  user: User | null;
  onHome: () => void;
  onSignOut?: () => void;
}) {
  const [profile, setProfile] = useState<RiderProfileRow | null>(null);
  const [application, setApplication] = useState<RiderAppRow | null>(null);
  const [loading, setLoading] = useState(false);

  // Auth panel state (when signed out)
  const [authMode, setAuthMode] = useState<AuthPanelMode>("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [awaitingEmailConfirm, setAwaitingEmailConfirm] = useState<string | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);

  // Rider registration fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("motorbike");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [licenseRef, setLicenseRef] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [consentSensors, setConsentSensors] = useState(false);
  const [consentDoubleVerify, setConsentDoubleVerify] = useState(false);
  const [editingPending, setEditingPending] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const loadStatus = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    try {
      const [profileRes, appRes] = await Promise.all([
        supabase.from("rider_profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("rider_applications").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      if (!profileRes.error) setProfile(profileRes.data ?? null);
      if (!appRes.error && appRes.data) {
        setApplication(appRes.data);
        setFullName(appRes.data.full_name);
        setPhone(appRes.data.phone);
        setVehicleType(appRes.data.vehicle_type as VehicleType);
        setVehiclePlate(appRes.data.vehicle_plate);
        setLicenseRef(appRes.data.license_ref);
        setEmergencyName(appRes.data.emergency_contact_name);
        setEmergencyPhone(appRes.data.emergency_contact_phone);
        setConsentSensors(true);
        setConsentDoubleVerify(true);
        writeDraft(null);
      } else {
        setApplication(null);
        // Restore any pending local registration draft for this email
        const saved = readDraft();
        if (saved && user.email && saved.email.toLowerCase() === user.email.toLowerCase()) {
          setFullName(saved.fullName);
          setPhone(saved.phone);
          setVehicleType(saved.vehicleType);
          setVehiclePlate(saved.vehiclePlate);
          setLicenseRef(saved.licenseRef);
          setEmergencyName(saved.emergencyName);
          setEmergencyPhone(saved.emergencyPhone);
          setConsentSensors(saved.consentSensors);
          setConsentDoubleVerify(saved.consentDoubleVerify);
          setDraftRestored(true);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function submitApplicationRpc() {
    if (!supabase) throw new Error("Account service is not configured.");
    const { error: rpcError } = await supabase.rpc("submit_rider_application", {
      p_full_name: fullName.trim(),
      p_phone: phone.trim(),
      p_vehicle_type: vehicleType,
      p_vehicle_plate: vehiclePlate.trim(),
      p_license_ref: licenseRef.trim(),
      p_emergency_contact_name: emergencyName.trim(),
      p_emergency_contact_phone: emergencyPhone.trim(),
    });
    if (rpcError) throw rpcError;
    writeDraft(null);
    setDraftRestored(false);
    setEditingPending(false);
  }

  async function handleUnifiedRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Account service is not configured for this build.");
      return;
    }
    setError("");
    setNotice("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address for your rider account.");
      return;
    }
    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter both fields.");
      return;
    }

    const fieldError = validateRiderFields({
      fullName,
      phone,
      vehicleType,
      vehiclePlate,
      licenseRef,
      emergencyName,
      emergencyPhone,
      consentSensors,
      consentDoubleVerify,
    });
    if (fieldError) {
      setError(fieldError);
      return;
    }

    setSubmitting(true);
    try {
      // Stash draft before signUp so if email confirmation is required, details survive refresh
      writeDraft({
        email: trimmedEmail,
        fullName: fullName.trim(),
        phone: phone.trim(),
        vehicleType,
        vehiclePlate: vehiclePlate.trim(),
        licenseRef: licenseRef.trim(),
        emergencyName: emergencyName.trim(),
        emergencyPhone: emergencyPhone.trim(),
        consentSensors,
        consentDoubleVerify,
      });

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: riderRedirectUrl(),
          data: { full_name: fullName.trim(), role: "rider_applicant" },
        },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        await submitApplicationRpc();
        setNotice(
          "Rider account created and application submitted! Shop dispatch will review and activate your rider account.",
        );
        await loadStatus();
      } else {
        setAwaitingEmailConfirm(trimmedEmail);
        setNotice(
          `Account created! We sent a verification link to ${trimmedEmail}. Confirm your email, then sign in below — your rider details are saved and ready.`,
        );
      }
    } catch (err: unknown) {
      setError(messageOf(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Account service is not configured for this build.");
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
      setAwaitingEmailConfirm(null);
    } catch (err: unknown) {
      setError(messageOf(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: riderRedirectUrl(),
      });
      if (resetError) throw resetError;
      setNotice("Password reset link sent! Check your email inbox.");
    } catch (err: unknown) {
      setError(messageOf(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendConfirmation() {
    if (!supabase || !awaitingEmailConfirm) return;
    setResendingEmail(true);
    setError("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: awaitingEmailConfirm,
        options: { emailRedirectTo: riderRedirectUrl() },
      });
      if (resendError) throw resendError;
      setNotice(`Verification email resent to ${awaitingEmailConfirm}. Check Inbox and Spam.`);
    } catch (err: unknown) {
      setError(messageOf(err));
    } finally {
      setResendingEmail(false);
    }
  }

  async function handleApplySignedIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setError("");
    setNotice("");

    const fieldError = validateRiderFields({
      fullName,
      phone,
      vehicleType,
      vehiclePlate,
      licenseRef,
      emergencyName,
      emergencyPhone,
      consentSensors,
      consentDoubleVerify,
    });
    if (fieldError) {
      setError(fieldError);
      return;
    }

    setSubmitting(true);
    try {
      await submitApplicationRpc();
      setNotice(
        "Rider account application submitted! Staff dispatch will verify your details and activate your rider account.",
      );
      await loadStatus();
    } catch (err: unknown) {
      setError(messageOf(err));
    } finally {
      setSubmitting(false);
    }
  }

  const isMotorized = MOTORIZED_VEHICLES.has(vehicleType);

  // Onboarding step tracker state (1..4)
  const currentStep = profile?.active
    ? 4
    : application?.status === "pending"
      ? 4
      : user
        ? 2
        : awaitingEmailConfirm
          ? 2
          : 1;

  const riderFieldsBlock = (
    <>
      <div className="space-y-3 rounded-2xl border border-border/80 bg-bg/70 p-4">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
          Rider &amp; Vehicle Details
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="rp-name" className="text-xs">
              Full Name *
            </Label>
            <Input
              id="rp-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={80}
              placeholder="e.g. Bikash Thapa"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rp-phone" className="text-xs">
              Mobile Phone (Nepal) *
            </Label>
            <Input
              id="rp-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={24}
              placeholder="98XXXXXXXX"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="rp-vehicle" className="text-xs">
              Vehicle Type *
            </Label>
            <select
              id="rp-vehicle"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
              className="h-11 w-full rounded-xl bg-surface px-3 text-sm text-fg shadow-[var(--shadow-border)]"
            >
              <option value="motorbike">Motorbike</option>
              <option value="scooter">Scooter</option>
              <option value="bicycle">Bicycle</option>
              <option value="van">Delivery Van</option>
              <option value="on_foot">On Foot</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="rp-plate" className="text-xs">
              Vehicle Plate {isMotorized ? "*" : "(optional)"}
            </Label>
            <Input
              id="rp-plate"
              required={isMotorized}
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value)}
              maxLength={32}
              placeholder="Ba 99 Pa 1234"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rp-license" className="text-xs">
              License / ID Ref {isMotorized ? "*" : "(optional)"}
            </Label>
            <Input
              id="rp-license"
              required={isMotorized}
              value={licenseRef}
              onChange={(e) => setLicenseRef(e.target.value)}
              maxLength={40}
              placeholder="01-06-XXXXXXXX"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-amber-300/70 bg-amber-50/50 p-4">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-amber-900 uppercase">
          Compulsory Emergency Safety Contact
        </p>
        <p className="text-xs text-amber-950/80">
          Contacted immediately by shop dispatch if your crash/fall sensor triggers an uncancelled
          SOS alert. Must be a family member or guardian (not your own number).
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="rp-em-name" className="text-xs">
              Family / Guardian Name *
            </Label>
            <Input
              id="rp-em-name"
              required
              value={emergencyName}
              onChange={(e) => setEmergencyName(e.target.value)}
              maxLength={80}
              placeholder="e.g. Hari Thapa (Father)"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rp-em-phone" className="text-xs">
              Emergency Phone *
            </Label>
            <Input
              id="rp-em-phone"
              type="tel"
              required
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              maxLength={24}
              placeholder="98XXXXXXXX"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2.5 rounded-2xl border border-border/80 bg-bg/70 p-4 text-xs text-fg">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
          Compulsory Safety &amp; Proof Agreements
        </p>
        <label className="flex cursor-pointer items-start gap-2.5 leading-relaxed">
          <input
            type="checkbox"
            checked={consentSensors}
            onChange={(e) => setConsentSensors(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span>
            I consent to active <strong>Safety Sensors</strong> (GPS, speed, &gt;3.2G crash/fall
            15s auto-SOS, battery telemetry) while on duty in the Dhungro Rider App.
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2.5 leading-relaxed">
          <input
            type="checkbox"
            checked={consentDoubleVerify}
            onChange={(e) => setConsentDoubleVerify(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span>
            I agree that <strong>4-Part Customer Double Verification</strong> (QR code scan +
            customer agreement &amp; signature + proof photo + GPS stamp) is mandatory for every
            delivery.
          </span>
        </label>
      </div>
    </>
  );

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <header className="apple-chrome sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <Button type="button" variant="ghost" size="sm" onClick={onHome}>
            <ArrowLeft />
            <span>Home</span>
          </Button>
          <div className="flex items-center gap-2">
            <a
              href={telHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold text-fg shadow-[var(--shadow-border)]"
            >
              <Phone className="size-3.5 text-primary" />
              Dispatch: {SHOP.phoneDisplay}
            </a>
            {user && onSignOut && (
              <Button type="button" variant="ghost" size="sm" onClick={onSignOut}>
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero + Registration Split */}
        <section className="grid gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start">
          <div className="space-y-5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
              <Bike className="size-4" />
              Dhungro Rider Portal · {SHOP.city}
            </p>
            <h1 className="apple-heading text-3xl font-medium text-fg sm:text-5xl">
              Rider safety first. Compulsory customer QR verification every drop.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              Register directly below to join the {SHOP.name} delivery fleet. Approved riders get
              access to the standalone <strong>Dhungro Rider App</strong> with full safety sensors
              and server-enforced customer double verification.
            </p>

            {/* 4-Step Onboarding Roadmap */}
            <div className="rounded-3xl bg-surface p-5 shadow-[var(--shadow-border)]">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
                How Rider Registration Works
              </p>
              <ol className="mt-3.5 grid gap-3 sm:grid-cols-2">
                {[
                  {
                    step: 1,
                    title: "Create Rider Account",
                    desc: "Register with your email & password and verify your email link.",
                  },
                  {
                    step: 2,
                    title: "Submit Vehicle & License",
                    desc: "Provide your Nepal mobile number, vehicle plate, and license ref.",
                  },
                  {
                    step: 3,
                    title: "Add Emergency Contact",
                    desc: "Compulsory guardian contact & sensor / QR double-verification pledge.",
                  },
                  {
                    step: 4,
                    title: "Dispatch Approval",
                    desc: "Staff verifies details and activates your account in the Rider App.",
                  },
                ].map((item) => {
                  const done = currentStep > item.step || (profile?.active && item.step === 4);
                  const active = currentStep === item.step && !profile?.active;
                  return (
                    <li
                      key={item.step}
                      className={`flex items-start gap-2.5 rounded-2xl p-3 text-xs ${
                        done
                          ? "bg-emerald-50 text-emerald-950"
                          : active
                            ? "border border-primary/30 bg-primary/5 text-fg"
                            : "bg-bg text-muted"
                      }`}
                    >
                      <span
                        className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                          done
                            ? "bg-emerald-700 text-white"
                            : active
                              ? "bg-primary text-white"
                              : "bg-surface-muted text-fg"
                        }`}
                      >
                        {done ? "✓" : item.step}
                      </span>
                      <div>
                        <p className="font-semibold text-fg">{item.title}</p>
                        <p className="mt-0.5 leading-snug text-muted">{item.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-border)]">
                <Activity className="size-5 text-emerald-700" />
                <p className="mt-2 text-sm font-semibold">Full Safety Sensors</p>
                <p className="mt-1 text-xs text-muted">
                  GPS, speed, &gt;3.2G crash alarm (15s check), battery &amp; 1-tap SOS.
                </p>
              </div>
              <div className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-border)]">
                <QrCode className="size-5 text-primary" />
                <p className="mt-2 text-sm font-semibold">Compulsory QR Proof</p>
                <p className="mt-1 text-xs text-muted">
                  Scan customer order QR + bilingual agreement signature + photo.
                </p>
              </div>
              <div className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-border)]">
                <Timer className="size-5 text-sky-700" />
                <p className="mt-2 text-sm font-semibold">Measured SLAs</p>
                <p className="mt-1 text-xs text-muted">
                  Accept, pickup, delivery, QR &amp; SOS response times logged server-side.
                </p>
              </div>
            </div>
          </div>

          {/* Complete Rider Registration / Status Card */}
          <div className="rounded-3xl bg-surface p-5 shadow-[var(--shadow-border)] sm:p-7">
            {!isSupabaseConfigured ? (
              <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                Rider account registration is not connected to Supabase in this build. Please contact
                dispatch at{" "}
                <a href={telHref} className="font-semibold underline">
                  {SHOP.phoneDisplay}
                </a>
                .
              </p>
            ) : !user ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1 rounded-2xl bg-bg p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("register");
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-xl py-2.5 transition ${
                      authMode === "register"
                        ? "bg-surface text-fg shadow-sm"
                        : "text-muted hover:text-fg"
                    }`}
                  >
                    New Rider Registration
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signin");
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-xl py-2.5 transition ${
                      authMode === "signin" || authMode === "forgot"
                        ? "bg-surface text-fg shadow-sm"
                        : "text-muted hover:text-fg"
                    }`}
                  >
                    Rider Sign In
                  </button>
                </div>

                {awaitingEmailConfirm && (
                  <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
                    <p className="flex items-center gap-1.5 text-sm font-bold">
                      <MailCheck className="size-4" />
                      Confirm your email to activate registration
                    </p>
                    <p className="leading-relaxed">
                      We sent a confirmation link to{" "}
                      <strong className="font-mono">{awaitingEmailConfirm}</strong>. Open that link
                      (or sign in below once confirmed) — your vehicle &amp; emergency contact details
                      are already saved.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={resendingEmail}
                        onClick={() => void handleResendConfirmation()}
                      >
                        {resendingEmail ? "Resending…" : "Resend Email"}
                      </Button>
                      <Button
                        type="button"
                        variant="walnut"
                        size="sm"
                        onClick={() => {
                          setAuthMode("signin");
                          setEmail(awaitingEmailConfirm);
                          setError("");
                        }}
                      >
                        Sign in to Finish
                      </Button>
                    </div>
                  </div>
                )}

                {authMode === "register" && (
                  <form onSubmit={(e) => void handleUnifiedRegister(e)} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-medium">Register as a Dhungro Rider</h2>
                      <p className="mt-1 text-xs text-muted">
                        Create your Rider Account and submit your verification details in one step.
                      </p>
                    </div>

                    <div className="space-y-3 rounded-2xl border border-border/80 bg-bg/70 p-4">
                      <p className="text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
                        Account Login Credentials
                      </p>
                      <div className="space-y-1">
                        <Label htmlFor="rp-email" className="text-xs">
                          Email Address *
                        </Label>
                        <Input
                          id="rp-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="rider@example.com"
                        />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label htmlFor="rp-pass" className="text-xs">
                            Password (min 8 chars) *
                          </Label>
                          <div className="relative">
                            <Input
                              id="rp-pass"
                              type={showPassword ? "text" : "password"}
                              required
                              minLength={8}
                              autoComplete="new-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="At least 8 characters"
                              className="pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label={showPassword ? "Hide password" : "Show password"}
                              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-fg"
                            >
                              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="rp-pass2" className="text-xs">
                            Confirm Password *
                          </Label>
                          <Input
                            id="rp-pass2"
                            type={showPassword ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                          />
                        </div>
                      </div>
                    </div>

                    {riderFieldsBlock}

                    {notice && !awaitingEmailConfirm && (
                      <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950" role="status">
                        {notice}
                      </p>
                    )}
                    {error && (
                      <p className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-2.5 text-xs text-primary" role="alert">
                        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                        <span>{error}</span>
                      </p>
                    )}

                    <Button type="submit" variant="walnut" size="lg" className="w-full" disabled={submitting}>
                      <UserPlus className="size-4" />
                      {submitting ? "Creating Rider Account…" : "Create Account & Submit Rider Registration"}
                    </Button>
                  </form>
                )}

                {authMode === "signin" && (
                  <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-medium">Rider Account Sign In</h2>
                      <p className="mt-1 text-xs text-muted">
                        Sign in to check your approval status, update your application, or view your
                        SLA scorecard.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="rp-login-email" className="text-xs">
                        Rider Email
                      </Label>
                      <Input
                        id="rp-login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="rider@example.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="rp-login-pass" className="text-xs">
                          Password
                        </Label>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode("forgot");
                            setError("");
                            setNotice("");
                          }}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Input
                          id="rp-login-pass"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-fg"
                        >
                          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </div>

                    {notice && (
                      <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950" role="status">
                        {notice}
                      </p>
                    )}
                    {error && (
                      <p className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-2.5 text-xs text-primary" role="alert">
                        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                        <span>{error}</span>
                      </p>
                    )}

                    <Button type="submit" variant="walnut" size="lg" className="w-full" disabled={submitting}>
                      {submitting ? "Signing in…" : "Sign in to Rider Portal"}
                    </Button>
                  </form>
                )}

                {authMode === "forgot" && (
                  <form onSubmit={(e) => void handleForgotPassword(e)} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-medium">Reset Rider Password</h2>
                      <p className="mt-1 text-xs text-muted">
                        We’ll email a password reset link to your registered rider address.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="rp-reset-email" className="text-xs">
                        Rider Email
                      </Label>
                      <Input
                        id="rp-reset-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="rider@example.com"
                      />
                    </div>
                    {notice && (
                      <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950" role="status">
                        {notice}
                      </p>
                    )}
                    {error && (
                      <p className="rounded-xl border border-primary/25 bg-primary/8 px-3 py-2 text-xs text-primary" role="alert">
                        {error}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button type="submit" variant="walnut" className="flex-1" disabled={submitting}>
                        {submitting ? "Sending…" : "Send Reset Link"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setAuthMode("signin");
                          setError("");
                          setNotice("");
                        }}
                      >
                        Back
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            ) : loading ? (
              <p className="py-6 text-center text-sm text-muted">Checking rider account status…</p>
            ) : profile?.active ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="size-3.5" />
                    APPROVED RIDER ACCOUNT
                  </span>
                  <span className="text-xs font-medium text-muted">
                    {profile.on_duty ? "Currently ON DUTY" : "Off duty"}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-2xl font-medium">{profile.full_name}</h2>
                  <p className="mt-0.5 text-sm text-muted">
                    {profile.phone} · {profile.vehicle_type}{" "}
                    {profile.vehicle_plate ? `(${profile.vehicle_plate})` : ""}
                  </p>
                  {profile.license_ref && (
                    <p className="mt-0.5 text-xs text-subtle">
                      License Ref: <span className="font-mono">{profile.license_ref}</span>
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl bg-bg p-3 text-center">
                    <p className="text-[11px] text-muted">Verified Drops</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{profile.total_deliveries ?? 0}</p>
                  </div>
                  <div className="rounded-2xl bg-bg p-3 text-center">
                    <p className="text-[11px] text-muted">Avg Accept</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{formatSec(profile.avg_accept_sec)}</p>
                  </div>
                  <div className="rounded-2xl bg-bg p-3 text-center">
                    <p className="text-[11px] text-muted">Avg Delivery</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{formatSec(profile.avg_delivery_sec)}</p>
                  </div>
                </div>
                <div className="rounded-2xl bg-bg p-3.5 text-xs text-muted">
                  <p className="font-semibold text-fg">Emergency Safety Contact</p>
                  <p className="mt-0.5">
                    {profile.emergency_contact_name} · {profile.emergency_contact_phone}
                  </p>
                </div>
                <p className="rounded-2xl border border-border bg-bg p-3.5 text-xs leading-relaxed text-muted">
                  Sign into the standalone <strong>Dhungro Rider App</strong> (
                  <code className="font-mono">dhunro-rider-app</code>) with{" "}
                  <span className="font-mono text-fg">{user.email}</span> to go on duty with full
                  safety sensors and compulsory QR scanning.
                </p>
              </div>
            ) : application?.status === "pending" && !editingPending ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">
                    <Clock className="size-3.5" />
                    PENDING DISPATCH APPROVAL
                  </span>
                  <span className="font-mono text-[11px] text-muted">{user.email}</span>
                </div>
                <div>
                  <h2 className="font-display text-2xl font-medium">Application Received</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Our shop dispatch team is verifying your license, vehicle, and emergency contact.
                    Once approved, your Rider Account activates automatically.
                  </p>
                </div>

                <dl className="grid gap-2.5 rounded-2xl bg-bg p-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-subtle">Full Name</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{application.full_name}</dd>
                  </div>
                  <div>
                    <dt className="text-subtle">Mobile Phone</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{application.phone}</dd>
                  </div>
                  <div>
                    <dt className="text-subtle">Vehicle &amp; Plate</dt>
                    <dd className="mt-0.5 font-semibold text-fg capitalize">
                      {application.vehicle_type}{" "}
                      {application.vehicle_plate ? `(${application.vehicle_plate})` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-subtle">License Ref</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-fg">
                      {application.license_ref || "—"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-subtle">Emergency Contact</dt>
                    <dd className="mt-0.5 font-semibold text-fg">
                      {application.emergency_contact_name} ({application.emergency_contact_phone})
                    </dd>
                  </div>
                </dl>

                {notice && (
                  <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950" role="status">
                    {notice}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="walnut" size="sm" onClick={() => void loadStatus()}>
                    <RefreshCw className="size-3.5" />
                    Refresh Approval Status
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditingPending(true)}>
                    Edit Application Details
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <a href={telHref}>
                      <Phone className="size-3.5" />
                      Call Dispatch
                    </a>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleApplySignedIn(e)} className="space-y-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
                    Rider Account Registration
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-medium">
                    {editingPending
                      ? "Update Your Rider Application"
                      : "Complete Your Rider Registration"}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Signed in as <span className="font-mono text-fg">{user.email}</span>
                  </p>
                </div>

                {draftRestored && !application && (
                  <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
                    Your email is confirmed and your saved registration details have been restored.
                    Review and tap <strong>Submit Rider Registration</strong> below to finish!
                  </p>
                )}

                {application?.status === "rejected" && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-950">
                    <p className="font-bold">Previous application needs changes</p>
                    <p className="mt-0.5">
                      {application.review_note || "Please verify your details below and resubmit."}
                    </p>
                  </div>
                )}

                {riderFieldsBlock}

                {notice && (
                  <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950" role="status">
                    {notice}
                  </p>
                )}
                {error && (
                  <p className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-2.5 text-xs text-primary" role="alert">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="walnut" size="lg" className="flex-1" disabled={submitting}>
                    <ShieldCheck className="size-4" />
                    {submitting
                      ? "Submitting…"
                      : application
                        ? "Update & Resubmit Registration"
                        : "Submit Rider Registration"}
                  </Button>
                  {editingPending && (
                    <Button type="button" variant="outline" size="lg" onClick={() => setEditingPending(false)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Documented Response-Time SLAs */}
        <section className="rounded-3xl bg-surface p-6 shadow-[var(--shadow-border)]">
          <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
            Documented Service &amp; Safety Standards
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium">
            Rider Response-Time SLAs &amp; Database Telemetry
          </h2>
          <p className="mt-1 text-sm text-muted">
            Every delivery stage and emergency alert is timestamped server-side in PostgreSQL so
            response times are auditable and tamper-proof.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted uppercase">
                  <th className="py-2.5 pr-4">Stage / Metric</th>
                  <th className="py-2.5 pr-4">Target SLA</th>
                  <th className="py-2.5 pr-4">Warning Threshold</th>
                  <th className="py-2.5">Database Column / Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-xs sm:text-sm">
                {RESPONSE_TIME_SLAS.map((row) => (
                  <tr key={row.stage}>
                    <td className="py-3 pr-4 font-medium text-fg">{row.stage}</td>
                    <td className="py-3 pr-4 font-semibold text-emerald-800">{row.target}</td>
                    <td className="py-3 pr-4 text-amber-800">{row.warn}</td>
                    <td className="py-3 font-mono text-xs text-muted">{row.trackedIn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
