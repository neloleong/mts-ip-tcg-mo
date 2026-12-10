import { resolveSiteImage } from "../../utils/siteImages";
import { sampleCards } from "../../data/cards";

const HP_BASE = "games/harry-potter";

export default function HarryPotterHomePage({ navigate }) {
  const latestCards = sampleCards.slice(0, 6);
  return (
    <div className="mt-hp-page mt-unified-home mt-unified-hp">
      <section className="hero-section mt-hp-hero">
        <div className="hero-copy mt-hp-copy">
          <span className="mt-kicker">THE WIZARDING ARCHIVE · 卡牌典藏室</span>
          <h1>翻開魔法典籍，<span>尋找你的下一張卡。</span></h1>
          <p>以繁體中文整理 Harry Potter TCG 的角色、咒語、卡牌能力、商品情報及規則筆記。每一次搜尋，都像翻開一本新的魔法書。</p>
          <div className="hero-actions">
            <button type="button" className="primary-btn" onClick={() => navigate?.(`${HP_BASE}/cards`)}>進入卡牌典藏 <span aria-hidden="true">↗</span></button>
            <button type="button" className="secondary-btn" onClick={() => navigate?.(`${HP_BASE}/products`)}>查看商品情報</button>
          </div>
          <div className="mt-hp-meta"><span>✦ 中文卡牌檢索</span><span>✦ 效果與規則</span><span>✦ 系列收藏</span></div>
        </div>
        <div className="mt-hp-book" aria-hidden="true"><div className="mt-hp-book-inner"><small>THE ARCHIVE</small><strong>H</strong><span>CARDS · SPELLS · STORIES</span></div></div>
      </section>
      <section className="section-block mt-hp-samples">
        <div className="section-heading"><span>THE COLLECTION</span><h2>精選典藏卡牌</h2><p>由資料庫挑選的卡牌，點擊後可進入完整列表。</p></div>
        <div className="latest-card-grid">
          {latestCards.map((card) => {
            const source = resolveSiteImage(card.image, card.imageUrl);
            return (
              <button type="button" key={card.id} className="latest-card-item" onClick={() => navigate?.(`${HP_BASE}/cards`)}>
                <div className="latest-card-image">{source ? <img src={source} alt={card.nameZh || card.cardNo} loading="lazy" /> : <div className="latest-card-placeholder"><strong>{card.nameZh}</strong><span>{card.cardNo}</span></div>}</div>
                <div className="latest-card-info"><strong>{card.nameZh}</strong><span>{card.cardNo} · {card.rarity || "稀有度未收錄"}</span></div>
              </button>
            );
          })}
        </div>
      </section>
      <section className="section-block mt-hp-features">
        <div className="section-heading"><span>YOUR LIBRARY</span><h2>一站式魔法卡牌資料</h2></div>
        <div className="info-grid">
          <button type="button" className="info-card" onClick={() => navigate?.(`${HP_BASE}/cards`)}><span>01 / CARDS</span><h3>卡牌搜尋</h3><p>依卡號、名稱、學院、類型與能力找卡。</p><b>查詢卡牌 ↗</b></button>
          <button type="button" className="info-card" onClick={() => navigate?.(`${HP_BASE}/products`)}><span>02 / PRODUCTS</span><h3>商品典藏</h3><p>起始牌組、補充包與特典卡的系列整理。</p><b>探索商品 ↗</b></button>
          <button type="button" className="info-card" onClick={() => navigate?.(`${HP_BASE}/decks`)}><span>03 / DECKS</span><h3>牌組整理</h3><p>搭配資料庫查詢，記錄自己的收藏方向。</p><b>前往牌組 ↗</b></button>
        </div>
      </section>
    </div>
  );
}
