import vanguardWebpImages from "./vanguardWebpImages.json";
import vanguardLocalImages from "./vanguardLocalImages.json";
import vanguardDownloadedImages from "./vanguardDownloadedImages.json";

const APP_BASE = import.meta.env.BASE_URL || "/";
const DATA_BASE = `${APP_BASE}data/vanguard/`;
const LOCAL_IMAGE_BASE = `${APP_BASE}vanguard-images`;

const CONFIGURED_IMAGE_BASE = String(
  import.meta.env.VITE_VANGUARD_ASSET_BASE_URL || ""
)
  .trim()
  .replace(/\/+$/, "");

// 保留原有已部署圖片清單。
const LOCAL_IMAGE_PATHS = new Set(
  Array.isArray(vanguardLocalImages) ? vanguardLocalImages : []
);

// 開發伺服器可以讀取本機已下載的全部圖片。
// 正式網站仍使用原有已部署清單及自有圖片儲存設定。
if (import.meta.env.DEV && Array.isArray(vanguardDownloadedImages)) {
  for (const imagePath of vanguardDownloadedImages) {
    LOCAL_IMAGE_PATHS.add(imagePath);
  }
}

const WEBP_IMAGE_PATHS = new Set(vanguardWebpImages);

const cache = new Map();

function loadJson(file) {
  if (!cache.has(file)) {
    const promise = fetch(`${DATA_BASE}${file}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`先導者資料讀取失敗 (${response.status})`);
        }

        return response.json();
      })
      .catch((error) => {
        cache.delete(file);
        throw error;
      });

    cache.set(file, promise);
  }

  return cache.get(file);
}

// 歷史圖片網址僅作來源紀錄。
// 實際圖片只從本地檔案或自行設定的圖片儲存來源載入。
export function resolveVanguardImage(
  imagePath,
  _historicalSourceUrl = ""
) {
  if (!imagePath || typeof imagePath !== "string") {
    return "";
  }

  const normalized = imagePath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");

  const segments = normalized.split("/");

  if (
    segments.length < 2 ||
    !["card", "vgcards", "zpacks"].includes(segments[0]) ||
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment === ".." ||
        !/^[a-zA-Z0-9._-]+$/.test(segment)
    ) ||
    !/\.(?:png|jpe?g|webp|gif|svg)$/i.test(
      segments[segments.length - 1]
    )
  ) {
    return "";
  }

  if (WEBP_IMAGE_PATHS.has(normalized)) {
    return `${APP_BASE}vanguard-webp/${segments.map(encodeURIComponent).join("/")}.webp`;
  }
  const isLocal = LOCAL_IMAGE_PATHS.has(normalized);

  if (!isLocal && !CONFIGURED_IMAGE_BASE) {
    return "";
  }

  const base = isLocal
    ? LOCAL_IMAGE_BASE
    : CONFIGURED_IMAGE_BASE;

  return `${base}/${segments.map(encodeURIComponent).join("/")}`;
}

function localizeImage(record = {}) {
  const imageUrl = resolveVanguardImage(record.imagePath);

  return {
    ...record,
    imageUrl,
    hasImage: Boolean(imageUrl),
  };
}

export function loadVanguardSummary() {
  return loadJson("summary.json").then((summary) => ({
    ...summary,
    featuredCards: (summary.featuredCards || []).map(localizeImage),
  }));
}

export function loadVanguardArticles() {
  return loadJson("articles.json");
}

export function loadVanguardFeedback() {
  return loadJson("feedback.json");
}

let catalogPromise;

export function loadVanguardCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      loadJson("cards-index.json"),
      loadJson("packs.json"),
      loadVanguardSummary(),
    ])
      .then(([data, packs, summary]) => {
        const cards = data.rows.map((row) => {
          const card = Object.fromEntries(
            data.columns.map((field, index) => [
              field,
              row[index],
            ])
          );

          card.effect =
            typeof card.effect === "number"
              ? data.effects?.[card.effect] || ""
              : card.effect || "";

          if (data.arrayValues) {
            for (const field of data.arrayFields || []) {
              card[field] = data.arrayValues[card[field]] || [];
            }
          }

          if (card.sourceUrl?.startsWith("/")) {
            card.sourceUrl =
              `https://vgcard.yimieji.com${card.sourceUrl}`;
          }

          return localizeImage(card);
        });

        return { cards, packs, summary };
      })
      .catch((error) => {
        catalogPromise = undefined;
        throw error;
      });
  }

  return catalogPromise;
}

export async function loadVanguardCardDetails(cardOrId) {
  const card =
    typeof cardOrId === "string"
      ? (await loadVanguardCatalog()).cards.find(
          (item) => item.id === cardOrId
        )
      : cardOrId;

  if (!card) {
    throw new Error("找不到這張卡片。");
  }

  const shard = await loadJson(card.detailFile);
  const saved = shard[card.id];

  if (!saved) {
    throw new Error("此卡片的詳細資料暫未能讀取。");
  }

  const raw = saved.fields || {};

  return {
    ...localizeImage(card),
    illustrator: raw.illustrator || "",
    flavorText: raw.flavor_text || "",
    flavorTextCn: raw.flavor_text_chn || "",
    remark: raw.remark || "",
    explain: raw.explain || "",
    neta: raw.neta || "",
    critical: raw.vg_critical_id ?? raw.critical ?? "",
    trigger:
      raw["vg_trigger_id$SC"] ||
      raw.vg_trigger_id ||
      raw.trigger ||
      "",
    gift: raw.vg_gift_id || [],
    format:
      raw["vg_match_id$SC"] ||
      raw["version$SC"] ||
      raw.vg_match_id ||
      raw.version ||
      "",
    year: raw.yearmark || raw.pub_date || "",
    images: (saved.images || []).map((image) => {
      const url = resolveVanguardImage(image.imagePath);

      return {
        ...image,
        url,
        available: Boolean(url),
      };
    }),
    prints: raw.packs || [],
    rawFields: raw,
    sourceIds: saved.sourceIds || {},
  };
}