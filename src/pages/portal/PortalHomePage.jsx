const features = [
  { code: "HP", id: "games/harry-potter", subtitle: "魔法典籍", title: "Harry Potter TCG", text: "探索咒語與角色，查閱卡牌效果與系列收藏。", className: "mt-world-hp" },
  { code: "UA", id: "games/union-arena", subtitle: "熱血競技", title: "UNION ARENA", text: "搜尋作品、對戰屬性、卡圖版本與商品情報。", className: "mt-world-ua" },
  { code: "OP", id: "games/one-piece", subtitle: "偉大航道", title: "ONE PIECE", text: "按角色、顏色與能力，尋找下一張關鍵卡。", className: "mt-world-op" },
  { code: "VG", id: "games/vanguard", subtitle: "科技對戰", title: "Vanguard", text: "收錄歷代先導者卡牌、卡包、規則與問答。", className: "mt-world-vg" },
];

export default function PortalHomePage({ navigate }) {
  return (
    <div className="portal-home-page mt-portal-page">
      <section className="mt-portal-hero" aria-labelledby="mt-home-title">
        <div className="mt-portal-content">
          <p className="mt-kicker">MTS' CARD GAME LIBRARY · THE CARD UNIVERSE</p>
          <h1 id="mt-home-title">卡牌世界，<span>從這裏展開。</span></h1>
          <p className="mt-portal-lead">以繁體中文探索 Harry Potter、UNION ARENA、ONE PIECE 與 Vanguard。從卡名、卡號到卡牌能力，將查詢、比較與收藏帶回同一個地方。</p>
          <div className="mt-portal-actions">
            <button className="mt-button mt-button-primary" type="button" onClick={() => navigate("games")}>探索全部資料庫 <span aria-hidden="true">↗</span></button>
            <span className="mt-portal-count"><b>04</b> 款卡牌遊戲 <span>·</span> 一個入口</span>
          </div>
        </div>
        <div className="mt-portal-orbit" aria-hidden="true"><span>HP</span><span>UA</span><span>OP</span><span>VG</span><strong>MTS'</strong></div>
      </section>
      <section className="mt-world-section" aria-labelledby="mt-worlds-heading">
        <div className="mt-section-intro"><div><p className="mt-kicker">CHOOSE YOUR UNIVERSE</p><h2 id="mt-worlds-heading">選擇你的卡牌世界</h2></div><p>每個遊戲擁有獨立的視覺主題與搜尋入口。</p></div>
        <div className="mt-world-grid">
          {features.map((game, i) => (
            <button type="button" key={game.id} className={`mt-world-card ${game.className}`} onClick={() => navigate(game.id)} aria-label={`進入 ${game.title} 資料庫`}>
              <span className="mt-world-index">0{i + 1} / 04</span><span className="mt-world-emblem" aria-hidden="true">{game.code}</span>
              <small>{game.subtitle}</small><strong>{game.title}</strong><span className="mt-world-description">{game.text}</span>
              <span className="mt-world-link">進入資料庫 <span aria-hidden="true">↗</span></span>
            </button>
          ))}
        </div>
      </section>
      <section className="mt-portal-bottom"><span className="mt-kicker">COLLECT · DISCOVER · PLAY</span><p>資料庫持續整理中。卡牌內容與規則判定請以各遊戲官方最新公布為準。</p></section>
    </div>
  );
}
