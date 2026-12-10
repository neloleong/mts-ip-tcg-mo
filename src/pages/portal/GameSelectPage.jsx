import { games } from "../../data/games";

const themeSlugs = { "harry-potter": "hp", "union-arena": "ua", "one-piece": "op", vanguard: "vg" };
const marks = { "harry-potter": "HP", "union-arena": "UA", "one-piece": "OP", vanguard: "VG", pokemon: "PK", magic: "MTG" };

export default function GameSelectPage({ navigate }) {
  return (
    <section className="page-section game-select-page mt-select-page">
      <div className="mt-section-intro"><div><p className="mt-kicker">DATABASE / INDEX</p><h1>卡牌遊戲總覽</h1></div><p>挑選喜歡的遊戲，進入獨立的繁體中文卡牌資料庫。</p></div>
      <div className="game-grid mt-select-grid">
        {games.map((game) => {
          const open = game.status === "已開放";
          return (
            <article className={`game-card mt-select-card mt-world-${themeSlugs[game.id] || game.id}`} key={game.id}>
              <div className="game-card-top"><span className={open ? "status-badge open" : "status-badge planned"}>{game.status}</span><span className="mt-select-emblem" aria-hidden="true">{marks[game.id] || "TCG"}</span></div>
              <h2>{game.title}</h2><h3>{game.titleZh}</h3><p>{game.description}</p>
              <div className="game-card-actions">
                <button type="button" className="primary-btn" disabled={!open} onClick={() => navigate(game.route)}>{open ? "進入遊戲首頁" : "準備中"}</button>
                {open && <button type="button" className="secondary-btn" onClick={() => navigate(game.cardsRoute)}>查詢卡牌</button>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
