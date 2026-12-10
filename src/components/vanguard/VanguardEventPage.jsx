import "./vanguard-sections.css";

export default function VanguardEventPage({ navigate }) {
  return (
    <div className="vg-page vg-unified-section">
      <section className="vg-unified-intro">
        <p className="vg-unified-kicker">VANGUARD / EVENTS</p>
        <h1>活動資訊</h1>
        <p>先導者賽事、店鋪活動和玩家交流資訊將在此整理。現階段尚未接入經核實的即時活動資料，不會列出未經確認的比賽日期。</p>
        <div className="vg-unified-actions">
          <button type="button" onClick={() => navigate?.("games/vanguard/news")}>查看歷史公告 ↗</button>
          <button type="button" className="vg-unified-secondary" onClick={() => navigate?.("games/vanguard/rules")}>規則與問答</button>
        </div>
      </section>
      <section className="vg-unified-content">
        <div className="vg-unified-heading"><div><span>EVENTS & COMMUNITY</span><h2>活動資料整理中</h2></div></div>
        <div className="vg-unified-status-grid">
          <article><span>01 / TOURNAMENTS</span><h3>官方賽事</h3><p>未來可整理經核實的賽事名稱、日期、地點及參加方式。</p></article>
          <article><span>02 / STORES</span><h3>店鋪活動</h3><p>預留店鋪交流、體驗活動及比賽資訊的整理入口。</p></article>
          <article><span>03 / PLAYERS</span><h3>玩家交流</h3><p>預留社群活動與新手教學等參考資訊。</p></article>
        </div>
        <p className="vg-unified-note">此頁為資料庫分類頁，不表示以上活動目前已舉辦或開放報名。</p>
      </section>
    </div>
  );
}
