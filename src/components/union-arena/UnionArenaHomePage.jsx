import ThemeFeaturedCards from "../common/ThemeFeaturedCards";

const BASE = "games/union-arena";
const features = [
  { code: "01 / CARDS", title: "卡牌搜尋", detail: "依作品、卡名、卡號、特徵、稀有度與效果精準查卡。", route: "cards", action: "查詢卡牌" },
  { code: "02 / PRODUCTS", title: "商品情報", detail: "了解參戰作品、卡包系列、商品名稱及收錄卡片。", route: "products", action: "探索商品" },
  { code: "03 / DECKS", title: "牌組整理", detail: "由卡牌資料出發，建立適合自己玩法的構築方向。", route: "decks", action: "前往牌組" },
];

export default function UnionArenaHomePage({ navigate }) {
  const go = (segment) => navigate?.(`${BASE}/${segment}`);
  return <div className="mt-hp-page mt-unified-home mt-unified-ua">
    <section className="hero-section mt-hp-hero mt-unified-hero">
      <div className="hero-copy mt-hp-copy">
        <p className="mt-kicker">UNION ARENA · BATTLE ARCHIVE</p>
        <h1>掌握對戰情報，<span>讓下一張卡成為王牌。</span></h1>
        <p>統一的卡牌資料入口，提供繁體中文查詢、卡號比對、作品收錄與詳細效果。探索你喜歡的作品，為下一場對戰做好準備。</p>
        <div className="hero-actions"><button type="button" className="primary-btn" onClick={() => go("cards")}>進入卡牌資料庫 ↗</button><button type="button" className="secondary-btn" onClick={() => go("products")}>查看商品情報</button></div>
        <div className="mt-hp-meta"><span>◆ 作品與系列</span><span>◆ 卡號與稀有度</span><span>◆ 卡牌效果檢索</span></div>
      </div>
      <div className="mt-home-art mt-home-art-ua" aria-hidden="true"><span className="mt-art-top">THE BATTLEFIELD</span><strong>U<span>/</span>A</strong><b>ARENA</b><small>TACTICS · CARDS · BATTLE</small></div>
    </section>
    <section className="section-block mt-hp-samples mt-unified-samples">
      <div className="section-heading"><span>THE COLLECTION</span><h2>精選對戰卡牌</h2><p>由本站已收錄、可顯示的卡圖挑選卡片，點擊後進入卡牌搜尋。</p></div>
      <ThemeFeaturedCards game="ua" navigate={navigate} cardsRoute={`${BASE}/cards`} />
    </section>
    <section className="section-block mt-hp-features mt-unified-features"><div className="section-heading"><span>YOUR LIBRARY</span><h2>一站式對戰卡牌資料</h2></div>
      <div className="info-grid">{features.map((item)=><button type="button" className="info-card" key={item.code} onClick={()=>go(item.route)}><span>{item.code}</span><h3>{item.title}</h3><p>{item.detail}</p><b>{item.action} ↗</b></button>)}</div>
    </section>
  </div>;
}
