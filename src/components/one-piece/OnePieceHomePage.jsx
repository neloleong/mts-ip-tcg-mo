import ThemeFeaturedCards from "../common/ThemeFeaturedCards";

const BASE = "games/one-piece";
const features = [
  { code: "01 / CARDS", title: "卡牌搜尋", detail: "以卡名、卡號、顏色、特徵與效果探索卡牌。", route: "cards", action: "查詢卡牌" },
  { code: "02 / PRODUCTS", title: "商品情報", detail: "整理補充包、起始牌組及其他商品的收錄資訊。", route: "products", action: "探索商品" },
  { code: "03 / DECKS", title: "牌組整理", detail: "規劃你的航海隊伍與對戰策略，逐步建立收藏。", route: "decks", action: "前往牌組" },
];

export default function OnePieceHomePage({ navigate }) {
  const go = (segment) => navigate?.(`${BASE}/${segment}`);
  return <div className="mt-hp-page mt-unified-home mt-unified-op">
    <section className="hero-section mt-hp-hero mt-unified-hero">
      <div className="hero-copy mt-hp-copy">
        <p className="mt-kicker">ONE PIECE · GRAND LINE ARCHIVE</p>
        <h1>翻開航海日誌，<span>尋找下一張夥伴卡。</span></h1>
        <p>在繁體中文卡牌資料庫裏，快速查詢卡名、卡號、效果、顏色與特徵；從第一張卡開始，探索更多商品與對戰可能。</p>
        <div className="hero-actions"><button type="button" className="primary-btn" onClick={() => go("cards")}>進入卡牌資料庫 ↗</button><button type="button" className="secondary-btn" onClick={() => go("products")}>查看商品情報</button></div>
        <div className="mt-hp-meta"><span>✦ 卡牌與夥伴</span><span>✦ 顏色與特徵</span><span>✦ 卡包與收藏</span></div>
      </div>
      <div className="mt-home-art mt-home-art-op" aria-hidden="true"><span className="mt-art-top">NAVIGATION LOG</span><strong>✥</strong><b>GRAND LINE</b><small>MAP · CREW · ADVENTURE</small></div>
    </section>
    <section className="section-block mt-hp-samples mt-unified-samples">
      <div className="section-heading"><span>THE COLLECTION</span><h2>精選航海卡牌</h2><p>從已收錄的卡牌中精選可用卡圖，查看更多詳情請進入資料庫。</p></div>
      <ThemeFeaturedCards game="op" navigate={navigate} cardsRoute={`${BASE}/cards`} />
    </section>
    <section className="section-block mt-hp-features mt-unified-features"><div className="section-heading"><span>YOUR LIBRARY</span><h2>一站式航海卡牌資料</h2></div>
      <div className="info-grid">{features.map((item)=><button type="button" className="info-card" key={item.code} onClick={()=>go(item.route)}><span>{item.code}</span><h3>{item.title}</h3><p>{item.detail}</p><b>{item.action} ↗</b></button>)}</div>
    </section>
  </div>;
}
