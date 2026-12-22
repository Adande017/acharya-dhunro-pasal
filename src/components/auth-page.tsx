import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  APP_LINK_AUTH_CALLBACK_URL,
  getAuthRedirectUrl,
  isNativeAndroidApp,
  isSupabaseConfigured,
  supabase,
} from "@/lib/supabase";
import { isApprovedOAuthAuthorizeUrl } from "@/lib/security";
import { formatPoints } from "@/lib/arcade";
import { asset, SHOP } from "@/lib/shop";

type AuthMode = "login" | "signup" | "forgot" | "reset";
type NoticeKind = "error" | "info" | "success";

function withTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error("Request timed out. Please check your internet connection and try again."));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function readableAuthError(error: Error): string {
  const message = error.message.toLowerCase();
  if (message.includes("invalid login credentials")) {
    return "That email and password don’t match. Check them and try again.";
  }
  if (message.includes("email not confirmed")) {
    return "Please confirm your email using the link we sent before logging in.";
  }
  if (message.includes("too many requests") || message.includes("rate limit")) {
    return "Too many attempts. Please wait a little while and try again.";
  }
  if (message.includes("password") && (message.includes("weak") || message.includes("short"))) {
    return "Choose a stronger password with at least 8 characters.";
  }
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "We couldn’t reach the account service. Check your connection and try again.";
  }
  if (message.includes("already registered")) {
    return "An account may already use this email. Try logging in or resetting your password.";
  }
  return error.message;
}

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.82-.07-1.64-.22-2.43H12v4.61h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.27-2.09 3.57-5.17 3.57-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.08.72-2.46 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.27a7.2 7.2 0 0 1 0-4.54v-3.1H1.25a12 12 0 0 0 0 10.74l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.25 6.63l4 3.1C6.2 6.88 8.86 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function AuthPage({
  onContinue,
  onCancelRecovery,
  onGames,
  arcadePoints = 0,
  onStaffLogin,
  onCustomerLogin,
  staffLogin = false,
  initialNotice = "",
  recoveringPassword = false,
  onPasswordChanged,
}: {
  onContinue: () => void;
  onCancelRecovery?: () => void;
  onGames?: () => void;
  arcadePoints?: number;
  onStaffLogin: () => void;
  onCustomerLogin: () => void;
  staffLogin?: boolean;
  initialNotice?: string;
  recoveringPassword?: boolean;
  onPasswordChanged: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>(recoveringPassword ? "reset" : "login");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState(initialNotice);
  const [noticeKind, setNoticeKind] = useState<NoticeKind>("info");
  const [pending, setPending] = useState(false);
  const oauthInFlightRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);

  function clearUnlockTimer() {
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
  }

  // Release pending lock when returning from external OAuth browser via Back button (bfcache) or app resume
  useEffect(() => {
    const resetOAuthLock = () => {
      if (!oauthInFlightRef.current) return;
      oauthInFlightRef.current = false;
      clearUnlockTimer();
      setPending(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") resetOAuthLock();
    };
    window.addEventListener("pageshow", resetOAuthLock);
    window.addEventListener("focus", resetOAuthLock);
    window.addEventListener("popstate", resetOAuthLock);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearUnlockTimer();
      window.removeEventListener("pageshow", resetOAuthLock);
      window.removeEventListener("focus", resetOAuthLock);
      window.removeEventListener("popstate", resetOAuthLock);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (recoveringPassword) setMode("reset");
  }, [recoveringPassword]);

  useEffect(() => {
    if (initialNotice) {
      setNotice(initialNotice);
      setNoticeKind("error");
    }
  }, [initialNotice]);

  function showMessage(message: string, kind: NoticeKind) {
    setNotice(message);
    setNoticeKind(kind);
  }

  function changeMode(nextMode: AuthMode) {
    oauthInFlightRef.current = false;
    clearUnlockTimer();
    setPending(false);
    setMode(nextMode);
    setNotice("");
  }

  async function handleGoogleSignIn() {
    setNotice("");
    if (!supabase) {
      showMessage("Sign-in setup is incomplete. Please try again later.", "error");
      return;
    }

    // Inside Android APK: initiate PKCE OAuth locally so code_verifier stays in the APK,
    // then open the Supabase Google authorize URL in the system browser; Verified App Links
    // return ONLY the one-time authorization code (?code=...) directly to the APK.
    if (isNativeAndroidApp()) {
      clearUnlockTimer();
      oauthInFlightRef.current = true;
      setPending(true);
      unlockTimerRef.current = window.setTimeout(() => {
        oauthInFlightRef.current = false;
        unlockTimerRef.current = null;
        setPending(false);
      }, 12000);
      try {
        const { data, error } = await withTimeout(
          supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: APP_LINK_AUTH_CALLBACK_URL,
              skipBrowserRedirect: true,
              queryParams: { prompt: "select_account" },
            },
          }),
          12000,
        );
        if (error) throw error;
        if (!data?.url || !isApprovedOAuthAuthorizeUrl(data.url, import.meta.env.VITE_SUPABASE_URL)) {
          throw new Error("Received an unapproved sign-in redirect URL.");
        }

        const bridge = (
          window as unknown as {
            AndroidApp?: { openOAuthUrl?: (url: string) => void };
          }
        ).AndroidApp;
        showMessage("Opening Google sign-in in your browser…", "info");
        if (bridge?.openOAuthUrl) {
          bridge.openOAuthUrl(data.url);
        } else {
          window.open(data.url, "_blank", "noopener,noreferrer");
        }
      } catch (error: unknown) {
        oauthInFlightRef.current = false;
        clearUnlockTimer();
        if (error instanceof Error) {
          showMessage(readableAuthError(error), "error");
        } else {
          showMessage("We couldn’t start Google sign-in. Please try again.", "error");
        }
        setPending(false);
      }
      return;
    }

    clearUnlockTimer();
    oauthInFlightRef.current = true;
    setPending(true);
    unlockTimerRef.current = window.setTimeout(() => {
      oauthInFlightRef.current = false;
      unlockTimerRef.current = null;
      setPending(false);
    }, 12000);
    try {
      const { error } = await withTimeout(
        supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: getAuthRedirectUrl() },
        }),
        12000,
      );
      if (error) throw error;
    } catch (error: unknown) {
      oauthInFlightRef.current = false;
      clearUnlockTimer();
      if (error instanceof Error) {
        showMessage(readableAuthError(error), "error");
      } else {
        showMessage("We couldn’t start Google sign-in. Please try again.", "error");
      }
      setPending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");

    if (!supabase) {
      showMessage(
        "Sign-in setup is incomplete. You can still browse as a guest; the shop owner needs to add the Supabase project settings.",
        "error",
      );
      return;
    }

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if ((mode === "signup" || mode === "reset") && password !== confirmPassword) {
      showMessage("Those passwords don’t match. Please try again.", "error");
      return;
    }

    oauthInFlightRef.current = false;
    clearUnlockTimer();
    setPending(true);
    try {
      if (mode === "signup") {
        const { data, error } = await withTimeout(
          supabase.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: String(formData.get("name") ?? "").trim() },
              emailRedirectTo: getAuthRedirectUrl(),
            },
          }),
        );
        if (error) throw error;
        if (data.session) {
          showMessage("Your account is ready. Welcome to the pasal!", "success");
        } else {
          showMessage(
            "If this email can be registered, a confirmation link is on its way. After confirming, come back here to log in.",
            "success",
          );
        }
      } else if (mode === "login") {
        const { error } = await withTimeout(supabase.auth.signInWithPassword({ email, password }));
        if (error) throw error;
      } else if (mode === "forgot") {
        const { error } = await withTimeout(
          supabase.auth.resetPasswordForEmail(email, {
            redirectTo: getAuthRedirectUrl(),
          }),
        );
        if (error) throw error;
        showMessage(
          "If an account exists for that email, a password-reset link is on its way.",
          "success",
        );
      } else {
        const { error } = await withTimeout(supabase.auth.updateUser({ password }));
        if (error) throw error;
        showMessage("Your password has been updated.", "success");
        onPasswordChanged();
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        showMessage(readableAuthError(error), "error");
      } else {
        showMessage("We couldn’t complete that request. Please try again.", "error");
      }
    } finally {
      setPending(false);
    }
  }

  const isRecovery = mode === "reset";
  const showsEmail = mode === "login" || mode === "signup" || mode === "forgot";
  const showsPassword = mode === "login" || mode === "signup" || isRecovery;
  const showsConfirmPassword = mode === "signup" || isRecovery;
  const showsName = mode === "signup";

  return (
    <main className="page-transition grid min-h-dvh bg-bg sm:grid-cols-[0.9fr_1.1fr]">
      <section className="relative flex min-h-[112px] flex-col justify-between overflow-hidden bg-accent px-6 py-4 text-accent-foreground sm:min-h-dvh sm:px-6 sm:py-9 lg:px-14 lg:py-12">
        <img
          src={asset("product/basket-bright.jpg")}
          alt=""
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1c1610]/90 via-[#1c1610]/35 to-[#1c1610]/25" />

        <button
          type="button"
          onClick={onContinue}
          className="relative z-10 flex w-fit items-center gap-3 text-left"
        >
          <img
            src={asset("brand/acharya-dhunro-pasal-logo.png")}
            alt=""
            width={44}
            height={44}
            className="size-11 rounded-full object-cover"
          />
          <span className="font-display text-lg font-medium tracking-tight">{SHOP.name}</span>
        </button>

        <div id="welcome" className="relative z-10 mt-10 hidden max-w-lg sm:mt-12 sm:block lg:mb-8">
          <p className="text-xs font-medium tracking-[0.18em] text-white/75 uppercase">
            Pre-Order Small-Batch · {SHOP.city}, {SHOP.country}
          </p>
          <h1 className="mt-4 font-display text-4xl leading-[1.08] font-medium tracking-tight md:text-5xl lg:text-6xl">
            A little crunch,
            <br />
            a lot of care.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
            Traditional maize, puffed into light, golden pipes. Find your next teatime favorite
            at {SHOP.name}.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-8 sm:px-6 sm:py-10 lg:px-14">
        <div className="w-full max-w-md">
          <p className="text-sm font-medium text-primary">
            {staffLogin ? "Staff inventory sign-in" : "Welcome to the pasal"}
          </p>
          <h2 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
            {mode === "login"
              ? "Good to see you."
              : mode === "signup"
                ? "Join our community."
                : mode === "forgot"
                  ? "Reset your password."
                  : "Choose a new password."}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {staffLogin
              ? "Use your own account. Inventory access is limited to emails approved by the shop owner."
              : mode === "login"
                ? "Sign in with Google or email, or return to the shop anytime."
                : mode === "signup"
                  ? "Create an account with Google or email."
                  : mode === "forgot"
                    ? "We’ll email you a secure link to reset your password."
                    : "Use at least 8 characters for your new password."}
          </p>

          {!isSupabaseConfigured && (
            <p className="mt-4 rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm text-muted">
              Account sign-in is being set up. You can still browse the shop as a guest.
            </p>
          )}

          {/* Continue with Google — ONLY social sign-in option */}
          {!staffLogin && (mode === "login" || mode === "signup") && (
            <div className="mt-6">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full gap-3 bg-surface font-semibold text-fg hover:bg-surface-muted"
                onClick={() => void handleGoogleSignIn()}
                disabled={pending}
              >
                <GoogleLogo className="size-5" />
                <span>Continue with Google</span>
              </Button>
              <div className="my-5 flex items-center gap-4 text-xs text-subtle">
                <span className="h-px flex-1 bg-border" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-border" />
              </div>
            </div>
          )}

          {(mode === "login" || mode === "signup") && (
            <div
              className="grid grid-cols-2 gap-1 rounded-full bg-surface-muted p-1"
              role="tablist"
              aria-label="Account options"
            >
              {(["login", "signup"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={mode === option}
                  onClick={() => changeMode(option)}
                  className={`h-10 rounded-full text-sm font-medium transition-colors duration-180 ${
                    mode === option
                      ? "bg-surface text-fg shadow-[var(--shadow-border)]"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  {option === "login" ? "Log in" : "Sign up"}
                </button>
              ))}
            </div>
          )}

          <form className="mt-5 space-y-3.5" onSubmit={handleSubmit}>
            {showsName && (
              <div className="space-y-2">
                <Label htmlFor="fullName">Your name</Label>
                <Input
                  id="fullName"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Name"
                  required
                  disabled={pending}
                />
              </div>
            )}

            {showsEmail && (
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  disabled={pending}
                />
              </div>
            )}

            {showsPassword && (
              <div className="space-y-2">
                <Label htmlFor="password">{isRecovery ? "New password" : "Password"}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    minLength={mode === "login" ? undefined : 8}
                    placeholder={mode === "login" ? "Enter your password" : "At least 8 characters"}
                    className="pr-12"
                    required
                    disabled={pending}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted transition-colors duration-180 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
            )}

            {showsConfirmPassword && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  placeholder="Re-enter your password"
                  required
                  disabled={pending}
                />
              </div>
            )}

            {mode === "login" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => changeMode("forgot")}
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {notice && (
              <p
                role={noticeKind === "error" ? "alert" : "status"}
                className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  noticeKind === "error"
                    ? "border border-primary/25 bg-primary/8 text-primary"
                    : noticeKind === "success"
                      ? "border border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border border-border bg-surface-muted text-fg"
                }`}
              >
                {notice}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              <span>
                {pending
                  ? "Please wait…"
                  : mode === "login"
                    ? "Log in"
                    : mode === "signup"
                      ? "Create account"
                      : mode === "forgot"
                        ? "Send reset link"
                        : "Save new password"}
              </span>
              {!pending && <ArrowRight className="size-4" />}
            </Button>
          </form>

          {(mode === "forgot" || isRecovery) && (
            <button
              type="button"
              className="mt-3 w-full text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => {
                if (isRecovery && onCancelRecovery) {
                  changeMode("login");
                  onCancelRecovery();
                } else {
                  changeMode("login");
                }
              }}
            >
              Return to log in
            </button>
          )}

          <div className="my-5 flex items-center gap-4 text-xs text-subtle">
            <span className="h-px flex-1 bg-border" />
            <span>or</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          {!staffLogin && (
            <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => {
                  setPending(false);
                  onContinue();
                }}
              >
                Back to Home Page
              </Button>
              {onGames && (
                <button
                  type="button"
                  className="auth-games-btn mt-3 w-full"
                  onClick={() => {
                    setPending(false);
                    onGames();
                  }}
                >
                  <span className="auth-games-icon" aria-hidden="true">
                    <Gamepad2 className="size-5" />
                  </span>
                  <span className="auth-games-text">
                    <strong>Games</strong>
                    <small>
                      {arcadePoints > 0
                        ? `Play Dhungro Inferno · ${formatPoints(arcadePoints)} pts`
                        : "Play Dhungro Inferno · Win Dhungro!"}
                    </small>
                  </span>
                  <ArrowRight className="size-4 shrink-0" />
                </button>
              )}
              <button
                type="button"
                className="mt-4 w-full text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                onClick={onStaffLogin}
              >
                Staff sign-in
              </button>
            </>
          )}
          {staffLogin && (
            <button
              type="button"
              className="mt-4 w-full text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              onClick={onCustomerLogin}
            >
              Return to customer sign-in
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
