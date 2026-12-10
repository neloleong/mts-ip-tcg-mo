const HP_BASE = "games/harry-potter";
const UA_BASE = "games/union-arena";
const OP_BASE = "games/one-piece";
const VG_BASE = "games/vanguard";

const mainNavItems = [
  { id: "home", label: "總首頁", short: "總站" },
  { id: "games", label: "遊戲總覽" },
  { id: HP_BASE, label: "哈利波特" },
  { id: UA_BASE, label: "UNION ARENA" },
  { id: OP_BASE, label: "ONE PIECE" },
  { id: VG_BASE, label: "Vanguard" },
];

const gameNavItems = {
  [HP_BASE]: [
    { id: HP_BASE, label: "遊戲首頁" },
    { id: `${HP_BASE}/cards`, label: "卡牌資料庫" },
    { id: `${HP_BASE}/products`, label: "商品情報" },
    { id: `${HP_BASE}/news`, label: "最新消息" },
    { id: `${HP_BASE}/events`, label: "活動資訊" },
    { id: `${HP_BASE}/decks`, label: "牌組整理" },
    { id: `${HP_BASE}/about`, label: "關於資料庫" },
  ],
  [UA_BASE]: [
    { id: UA_BASE, label: "遊戲首頁" },
    { id: `${UA_BASE}/cards`, label: "卡牌資料庫" },
    { id: `${UA_BASE}/products`, label: "商品情報" },
    { id: `${UA_BASE}/news`, label: "最新消息" },
    { id: `${UA_BASE}/events`, label: "活動資訊" },
    { id: `${UA_BASE}/decks`, label: "牌組整理" },
    { id: `${UA_BASE}/about`, label: "關於資料庫" },
  ],
  [OP_BASE]: [
    { id: OP_BASE, label: "遊戲首頁" },
    { id: `${OP_BASE}/cards`, label: "卡牌資料庫" },
    { id: `${OP_BASE}/products`, label: "商品情報" },
    { id: `${OP_BASE}/news`, label: "最新消息" },
    { id: `${OP_BASE}/events`, label: "活動資訊" },
    { id: `${OP_BASE}/decks`, label: "牌組整理" },
    { id: `${OP_BASE}/about`, label: "關於資料庫" },
  ],
  [VG_BASE]: [
    { id: VG_BASE, label: "遊戲首頁" },
    { id: `${VG_BASE}/cards`, label: "卡牌資料庫" },
    { id: `${VG_BASE}/products`, label: "商品情報" },
    { id: `${VG_BASE}/news`, label: "最新消息" },
    { id: `${VG_BASE}/events`, label: "活動資訊" },
    { id: `${VG_BASE}/decks`, label: "牌組整理" },
    { id: `${VG_BASE}/about`, label: "關於資料庫" },
  ],
};

function getActiveGame(page = "") {
  return Object.keys(gameNavItems).find((base) => page === base || page.startsWith(`${base}/`)) || "";
}

export default function Header({ currentPage, navigate }) {
  const activeBase = getActiveGame(currentPage);
  return (
    <header className="site-header mt-site-header">
      <div className="site-header-inner">
        <button type="button" className="site-brand" onClick={() => navigate("home")} aria-label="返回 MTS 卡牌遊戲資料庫總首頁">
          <span className="site-brand-title">MTS<span className="mt-brand-star">✦</span></span>
          <span className="site-brand-subtitle">CARD GAME LIBRARY <small>中文卡牌資料庫</small></span>
        </button>
        <nav className="site-nav" aria-label="網站主要導覽">
          {mainNavItems.map((item) => {
            const active = currentPage === item.id || (activeBase && item.id === activeBase);
            return (
              <button key={item.id} type="button" className={active ? "nav-link active" : "nav-link"} aria-current={active ? "page" : undefined} onClick={() => navigate(item.id)}>
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
      {activeBase && (
        <div className="section-nav-wrap">
          <nav className="section-nav" aria-label="遊戲分類導覽">
            {gameNavItems[activeBase].map((item) => (
              <button key={item.id} type="button" className={currentPage === item.id ? "section-link active" : "section-link"} aria-current={currentPage === item.id ? "page" : undefined} onClick={() => navigate(item.id)}>
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
