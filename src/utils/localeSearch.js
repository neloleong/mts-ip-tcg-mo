import OpenCC from "opencc-js";

// Display data/IDs remain unchanged; only compare text through a normalised key.
const toSimplified = OpenCC.Converter({ from: "hk", to: "cn" });
const cache = new Map();
const MAX_CACHE = 2500;

export function normalizeLocaleSearch(value) {
  const text = String(value ?? "").trim().toLocaleLowerCase();
  if (!text) return "";
  if (!/[\u3400-\u9fff]/u.test(text)) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const key = toSimplified(text);
  if (cache.size >= MAX_CACHE) cache.clear();
  cache.set(text, key);
  return key;
}
