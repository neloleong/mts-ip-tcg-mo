import { loadVanguardSummary } from "../../data/vanguardData";
import { useVanguardResource, VanguardState, VanguardImage, VG_BASE } from "./VanguardShared";

const features = [
  { code: "01 / CARDS", title: "卡牌搜尋", detail: "依卡名、卡號、系列、國家與能力快速檢索。", route: "cards", action: "查詢卡牌" },
  { code: "02 / PRODUCTS", title: "商品情報", detail: "查閱無印、G、V、D 系列等已整理卡包資訊。", route: "products", action: "探索卡包" },
  { code: "03 / RULES", title: "規則與問答", detail: "閱讀歷史文章、規則說明與公開問答存檔。", route: "rules", action: "前往規則" },
];

export default function VanguardHomePage({ navigate }) {
  const { data, loading, error, retry } = useVanguardResource(loadVanguardSummary);
  const featured = data?.featuredCards || [];
  const go = (segment) => navigate?.(`${VG_BASE}/${segment}`);
  return <div className="vg-page mt-hp-page mt-unified-home mt-unified-vg">
    <section className="hero-section mt-hp-hero mt-unified-hero">
      <div className="hero-copy mt-hp-copy">
        <p className="mt-kicker">CARDFIGHT!! VANGUARD · CARD ARCHIVE</p>
        <h1>啟動你的先導者，<span>探索下一張關鍵卡。</span></h1>
        <p>整合歷代先導者卡片、效果、卡包及規則資料。透過繁體中文查詢與精準篩選，打造屬於你的卡牌知識庫。</p>
        <div className="hero-actions"><button type="button" className="primary-btn" onClick={() => go("cards")}>進入卡牌資料庫 ↗</button><button type="button" className="secondary-btn" onClick={() => go("products")}>查看商品情報</button></div>
        <div className="mt-hp-meta"><span>◇ 卡牌與效果</span><span>◇ 歷代系列</span><span>◇ 規則與問答</span></div>
      </div>
      <div className="mt-home-art mt-home-art-vg" aria-hidden="true"><span className="mt-art-top">UNIT LINK ESTABLISHED</span><strong>V</strong><b>VANGUARD</b><small>SCAN · SELECT · RIDE</small></div>
    </section>
    <section className="section-block mt-hp-samples mt-unified-samples">
      <div className="section-heading"><span>THE COLLECTION</span><h2>精選先導者卡牌</h2><p>保留各版本的卡號與圖片對應，點擊卡牌可前往資料庫。</p></div>
      <VanguardState loading={loading} error={error} retry={retry}>
        {featured.length ? <div className="latest-card-grid mt-unified-card-grid">
          {featured.slice(0, 6).map((card) => <button type="button" className="latest-card-item" key={card.id} onClick={() => { window.location.hash = `/${VG_BASE}/cards?card=${encodeURIComponent(card.id)}`; }}>
            <div className="latest-card-image"><VanguardImage card={card} eager /></div>
            <div className="latest-card-info"><strong>{card.name}</strong><span>{card.number} · {card.rarity || "—"}</span></div>
          </button>)}
        </div> : <div className="mt-unified-empty">精選卡牌正在整理中。<button type="button" className="secondary-btn" onClick={() => go("cards")}>前往卡牌資料庫 ↗</button></div>}
      </VanguardState>
    </section>
    <section className="section-block mt-hp-features mt-unified-features"><div className="section-heading"><span>YOUR LIBRARY</span><h2>一站式先導者卡牌資料</h2></div>
      <div className="info-grid">{features.map((item)=><button type="button" className="info-card" key={item.code} onClick={()=>go(item.route)}><span>{item.code}</span><h3>{item.title}</h3><p>{item.detail}</p><b>{item.action} ↗</b></button>)}</div>
    </section>
    <p className="vg-source-note">歷史資料來源：THE一滅寂｜先導者卡牌資料站。資料僅供參考，規則以官方最新公告為準。</p>
  </div>;
}
