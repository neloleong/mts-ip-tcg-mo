import manifest from "../data/selfHostedImages.json";

const APP_BASE = import.meta.env.BASE_URL || "/";

function sitePath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "";
  if (/[\\\u0000-\u0020]/.test(value)) return "";
  try {
    const parsed = new URL(value, "https://site.invalid");
    if (parsed.origin !== "https://site.invalid") return "";
    const decoded = decodeURIComponent(value.split(/[?#]/)[0]);
    if (decoded.split("/").some((part) => part === "." || part === ".." || part.includes("\\"))) return "";
    return APP_BASE === "/" || value.startsWith(APP_BASE) ? value : `${APP_BASE.replace(/\/$/, "")}${value}`;
  } catch { return ""; }
}

// Historical remote URLs are lookup keys only. They are never image request destinations.
export function resolveSiteImage(...candidates) {
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    const key = candidate.trim().replace(/&amp;/g, "&");
    const mapped = manifest[key] || manifest[key.replace(/^http:/i, "https:")];
    const local = sitePath(mapped);
    if (local) return local;
  }
  for (const candidate of candidates) {
    const local = sitePath(typeof candidate === "string" ? candidate.trim() : "");
    if (local) return local;
  }
  return "";
}
