import { useMemo, useState } from "react";
import { loadVanguardArticles } from "../../data/vanguardData";
import { normalizeLocaleSearch } from "../../utils/localeSearch";
import { formatNumber, useVanguardResource, VanguardState } from "./VanguardShared";
import "./vanguard-sections.css";

export default function VanguardNewsPage({ navigate }) {
  const resource = useVanguardResource(loadVanguardArticles);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(12);
  const items = useMemo(() => {
    const normalizedQuery = normalizeLocaleSearch(query);
    const source = Array.isArray(resource.data) ? resource.data : [];
    return source.filter((entry) => {
      if (!entry || !["公告", "新聞", "原站資料"].includes(entry.category)) return false;
      return !normalizedQuery || normalizeLocaleSearch([
        entry.title, entry.text, entry.category, entry.date,
      ].filter(Boolean).join(" ")).includes(normalizedQuery);
    });
  }, [resource.data, query]);

  return (
    <div className="vg-page vg-unified-section">
      <section className="vg-unified-intro">
        <p className="vg-unified-kicker">VANGUARD / ARCHIVE</p>
        <h1>最新消息</h1>
        <p>此區展示既有的歷史公告與原站資料存檔，並非即時新聞。正式規則、賽事與產品資訊請以官方最新公布為準。</p>
        <div className="vg-unified-actions">
          <button type="button" onClick={() => navigate?.("games/vanguard/rules")}>規則與問答 ↗</button>
          <button type="button" className="vg-unified-secondary" onClick={() => navigate?.("games/vanguard/products")}>查看商品情報</button>
        </div>
      </section>
      <VanguardState {...resource}>
        <section className="vg-unified-content">
          <div className="vg-unified-heading">
            <div><span>ARCHIVE INDEX</span><h2>歷史公告與資料</h2></div>
            <span className="vg-unified-counter">共 {formatNumber(items.length)} 篇</span>
          </div>
          <label className="vg-unified-search">
            <span>搜尋存檔</span>
            <input type="search" placeholder="搜尋公告標題、分類或內文…" value={query}
              onChange={(event) => { setQuery(event.target.value); setVisibleCount(12); }} />
          </label>
          {items.length ? (
            <>
              <div className="vg-unified-news-grid">
                {items.slice(0, visibleCount).map((item, index) => (
                  <article key={item.id || `${item.title}-${index}`} className="vg-unified-news-card">
                    <div className="vg-unified-news-meta">
                      <span>{item.category || "資料存檔"}</span>
                      <time>{item.date || "日期未收錄"}</time>
                    </div>
                    <h3>{item.title || "未命名資料"}</h3>
                    <p>{String(item.text || "已保存歷史資料，請前往規則與問答查閱。").slice(0, 135)}{String(item.text || "").length > 135 ? "…" : ""}</p>
                    <button type="button" onClick={() => navigate?.("games/vanguard/rules")}>前往資料存檔 ↗</button>
                  </article>
                ))}
              </div>
              {visibleCount < items.length && (
                <button type="button" className="vg-unified-load-more" onClick={() => setVisibleCount((n) => n + 12)}>顯示更多存檔</button>
              )}
            </>
          ) : (
            <div className="vg-unified-empty">目前沒有符合搜尋條件的歷史公告。可前往規則與問答檢視已收錄文章。</div>
          )}
        </section>
      </VanguardState>
    </div>
  );
}
