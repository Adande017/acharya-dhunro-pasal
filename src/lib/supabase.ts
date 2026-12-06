import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const PUBLIC_WEB_URL = "https://adande017.github.io/acharya-dhunro-pasal/";
export const APP_AUTH_CALLBACK_SCHEME = "com.acharya.dhunropasal://auth-callback";

function isValidSupabaseUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(url.hostname))
    );
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = Boolean(isValidSupabaseUrl(supabaseUrl) && supabaseAnonKey);

export const supabase =
  isSupabaseConfigured && supabaseUrl && supabaseAnonKey
    ? createClient<Database>(supabaseUrl, supabaseAnonKey)
    : null;

export function isNativeAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    AndroidApp?: { openExternalUrl?: (url: string) => void; consumePendingAuth?: () => string };
  };
  return Boolean(w.AndroidApp?.openExternalUrl || w.Capacitor?.isNativePlatform?.());
}

export function getAuthRedirectUrl(): string {
  if (isNativeAndroidApp()) {
    return PUBLIC_WEB_URL;
  }
  const baseUrl = import.meta.env.BASE_URL;
  const path = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(path, window.location.origin).toString();
}
