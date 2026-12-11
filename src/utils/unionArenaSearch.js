// UNION ARENA: pure, precomputed search helpers.
// The caller supplies normalizeLocaleSearch, keeping traditional/simplified
// handling consistent with the other three games, without rewriting card data.
const FIELDS = [
  "searchText", "cardNo", "cardCode", "productCode", "productId",
  "productNameJp", "productNameZh", "nameJp", "nameKanaJp", "nameZh",
  "rarity", "cardTypeJp", "cardTypeZh", "colorJp", "colorZh",
  "featureJp", "featureZh", "effectJp", "effectZh", "triggerJp",
  "triggerZh", "triggerTypeZh", "cost", "ap", "bp"
];

function textOf(value) {
  if (Array.isArray(value)) return value.join(" ");
  return value == null ? "" : String(value);
}

function compact(value) {
  // Allow "CGH1001" to match "CGH-1-001", without modifying the saved card no.
  return String(value).replace(/[^\p{L}\p{N}]/gu, "");
}

export function buildUnionArenaIndex(cards, normalize) {
  return cards.map((card) => {
    const text = normalize(FIELDS.map((field) => textOf(card?.[field])).join(" "));
    return { text, compact: compact(text) };
  });
}

export function toUASearchTokens(normalizedInput) {
  return String(normalizedInput ?? "").trim().split(/\s+/u).filter(Boolean).map((text) => ({
    text,
    compact: compact(text)
  }));
}

export function matchUnionArenaIndex(indexEntry, tokens) {
  if (!tokens.length) return true;
  if (!indexEntry) return false;
  return tokens.every((token) =>
    indexEntry.text.includes(token.text) ||
    (token.compact.length >= 2 && indexEntry.compact.includes(token.compact))
  );
}

// MTS-UA-SCOPE-FIX-v1.2
// Automatically drop a product scope originating from a deep link when a user
// begins a new text search. A manually selected product remains intentionally filtered.
export function shouldClearLinkedProductScope(query, fromLink) {
  return Boolean(fromLink && String(query ?? "").trim());
}

// Remove only the product selectors; preserve any other hash query parameters.
// This pure helper deliberately does not dispatch a hashchange event.
export function stripUnionArenaProductParams(hash) {
  const original = String(hash ?? "");
  const pos = original.indexOf("?");
  if (pos < 0) return original;
  const prefix = original.slice(0, pos);
  const params = new URLSearchParams(original.slice(pos + 1));
  params.delete("product");
  params.delete("code");
  params.delete("name");
  const rest = params.toString();
  return rest ? prefix + "?" + rest : prefix;
}

// Resolve one canonical product, never union conflicting URL aliases.
export function resolveUAProduct(cards, selected, params, normalize) {
  const fields = ["productId", "productCode", "productNameZh", "productNameJp"];
  const lookup = (value) => {
    const token = normalize(String(value ?? ""));
    if (!token) return [];
    for (const field of fields) {
      const ids = new Set(cards.filter(c => normalize(c[field] || "") === token)
        .map(c => c.productId || c.productCode || c.productNameZh || c.productNameJp).filter(Boolean));
      if (ids.size) return [...ids];
    }
    return [];
  };
  for (const value of [selected, params.product, params.code, params.name]) {
    const matches = lookup(value);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return "";
  }
  return "";
}

// Index is the original source row index, not the filtered list position.
export function uaRenderKey(row, index) {
  return JSON.stringify([row.id || row.cardNo || "", row.imageUrl || "", index]);
}
