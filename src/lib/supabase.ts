import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const PUBLIC_WEB_URL = "https://adande017.github.io/acharya-dhunro-pasal/";
// Verified HTTPS Android App Link callback URL (PKCE code only — never carries refresh tokens)
export const APP_LINK_AUTH_CALLBACK_URL = "https://adande017.github.io/acharya-dhunro-pasal/auth-callback";

function isValidSupabaseUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname))
    );
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = Boolean(isValidSupabaseUrl(supabaseUrl) && supabaseAnonKey);

export const supabase =
  isSupabaseConfigured && supabaseUrl && supabaseAnonKey
    ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
        auth: {
          flowType: "pkce",
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;

export function isNativeAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    AndroidApp?: { openExternalUrl?: (url: string) => void; consumePendingAuthCode?: () => string };
  };
  return Boolean(w.AndroidApp?.openExternalUrl || w.Capacitor?.isNativePlatform?.());
}

export function getAuthRedirectUrl(): string {
  if (isNativeAndroidApp()) {
    return APP_LINK_AUTH_CALLBACK_URL;
  }
  const baseUrl = import.meta.env.BASE_URL;
  const path = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(path, window.location.origin).toString();
}

export function getSupabaseFunctionsUrl(fnName: string): string | null {
  if (!supabaseUrl || !isValidSupabaseUrl(supabaseUrl)) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/functions/v1/${fnName}`;
}

export function getSupabaseAnonKey(): string {
  return supabaseAnonKey ?? "";
}
