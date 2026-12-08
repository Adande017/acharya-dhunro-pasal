// Client-side defense-in-depth security helpers (server-side checks remain authoritative)

const ALLOWED_EXTERNAL_HOSTS = new Set([
  "adande017.github.io",
  "wa.me",
  "github.com",
]);

/**
 * Strictly validates an external URL by parsed protocol, hostname, and path prefix.
 * Mirrors native Android MainActivity.java allowlist.
 */
export function isApprovedExternalUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password || parsed.port) return false;

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_EXTERNAL_HOSTS.has(host)) return false;

  // Reject malformed encodings or path traversal sequences
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    return false;
  }
  if (decodedPath.includes("..") || decodedPath.includes("\\")) return false;

  if (host === "adande017.github.io") {
    return parsed.pathname === "/acharya-dhunro-pasal" || parsed.pathname.startsWith("/acharya-dhunro-pasal/");
  }
  if (host === "github.com") {
    return parsed.pathname === "/Adande017" || parsed.pathname.startsWith("/Adande017/");
  }
  if (host === "wa.me") {
    return /^\/[0-9]{7,15}\/?$/.test(parsed.pathname);
  }
  return false;
}

/**
 * Strictly validates a Supabase Google OAuth authorize URL before passing to native Android browser launch.
 */
export function isApprovedOAuthAuthorizeUrl(rawUrl: string, configuredSupabaseUrl?: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password || parsed.port) return false;
  if (parsed.pathname !== "/auth/v1/authorize") return false;
  if (parsed.searchParams.get("provider") !== "google") return false;

  const expectedHost = (() => {
    try {
      return configuredSupabaseUrl ? new URL(configuredSupabaseUrl).hostname.toLowerCase() : "wcsmynjxwfsvnzozsiuq.supabase.co";
    } catch {
      return "wcsmynjxwfsvnzozsiuq.supabase.co";
    }
  })();

  return parsed.hostname.toLowerCase() === expectedHost;
}

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_AVATAR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Validates an avatar File using MIME type, extension, size (<= 2 MB), AND actual binary magic bytes.
 */
export async function validateAvatarFile(
  file: File,
): Promise<{ ok: true; extension: string; mime: string } | { ok: false; error: string }> {
  const mappedExt = ALLOWED_AVATAR_MIME[file.type];
  if (!mappedExt) {
    return { ok: false, error: "Choose a JPG, PNG, or WebP image." };
  }
  if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
    return { ok: false, error: "Profile photo must be smaller than 2 MB." };
  }

  const fileNameLower = file.name.toLowerCase();
  const validExt =
    (mappedExt === "jpg" && (fileNameLower.endsWith(".jpg") || fileNameLower.endsWith(".jpeg"))) ||
    (mappedExt === "png" && fileNameLower.endsWith(".png")) ||
    (mappedExt === "webp" && fileNameLower.endsWith(".webp"));
  if (!validExt) {
    return { ok: false, error: "File extension does not match the image type." };
  }

  const headerBuf = await file.slice(0, 12).arrayBuffer();
  const b = new Uint8Array(headerBuf);
  if (b.length < 12) {
    return { ok: false, error: "The selected file is not a valid image." };
  }

  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng =
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a;
  const isWebp =
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50;

  const signatureMatches =
    (mappedExt === "jpg" && isJpeg) ||
    (mappedExt === "png" && isPng) ||
    (mappedExt === "webp" && isWebp);

  if (!signatureMatches) {
    return { ok: false, error: "Image file contents do not match a valid JPG, PNG, or WebP image." };
  }

  return { ok: true, extension: mappedExt, mime: file.type };
}
