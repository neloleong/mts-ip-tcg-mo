import { normalizeLocaleSearch } from "../../utils/localeSearch";
import { buildUnionArenaIndex, toUASearchTokens, matchUnionArenaIndex, shouldClearLinkedProductScope, stripUnionArenaProductParams, resolveUAProduct, uaRenderKey } from "../../utils/unionArenaSearch";
import { resolveSiteImage } from "../../utils/siteImages";
import { useEffect, useMemo, useState } from "react";
import UnionArenaCardModal from "./UnionArenaCardModal";
import "./UnionArenaCardListPage.v13.css";

const CARD_DATA_URL = "/data/union-arena-jp/cards.zh.json";
const ALL_VALUE = "all";
const PAGE_SIZE = 60;

function safeText(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeCompare(value) {
  return normalizeLocaleSearch(value);
}

function getProductParamsFromHash() {
  const hash = window.location.hash || "";
  const queryString = hash.includes("?") ? hash.split("?")[1] : "";
  const params = new URLSearchParams(queryString);

  return {
    product: safeText(params.get("product")),
    code: safeText(params.get("code")),
    name: safeText(params.get("name"))
  };
}

function getInitialProductFilter() {
  const params = getProductParamsFromHash();
  return params.product || params.code || params.name || ALL_VALUE;
}

function getImageSrc(card) {
  // Legacy local filenames merge base and parallel artworks. Only verified URL mappings are safe.
  return resolveSiteImage(card.imageUrl);
}

function buildOptions(cards, getter, defaultLabel = "全部") {
  const map = new Map();

  cards.forEach((card) => {
    const value = safeText(getter(card));

    if (!value) return;

    if (!map.has(value)) {
      map.set(value, value);
    }
  });

  return [
    { value: ALL_VALUE, label: defaultLabel },
    ...Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "ja"))
  ];
}

function buildProductOptions(cards) {
  const map = new Map();

  cards.forEach((card) => {
    const id = safeText(card.productId || card.productCode || card.productNameZh || card.productNameJp);
    const label = safeText(card.productNameZh || card.productNameJp || card.productCode || card.productId);

    if (!id) return;

    if (!map.has(id)) {
      map.set(id, label);
    }


  });

  return [
    { value: ALL_VALUE, label: "全部商品" },
    ...Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "ja"))
  ];
}

function normalizeCard(row, index) {
  return {
    renderKey: uaRenderKey(row, index),
    id: safeText(row.id) || safeText(row.cardNo) || `ua-card-${index}`,

    productId: safeText(row.productId || row.product_id || row.product || row.seriesId),
    productCode: safeText(row.productCode || row.product_code || row.code || row.seriesCode),
    productNameJp: safeText(row.productNameJp || row.product_name_jp || row.seriesNameJp),
    productNameZh: safeText(row.productNameZh || row.product_name_zh || row.seriesNameZh),

    cardNo: safeText(row.cardNo),
    cardCode: safeText(row.cardCode),

    nameJp: safeText(row.nameJp),
    nameKanaJp: safeText(row.nameKanaJp),
    nameZh: safeText(row.nameZh),

    rarity: safeText(row.rarity),

    cardTypeJp: safeText(row.cardTypeJp),
    cardTypeZh: safeText(row.cardTypeZh),

    colorJp: safeText(row.colorJp),
    colorZh: safeText(row.colorZh),

    cost: safeText(row.cost),
    ap: safeText(row.ap),
    bp: safeText(row.bp),
    generatedEnergy: safeText(row.generatedEnergy),

    featureJp: safeText(row.featureJp),
    featureZh: safeText(row.featureZh),

    effectJp: safeText(row.effectJp),
    effectZh: safeText(row.effectZh),

    triggerJp: safeText(row.triggerJp),
    triggerZh: safeText(row.triggerZh),
    triggerTypeZh: safeText(row.triggerTypeZh),

    imageFile: safeText(row.imageFile),
    imageUrl: safeText(row.imageUrl),
    sourceUrl: safeText(row.sourceUrl),

    enrichedStatus: safeText(row.enrichedStatus),
    translationStatus: safeText(row.translationStatus),
    searchText: safeText(row.searchText)
  };
}

function cardMatchesProduct(card, selectedProduct) {
  if (selectedProduct === ALL_VALUE) return true;
  return (card.productId || card.productCode || card.productNameZh || card.productNameJp) === selectedProduct;
}

function UnionArenaCardListPage() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // MTS-UA-SCOPE-FIX-v1.2: auto-release deep-linked product only on free-text search.
  const [productScopeFromLink, setProductScopeFromLink] = useState(() => getInitialProductFilter() !== ALL_VALUE);
  const [productId, setProductId] = useState(getInitialProductFilter);
  const [urlProductParams, setUrlProductParams] = useState(getProductParamsFromHash);
  const [rarity, setRarity] = useState(ALL_VALUE);
  const [cardType, setCardType] = useState(ALL_VALUE);
  const [feature, setFeature] = useState(ALL_VALUE);
  const [selectedCard, setSelectedCard] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadCards() {
      setLoading(true);
      setLoadError("");

      try {
        const response = await fetch(CARD_DATA_URL);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("cards.zh.json 格式不是 array");
        }

        if (!cancelled) {
          setCards(data.map(normalizeCard));
        }
      } catch (error) {
        console.error("Failed to load UNION ARENA cards:", error);

        if (!cancelled) {
          setCards([]);
          setLoadError(
            "讀取 UNION ARENA cards.zh.json 失敗。請確認 public/data/union-arena-jp/cards.zh.json 已存在。"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCards();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleHashProductChange() {
      const nextParams = getProductParamsFromHash();
      setUrlProductParams(nextParams);
      setProductId(nextParams.product || nextParams.code || nextParams.name || ALL_VALUE);
      setProductScopeFromLink(Boolean(nextParams.product || nextParams.code || nextParams.name));
    }

    window.addEventListener("hashchange", handleHashProductChange);

    return () => {
      window.removeEventListener("hashchange", handleHashProductChange);
    };
  }, []);

  const productOptions = useMemo(() => buildProductOptions(cards), [cards]);

  const canonicalProduct = useMemo(() => {
    if (productId === ALL_VALUE) return ALL_VALUE;
    return resolveUAProduct(cards, productId, productScopeFromLink ? urlProductParams : {}, normalizeCompare);
  }, [cards, productId, productScopeFromLink, urlProductParams]);

  const rarityOptions = useMemo(
    () => buildOptions(cards, (card) => card.rarity, "全部稀有度"),
    [cards]
  );

  const typeOptions = useMemo(
    () =>
      buildOptions(
        cards,
        (card) => card.cardTypeZh || card.cardTypeJp,
        "全部類型"
      ),
    [cards]
  );

  const featureOptions = useMemo(
    () =>
      buildOptions(
        cards,
        (card) => card.featureZh || card.featureJp,
        "全部特徵"
      ),
    [cards]
  );

  const activeProductLabel = useMemo(() => {
    if (productId === ALL_VALUE) return "";

    const matchedOption = productOptions.find((item) => item.value === canonicalProduct);
    return (
      matchedOption?.label ||
      urlProductParams.name ||
      urlProductParams.code ||
      urlProductParams.product ||
      productId
    );
  }, [productId, canonicalProduct, productOptions, urlProductParams]);

  // Search once against a precomputed card index, not on every render.
  const searchIndex = useMemo(() => buildUnionArenaIndex(cards, normalizeLocaleSearch), [cards]);
  const filteredCards = useMemo(() => {
    const queryTokens = toUASearchTokens(normalizeLocaleSearch(appliedKeyword));

    return cards.filter((card, index) => {

      const matchKeyword = matchUnionArenaIndex(searchIndex[index], queryTokens);
      const matchProduct = cardMatchesProduct(card, canonicalProduct);
      const matchRarity = rarity === ALL_VALUE || card.rarity === rarity;

      const currentType = card.cardTypeZh || card.cardTypeJp;
      const matchType = cardType === ALL_VALUE || currentType === cardType;

      const currentFeature = card.featureZh || card.featureJp;
      const matchFeature = feature === ALL_VALUE || currentFeature === feature;

      return (
        matchKeyword &&
        matchProduct &&
        matchRarity &&
        matchType &&
        matchFeature
      );
    });
  }, [cards, searchIndex, appliedKeyword, canonicalProduct, rarity, cardType, feature]);

  // Typing applies after a short debounce; the Search button / Enter applies immediately.
  useEffect(() => {
    const timer = setTimeout(() => setAppliedKeyword(keyword.trim()), 150);
    return () => clearTimeout(timer);
  }, [keyword]);
  useEffect(() => { setVisibleCount(PAGE_SIZE); setSelectedCard(null); }, [appliedKeyword, productId, urlProductParams, rarity, cardType, feature]);

  // Strip product deep-link parameters without a hashchange/scroll-to-top.
  function releaseProductHashScope() {
    const currentHash = window.location.hash;
    const nextHash = stripUnionArenaProductParams(currentHash);
    if (nextHash !== currentHash) {
      window.history.replaceState(window.history.state, "",
        window.location.pathname + window.location.search + nextHash);
    }
  }

  function clearProductScope() {
    setProductId(ALL_VALUE);
    setUrlProductParams({product:"", code:"", name:""});
    setProductScopeFromLink(false);
    releaseProductHashScope();
  }

  function resetFilters() {
    setKeyword("");
    setAppliedKeyword("");
    setProductScopeFromLink(false);
    setProductId(ALL_VALUE);
    setUrlProductParams({
      product: "",
      code: "",
      name: ""
    });
    setRarity(ALL_VALUE);
    setCardType(ALL_VALUE);
    setFeature(ALL_VALUE);

    releaseProductHashScope();
  }

  return (
    <section className="page-section union-arena-card-list-page">
      <div className="section-heading">
        <p className="eyebrow">UNION ARENA</p>
        <h1>卡牌列表</h1>
        <p>
          搜尋 UNION ARENA 日文版卡牌資料。卡牌資料保留日文原文，
          並加入中文欄位作玩家查詢與收藏參考。
        </p>
      </div>

      {activeProductLabel && (
        <div className="result-bar ua-active-product-bar">
          <strong>目前商品：{activeProductLabel}</strong>
          <button type="button" className="secondary-btn" onClick={clearProductScope}>
            在全部商品中搜尋
          </button>
        </div>
      )}

      <div className="ua-filter-panel ua-card-search-panel">
        <label className="ua-keyword-field">
          <span>關鍵字搜尋</span>
          <input
            value={keyword}
            onChange={(event) => {
              const text = event.target.value;
              setKeyword(text);
              // A product link must never silently limit a new global search.
              if (shouldClearLinkedProductScope(text, productScopeFromLink)) clearProductScope();
            }}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); setAppliedKeyword(keyword.trim()); } }}
            placeholder="輸入卡名、卡號、商品、效果文字、特徵..."
          />
          <small>輸入即搜尋，支援繁／簡中文、日文、部分卡號及多個關鍵字。
            {productId !== ALL_VALUE
              ? ` 目前範圍：${activeProductLabel}（${productScopeFromLink ? "輸入搜尋字時會自動切換至全部商品" : "只搜尋所選商品"}）。`
              : ` 目前搜尋全部商品，共 ${cards.length.toLocaleString("zh-Hant")} 張卡牌。`}
          </small>
        </label>

        <label>
          <span>商品</span>
          <select
            value={canonicalProduct || ""}
            onChange={(event) => {
              setProductScopeFromLink(false);
              releaseProductHashScope();
              setProductId(event.target.value);
              setUrlProductParams({
                product: event.target.value,
                code: "",
                name: ""
              });
            }}
          >
            {!canonicalProduct && <option value="" disabled>找不到指定商品</option>}
            {productOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>稀有度</span>
          <select
            value={rarity}
            onChange={(event) => setRarity(event.target.value)}
          >
            {rarityOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>類型</span>
          <select
            value={cardType}
            onChange={(event) => setCardType(event.target.value)}
          >
            {typeOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>特徵</span>
          <select
            value={feature}
            onChange={(event) => setFeature(event.target.value)}
          >
            {featureOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <div className="ua-filter-actions">
          <button type="button" className="primary-btn" onClick={() => setAppliedKeyword(keyword.trim())}>
            搜尋
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={resetFilters}
          >
            重設
          </button>
          {productId !== ALL_VALUE && (
            <button type="button" className="secondary-btn" onClick={clearProductScope}>
              搜尋全部商品
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="result-bar">
          <strong>正在讀取 UNION ARENA 卡牌資料……</strong>
        </div>
      )}

      {loadError && (
        <div className="notice-box warning">
          <strong>資料讀取失敗</strong>
          <p>{loadError}</p>
        </div>
      )}

      {!loading && !loadError && (
        <div className="result-bar">
          <strong aria-live="polite">搜尋結果：{filteredCards.length} 張（資料庫共 {cards.length.toLocaleString("zh-Hant")} 張）</strong>
        </div>
      )}

      {!loading && !loadError && filteredCards.length === 0 && (
        <div className="notice-box warning" role="status">
          <strong>沒有符合條件的卡牌</strong>
          <p>搜尋會同時套用商品、稀有度、類型及特徵。請嘗試較短的字詞，或清除篩選條件。</p>
          <button type="button" className="secondary-btn" onClick={resetFilters}>清除全部條件</button>
        </div>
      )}

      <div className="ua-card-grid ua-card-grid-rich">
        {filteredCards.slice(0, visibleCount).map((card) => {
          const imageSrc = getImageSrc(card);

          return (
            <article
              className="ua-card"
              data-ua-card-no={card.cardNo}
              data-ua-product={card.productCode}
              key={card.renderKey}
              onClick={() => setSelectedCard(card)}
            >
              <div className="ua-card-image">
                {imageSrc ? (
                  <img
                    src={imageSrc}
                    alt={card.nameJp || card.cardNo}
                    loading="lazy"
                  />
                ) : (
                  <span>暫無圖片</span>
                )}
              </div>

              <div className="ua-card-body">
                <div className="ua-card-topline">
                  <span className="ua-card-no">{card.cardNo || "No."}</span>

                  {card.rarity && (
                    <span className="ua-rarity-badge">{card.rarity}</span>
                  )}
                </div>

                <h2>{card.nameZh || card.nameJp || "未命名卡牌"}</h2>

                {card.nameJp && card.nameZh !== card.nameJp && (
                  <p className="ua-card-jp-name">{card.nameJp}</p>
                )}

                <div className="ua-card-meta">
                  {(card.cardTypeZh || card.cardTypeJp) && (
                    <span>{card.cardTypeZh || card.cardTypeJp}</span>
                  )}

                  {(card.featureZh || card.featureJp) && (
                    <span>{card.featureZh || card.featureJp}</span>
                  )}
                </div>

                <div className="ua-card-stats">
                  {card.cost && <span>Cost {card.cost}</span>}
                  {card.ap && <span>AP {card.ap}</span>}
                  {card.bp && <span>BP {card.bp}</span>}
                </div>

                {(card.effectZh && card.effectZh !== "-") || card.triggerZh ? (
                  <p className="ua-card-preview-text">
                    {card.effectZh && card.effectZh !== "-"
                      ? card.effectZh
                      : card.triggerZh}
                  </p>
                ) : (
                  <p className="ua-card-preview-text muted">無效果文字</p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!loading && !loadError && filteredCards.length > visibleCount && (
        <div style={{display:"flex",justifyContent:"center",padding:"24px 0"}}>
          <button type="button" className="secondary-btn" onClick={() => setVisibleCount(n => n + PAGE_SIZE)}>
            顯示更多卡牌（{Math.min(visibleCount, filteredCards.length)} / {filteredCards.length}）
          </button>
        </div>
      )}


      {selectedCard && (
        <UnionArenaCardModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      )}
    </section>
  );
}

export default UnionArenaCardListPage;
