import { useEffect, useState } from "react";
import { resolveSiteImage } from "../../utils/siteImages";

// Only read tiny, locally-generated preview metadata. The full card catalogue
// is loaded on the actual card search page, not for the home page.
export default function ThemeFeaturedCards({ game, navigate, cardsRoute }) {
  const [cards, setCards] = useState([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const base = String(import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
    fetch(`${base}data/theme-featured/${game}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Preview HTTP ${response.status}`);
        return response.json();
      })
      .then((rows) => { if (active && Array.isArray(rows)) setCards(rows.slice(0, 6)); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [game]);

  if (!cards.length) {
    return <div className="mt-unified-empty">
      <p>{error ? "精選卡牌暫時無法載入。" : "正在整理精選卡牌…"}</p>
      <button type="button" className="secondary-btn" onClick={() => navigate?.(cardsRoute)}>前往卡牌資料庫 ↗</button>
    </div>;
  }

  return <div className="latest-card-grid mt-unified-card-grid">
    {cards.map((card, index) => {
      const src = resolveSiteImage(card.imageUrl);
      return <button type="button" className="latest-card-item" key={`${card.number}-${index}`} onClick={() => navigate?.(cardsRoute)}>
        <div className="latest-card-image">
          {src ? <img src={src} alt={card.name || card.number || "卡牌"} loading="lazy" />
            : <div className="latest-card-placeholder"><strong>{card.name || "卡牌"}</strong><span>{card.number}</span></div>}
        </div>
        <div className="latest-card-info"><strong>{card.name || card.number || "卡牌"}</strong><span>{card.number || "—"} · {card.rarity || "稀有度未收錄"}</span></div>
      </button>;
    })}
  </div>;
}
