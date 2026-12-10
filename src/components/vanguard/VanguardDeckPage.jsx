import "./vanguard-sections.css";

export default function VanguardDeckPage({ navigate }) {
  return (
    <div className="vg-page vg-unified-section">
      <section className="vg-unified-intro">
        <p className="vg-unified-kicker">VANGUARD / DECKS</p>
        <h1>牌組整理</h1>
        <p>以系列、國家及卡牌能力為索引，方便之後整理對戰構築和牌組收藏。目前沒有已核實的玩家牌組清單，先提供現有卡牌資料的入口。</p>
        <div className="vg-unified-actions">
          <button type="button" onClick={() => navigate?.("games/vanguard/cards")}>搜尋卡牌 ↗</button>
          <button type="button" className="vg-unified-secondary" onClick={() => navigate?.("games/vanguard/products")}>查看商品情報</button>
        </div>
      </section>
      <section className="vg-unified-content">
        <div className="vg-unified-heading"><div><span>DECK WORKSPACE</span><h2>你的構築資料入口</h2></div></div>
        <div className="vg-unified-status-grid">
          <article><span>01 / BUILD</span><h3>卡牌搜尋</h3><p>按卡名、卡號、國家、集團與能力，找出構築需要的卡牌。</p><button type="button" onClick={() => navigate?.("games/vanguard/cards")}>進入卡牌資料庫 ↗</button></article>
          <article><span>02 / COLLECTION</span><h3>收錄商品</h3><p>查看已整理的系列、卡包及商品收錄資訊。</p><button type="button" onClick={() => navigate?.("games/vanguard/products")}>前往商品情報 ↗</button></article>
          <article><span>03 / REFERENCE</span><h3>規則參考</h3><p>構築前可以查閱歷史規則文章及原站問答存檔。</p><button type="button" onClick={() => navigate?.("games/vanguard/rules")}>規則與問答 ↗</button></article>
        </div>
        <p className="vg-unified-note">完整牌組建立、儲存與分享功能尚未開放，並未新增或修改卡牌資料。</p>
      </section>
    </div>
  );
}
