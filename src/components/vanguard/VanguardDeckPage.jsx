// MTS-VG-DECK-STUDIO-v1.0
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadVanguardCatalog, loadVanguardCardDetails } from "../../data/vanguardData";
import { normalizeLocaleSearch } from "../../utils/localeSearch";
import {
  FORMATS, RIDE_GRADES, DEFAULT_CREST, emptyDeck, sanitizeDeck,
  countZone, normName, hasAffiliation, eligibleForFormat,
  isGUnit, inferGrade, getDeckTotals, validateDeck, canAddCard,
  classifyTrigger,
} from "../../utils/vanguardDeckRules";
import { VanguardImage, VanguardState, useVanguardResource } from "./VanguardShared";
import "./vanguard-sections.css";
import "./vanguard-deck.css";

const STORAGE_KEY = "mts-vanguard-decks-v1";
const PAGE_SIZE = 32;
const EMPTY_RIDE = { g0: "", g1: "", g2: "", g3: "", crest: "" };
const RULES_URL = "https://cf-vanguard.com/howto/fighters_rule/card/";
const TRIGGER_LABELS = {
  critical: "暴擊", draw: "抽牌", front: "前列", heal: "治癒",
  over: "超觸發", unknown: "待確認", none: "非觸發",
};

function readSaved() {
  const defaults = { D: emptyDeck("D"), V: emptyDeck("V"), P: emptyDeck("P") };
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw) for (const f of Object.keys(defaults)) defaults[f] = sanitizeDeck(raw[f], f);
  } catch { /* A corrupted old draft must not crash the page. */ }
  return defaults;
}
function downloadText(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function getFilename(format) {
  return `MTS-Vanguard-${format}-${new Date().toISOString().slice(0, 10)}`;
}
function uniqueOptions(cards, type) {
  const values = new Set();
  for (const card of cards) {
    for (const val of (type === "nation" ? card.nations : card.clans) || []) {
      if (val) values.add(String(val));
    }
  }
  return [...values].sort((a,b) => a.localeCompare(b,"zh-Hant",{numeric:true}));
}
function normalizeSearch(card) {
  return normalizeLocaleSearch([
    card.name, card.nameJp, card.number, card.pack, card.rarity,
    ...(card.nations||[]), ...(card.clans||[]), card.effect,
  ].join(" "));
}
function CardSearchItem({ card, onAdd, zone, disabled }) {
  return <article className="vg-deck-result">
    <div className="vg-deck-result-art"><VanguardImage card={card} alt={card.name} /></div>
    <div className="vg-deck-result-copy">
      <span className="vg-deck-code">{card.number || "編號未收錄"} · {card.rarity || "—"}</span>
      <strong title={card.name}>{card.name || card.nameJp || "未命名卡牌"}</strong>
      {card.nameJp && <small title={card.nameJp}>{card.nameJp}</small>}
      <span>G{card.grade || "?"} · {card.pack || "—"}</span>
      <button className="vg-deck-add" type="button" onClick={()=>onAdd(card)} disabled={disabled}>
        加入{zone.startsWith("ride:") ? ` Ride G${zone.slice(-1)}` : zone === "g" ? " G Deck" : "主牌組"} ＋
      </button>
    </div>
  </article>;
}
function DeckCardRow({ card, qty, mode, onPlus, onMinus, onOpen, trigger }) {
  return <div className="vg-deck-selected-row">
    <div className="vg-deck-selected-icon"><VanguardImage card={card} alt={card.name} /></div>
    <div className="vg-deck-selected-details">
      <span>{card.number || "—"} · G{card.grade || "?"}</span>
      <strong title={card.name}>{card.name || card.nameJp || card.id}</strong>
      <small>{TRIGGER_LABELS[trigger] || "待確認"} · {card.rarity || "—"}</small>
    </div>
    <div className="vg-deck-stepper">
      <button type="button" onClick={onMinus} aria-label={`減少 ${card.name}`}>−</button>
      <b>{qty}</b>
      {mode !== "ride" && <button type="button" onClick={onPlus} aria-label={`增加 ${card.name}`}>＋</button>}
    </div>
    {onOpen && <button type="button" className="vg-deck-info-button" onClick={onOpen} aria-label={`查看 ${card.name} 詳情`}>ⓘ</button>}
  </div>;
}
function FormatNote({ format }) {
  return <p className="vg-deck-format-note">
    {format === "D" ? "D：主牌組 50 張＋通常 5 張 Ride Deck；部分特殊 Ride Line 及 G Deck 需要額外核對。" :
      format === "V" ? "V：50 張主牌組、無 Ride Deck／G Deck；以集團及 V 標誌為基準。" :
      "P：50 張主牌組、最多 16 張 G Deck；可用歷代卡牌，但需核對集團／國家對應。"}
  </p>;
}
export default function VanguardDeckPage() {
  const resource = useVanguardResource(loadVanguardCatalog);
  const [format, setFormat] = useState("D");
  const [decks, setDecks] = useState(readSaved);
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [matchGroup, setMatchGroup] = useState(false);
  const [zone, setZone] = useState("main");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [details, setDetails] = useState({});
  const fetching = useRef(new Set());
  const mounted = useRef(true);
  const [message, setMessage] = useState("");
  const [exporting, setExporting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [selectedInfo, setSelectedInfo] = useState(null);
  const printRef = useRef(null);
  const fileRef = useRef(null);
  const deck = decks[format];
  const catalog = resource.data?.cards || [];
  const byId = useMemo(() => new Map(catalog.map(c => [c.id, c])), [catalog]);
  const enriched = useMemo(() => new Map(catalog.map(c => [c.id, details[c.id] ? {...c, ...details[c.id]} : c])),[catalog,details]);
  const writeDeck = useCallback(fn => {
    setDecks(old => ({...old,[format]: fn(old[format])}));
  }, [format]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(decks)); }
    catch { /* Private browsing and full storage should not break deck building. */ }
  }, [decks]);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(normalizeLocaleSearch(query)), 180);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => { setZone("main"); setVisibleCount(PAGE_SIZE); setMessage(""); setConfirmClear(false); }, [format]);
  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [term, gradeFilter, matchGroup, zone, deck.nation, deck.clan]);

  const selectedIds = useMemo(() => [...new Set([
    ...(deck.main||[]).map(x=>x.id), ...(deck.g||[]).map(x=>x.id),
    ...RIDE_GRADES.map(k=>deck.ride?.[k]).filter(Boolean),
  ])], [deck]);
  const selectedKey = selectedIds.join("|");
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => {
    for (const id of selectedIds) {
      const card = byId.get(id);
      if (!card || details[id] || fetching.current.has(id)) continue;
      fetching.current.add(id);
      loadVanguardCardDetails(card).then(data => {
        if(mounted.current) setDetails(old => ({...old, [id]: {...data, _detailsLoaded: true}}));
      }).catch(() => {
        if(mounted.current) setDetails(old => ({...old, [id]: { _detailsLoaded: false, _loadFailed: true }}));
      }).finally(() => fetching.current.delete(id));
    }
  }, [selectedKey, byId, details]);

  const totals = useMemo(() => getDeckTotals(deck, enriched), [deck,enriched]);
  const validation = useMemo(() => validateDeck(deck, enriched), [deck,enriched]);
  const options = useMemo(() => ({
    nations: uniqueOptions(catalog.filter(c=>eligibleForFormat(c,"D")), "nation"),
    clans: uniqueOptions(catalog.filter(c=>!String(c.series).includes("ZERO")), "clan"),
  }), [catalog]);
  const formatCards = useMemo(() => catalog.filter(c=>eligibleForFormat(c,format)),[catalog,format]);
  const results = useMemo(() => formatCards.filter(card => {
    if (zone === "g" && !isGUnit(card)) return false;
    if (zone.startsWith("ride:")) {
      if (inferGrade(card) !== Number(zone.slice(-1)) || isGUnit(card)) return false;
    } else if (zone === "main" && isGUnit(card)) return false;
    if (gradeFilter && inferGrade(card) !== Number(gradeFilter)) return false;
    if (matchGroup && deck.nation && format === "D" && !hasAffiliation(card,deck.nation,"nation")) return false;
    if (matchGroup && deck.clan && format !== "D" && !hasAffiliation(card,deck.clan,"clan")) return false;
    return !term || normalizeSearch(card).includes(term);
  }),[formatCards,zone,gradeFilter,matchGroup,deck.nation,deck.clan,format,term]);

  const notify = text => { setMessage(text); };
  const addCard = card => {
    let testDeck = deck;
    if (zone.startsWith("ride:")) {
      if (format!=="D") return notify("此賽制沒有 Ride Deck。");
      const slot = zone.slice(5);
      if (inferGrade(card)!==Number(slot.slice(-1))) return notify("Ride Deck 的等級與欄位不符。");
      if(deck.ride[slot] === card.id) return notify("此欄位已選擇這張卡。");
      testDeck = {...deck,ride:{...deck.ride,[slot]:""}};
    }
    const eligible = canAddCard(testDeck,card,zone,enriched);
    if (!eligible.ok) return notify(eligible.reason);
    if (zone.startsWith("ride:")) {
      const slot=zone.slice(5);
      writeDeck(d => ({...d,ride:{...d.ride,[slot]:card.id}}));
    } else {
      writeDeck(d => {
        const items=[...d[zone]];
        const i=items.findIndex(x=>x.id===card.id);
        if(i>=0)items[i]={...items[i],qty:items[i].qty+1};
        else items.push({id:card.id,qty:1});
        return {...d,[zone]:items};
      });
    }
    notify(`已加入：${card.name || card.number}`);
  };
  const changeQty = (bucket,id,delta) => {
    if (delta>0) {
      const card=enriched.get(id);
      const check=canAddCard(deck,card,bucket,enriched);
      if(!check.ok) return notify(check.reason);
    }
    writeDeck(d => ({...d,[bucket]: d[bucket].map(item => item.id === id ? {...item,qty:item.qty+delta} : item).filter(x=>x.qty>0)}));
  };
  const assign = (key,id) => writeDeck(d=>({...d,ride:{...d.ride,[key]:id}}));
  const showCard = (id) => {setSelectedInfo(enriched.get(id) || null);};
  const saveJSON = () => downloadText(`${getFilename(format)}.json`,JSON.stringify({version:1,...deck,format},null,2),"application/json;charset=utf-8");
  const importJSON = async event => {
    const file=event.target.files?.[0];
    if (!file) return;
    try {
      if(file.size > 150000) throw new Error("檔案超過 150 KB。");
      const input=JSON.parse(await file.text());
      if(input.format !== format) throw new Error(`這是 ${input.format || "未知"} 賽制牌組，請先切換相同賽制。`);
      const clean=sanitizeDeck(input,format);
      const unknown=[...clean.main,...clean.g,...RIDE_GRADES.map(k=>({id:clean.ride[k]}))].filter(x=>x.id && !byId.has(x.id));
      if(unknown.length) throw new Error(`有 ${unknown.length} 張卡不在目前資料庫，未匯入。`);
      writeDeck(() => clean);
      notify("已匯入牌組 JSON；請檢查限制與卡牌版本。");
    }catch(err){notify(`匯入失敗：${err.message}`);}
    event.target.value="";
  };
  const savePDF = async () => {
    if(exporting) return;
    setExporting(true);setShowPrint(true);
    try {
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const [{default:html2canvas},{default:JsPDF}]=await Promise.all([import("html2canvas"),import("jspdf")]);
      const canvas=await html2canvas(printRef.current,{backgroundColor:"#10172d",scale:1.3,logging:false,useCORS:false});
      const doc=new JsPDF({orientation:"portrait",unit:"mm",format:"a4"});
      const w=190, h=canvas.height*w/canvas.width, page=277;
      const img=canvas.toDataURL("image/jpeg",0.88);
      for(let n=0;n<Math.max(1,Math.ceil(h/page));n++){
        if(n)doc.addPage();
        doc.addImage(img,"JPEG",10,10-n*page,w,h,undefined,"FAST");
      }
      doc.save(`${getFilename(format)}.pdf`);
      notify("已產生 PDF；賽制限制仍須核對官方最新公告。");
    }catch(err){notify(`PDF 匯出失敗：${err.message}`);}
    finally{setExporting(false);setShowPrint(false);}
  };
  const mainSelected=(deck.main||[]).map(x=>({...x,card:enriched.get(x.id)})).filter(x=>x.card);
  const gSelected=(deck.g||[]).map(x=>({...x,card:enriched.get(x.id)})).filter(x=>x.card);

  return <div className="vg-page vg-deck-page">
    <section className="vg-deck-hero">
      <p className="vg-deck-kicker">MTS' CARD GAME LIBRARY / VANGUARD</p>
      <h1>牌組構築室 <em>DECK STUDIO</em></h1>
      <p>以哈利波特式卡組工作台為基礎，分別管理 D、V、P 三個賽制。所有牌組只儲存在你目前的瀏覽器。</p>
      <div className="vg-deck-mode-tabs" role="group" aria-label="選擇對戰賽制">
        {Object.entries(FORMATS).map(([id,cfg]) => <button type="button" key={id} className={format===id?"active":""} aria-pressed={format===id} onClick={()=>setFormat(id)}><strong>{id}</strong><span>{cfg.label}</span></button>)}
      </div>
      <FormatNote format={format}/>
    </section>
    <VanguardState {...resource}>
      <section className="vg-deck-controls">
        <label className="vg-deck-title-field">牌組名稱<input maxLength={100} value={deck.title} onChange={event=>writeDeck(d=>({...d,title:event.target.value}))} placeholder="我的 Vanguard 牌組" /></label>
        <label>{format==="D"?"國家 Nation":"集團 Clan"}
          <select value={format==="D"?deck.nation:deck.clan} onChange={event=>writeDeck(d=>({...d,[format==="D"?"nation":"clan"]:event.target.value}))}>
            <option value="">請選擇</option>
            {(format==="D"?options.nations:options.clans).map(k=><option value={k} key={k}>{k}</option>)}
          </select>
        </label>
        <div className="vg-deck-controls-actions">
          <button type="button" onClick={saveJSON}>匯出 JSON</button>
          <button type="button" onClick={()=>fileRef.current?.click()}>匯入 JSON</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJSON}/>
          <button type="button" className="vg-deck-export" onClick={savePDF} disabled={exporting}>{exporting?"產生 PDF…":"匯出 PDF"}</button>
          <button type="button" className="vg-deck-reset" onClick={()=>setConfirmClear(true)}>清空</button>
        </div>
      </section>
      {confirmClear && <div className="vg-deck-confirm" role="alertdialog" aria-label="確認清空牌組">只清空當前 {format} 賽制牌組？此操作無法復原。
        <button type="button" onClick={()=>{writeDeck(()=>emptyDeck(format));setConfirmClear(false);notify("已清空當前賽制。");}}>確認清空</button>
        <button type="button" onClick={()=>setConfirmClear(false)}>取消</button>
      </div>}
      {message && <div className="vg-deck-message" role="status">{message}<button type="button" onClick={()=>setMessage("")} aria-label="關閉通知">×</button></div>}
      <div className="vg-deck-metrics" aria-label="牌組統計">
        <article><span>主牌組</span><strong>{totals.main}<small> / 50</small></strong></article>
        <article><span>已確認觸發卡</span><strong>{totals.triggerKnown}<small> / 16</small></strong><small>{totals.trigger.unknown ? `${totals.trigger.unknown} 張待識別` : ""}</small></article>
        <article><span>{format==="D"?"Ride Deck":format==="P"?"G Deck":"First Vanguard"}</span><strong>{format==="D"?totals.ride:format==="P"?totals.g:"從主牌組選擇"}<small>{format==="D"?" / 5":format==="P"?" / 16":""}</small></strong></article>
        <article><span>基本檢查</span><strong className={validation.errors.length?"vg-deck-not-ready":"vg-deck-ready"}>{validation.errors.length?`${validation.errors.length} 項待處理`:"初步通過"}</strong></article>
      </div>
      <div className="vg-deck-workspace">
        <section className="vg-deck-browser" aria-label="挑選卡牌">
          <div className="vg-deck-panel-head"><div><span>01 / CARD FINDER</span><h2>尋找卡牌</h2></div><small>共 {results.length.toLocaleString("zh-Hant")} 項結果</small></div>
          <label className="vg-deck-search-label">卡牌搜尋
            <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="輸入卡名、日文名、卡號或能力…" />
          </label>
          <div className="vg-deck-filters">
            <label>等級<select value={gradeFilter} onChange={e=>setGradeFilter(e.target.value)}><option value="">全部等級</option>{[0,1,2,3,4].map(g=><option value={g} key={g}>Grade {g}</option>)}</select></label>
            <label className="vg-deck-check"><input type="checkbox" checked={matchGroup} onChange={e=>setMatchGroup(e.target.checked)} />僅顯示所選{format==="D"?"國家":"集團"}</label>
          </div>
          <div className="vg-deck-zone-switch" aria-label="選擇加入的區域">
            <button type="button" className={zone==="main"?"active":""} onClick={()=>setZone("main")}>主牌組</button>
            {format==="D" && RIDE_GRADES.map(k=><button type="button" key={k} className={zone===`ride:${k}`?"active":""} onClick={()=>setZone(`ride:${k}`)}>Ride {k.toUpperCase()}</button>)}
            {format!=="V" && <button type="button" className={zone==="g"?"active":""} onClick={()=>setZone("g")}>G Deck</button>}
          </div>
          {results.length>0?<><div className="vg-deck-results">
            {results.slice(0,visibleCount).map(card => <CardSearchItem key={card.id} card={card} zone={zone} onAdd={addCard} disabled={false}/>)}
          </div>{results.length>visibleCount&&<button className="vg-deck-show-more" type="button" onClick={()=>setVisibleCount(n=>n+PAGE_SIZE)}>顯示更多卡牌（已顯示 {Math.min(visibleCount,results.length)} 張）</button>}</>:
          <div className="vg-deck-no-results">沒有符合條件的卡牌；可以放寬搜尋條件，或切換加入區域。</div>}
        </section>
        <section className="vg-deck-assembly" aria-label="目前牌組">
          <div className="vg-deck-panel-head"><div><span>02 / YOUR BUILD</span><h2>目前主牌組</h2></div><strong>{totals.main} / 50</strong></div>
          <div className="vg-deck-selected-list">
            {mainSelected.length ? mainSelected.map(({id,qty,card})=><DeckCardRow key={id} card={card} qty={qty} trigger={classifyTrigger(card)} onPlus={()=>changeQty("main",id,1)} onMinus={()=>changeQty("main",id,-1)} onOpen={()=>showCard(id)}/>):<div className="vg-deck-no-results">尚未選擇主牌組卡片；在左邊點擊「加入主牌組」。</div>}
          </div>
          {format==="D"&&<div className="vg-deck-aux-area">
            <h3>Ride Deck <span>{totals.ride} / 5</span></h3>
            <div className="vg-deck-ride-list">{RIDE_GRADES.map((key,i)=>{
              const card=enriched.get(deck.ride?.[key]);
              return <div key={key} className="vg-deck-ride-slot">
                <b>G{i}</b><span>{card?.name||"尚未選擇"}</span>
                <button type="button" onClick={()=>setZone(`ride:${key}`)}>挑選</button>
                {card&&<button type="button" onClick={()=>assign(key,"")} aria-label={`移除 Ride G${i}`}>×</button>}
              </div>;
            })}
            <label className="vg-deck-crest-slot"><b>Crest</b>
              <select value={deck.ride?.crest||""} onChange={e=>assign("crest",e.target.value)}>
                <option value="">尚未設定</option>
                <option value="energy">{DEFAULT_CREST}</option>
                <option value="other">其他 Crest（需人工核對）</option>
              </select>
            </label></div>
          </div>}
          {format!=="V" && <div className="vg-deck-aux-area">
            <h3>G Deck <span>{totals.g} / 16</span></h3>
            {format==="D"&&<p className="vg-deck-small-note">僅特殊 D 牌組可使用 G Deck，必須另行核對官方 Ride Line 規則。</p>}
            {gSelected.length ? gSelected.map(({id,qty,card})=><DeckCardRow key={id} card={card} qty={qty} trigger="none" onPlus={()=>changeQty("g",id,1)} onMinus={()=>changeQty("g",id,-1)} onOpen={()=>showCard(id)}/>):<p className="vg-deck-small-note">G Deck 尚未放入卡牌。可在左邊切換「G Deck」挑選。</p>}
          </div>}
        </section>
      </div>
      <section className="vg-deck-analysis">
        <div className="vg-deck-panel-head"><div><span>03 / VALIDATION</span><h2>牌組統計與規則檢查</h2></div><a href={RULES_URL} target="_blank" rel="noopener noreferrer">日文版官方規則 ↗</a></div>
        <div className="vg-deck-analysis-grid">
          <article><h3>主牌組等級分布</h3>{Object.entries(totals.grade).map(([g,n])=><div className="vg-deck-grade-line" key={g}><span>{g==="other"?"其他":`G${g}`}</span><div><i style={{width:`${Math.min(100,n*2)}%`}}/></div><b>{n}</b></div>)}</article>
          <article><h3>觸發卡分布（主牌組＋Ride）</h3>{["critical","draw","front","heal","over","unknown"].map(type=><div className="vg-deck-grade-line" key={type}><span>{TRIGGER_LABELS[type]}</span><div><i style={{width:`${Math.min(100,totals.trigger[type]*6)}%`}}/></div><b>{totals.trigger[type]}</b></div>)}</article>
        </div>
        <div className="vg-deck-rules-box"><h3>基本規則檢查</h3>
          {validation.errors.length?<ul className="vg-deck-errors">{validation.errors.slice(0,24).map((msg,i)=><li key={`${i}-${msg}`}>{msg}</li>)}</ul>:<p className="vg-deck-success">基本張數／格式檢查通過；不代表符合官方完整禁限卡清單。</p>}
          <h4>待人工核對</h4><ul className="vg-deck-warnings">{validation.warnings.slice(0,22).map((msg,i)=><li key={`${i}-${msg}`}>{msg}</li>)}</ul>
        </div>
      </section>
      <section className="vg-deck-print-holder" aria-hidden={!showPrint}>
        <div className="vg-deck-print-sheet" ref={printRef}>
          <h2>MTS' Vanguard · {deck.title}</h2>
          <p>賽制：{FORMATS[format].label}　｜　{format==="D"?`國家：${deck.nation||"未選"}`:`集團：${deck.clan||"未選"}`}</p>
          <p>主牌組：{totals.main}/50　｜　觸發：{totals.triggerKnown}/16（待確認 {totals.trigger.unknown}）</p>
          <h3>主牌組</h3>
          {mainSelected.map(({id,qty,card})=><div key={id} className="vg-deck-print-row"><span>{qty}×</span><strong>{card.name || card.nameJp}</strong><small>{card.number} · G{card.grade}</small></div>)}
          {format==="D"&&<><h3>Ride Deck</h3>{RIDE_GRADES.map((key,i)=><div key={key} className="vg-deck-print-row">G{i} — {enriched.get(deck.ride?.[key])?.name || "未選"}</div>)}<div className="vg-deck-print-row">Crest — {deck.ride?.crest === "energy"?DEFAULT_CREST:deck.ride?.crest==="other"?"其他（待核對）":"未選"}</div></>}
          {format!=="V"&&<><h3>G Deck ({totals.g}/16)</h3>{gSelected.map(({id,qty,card})=><div key={id} className="vg-deck-print-row">{qty}× {card.name}　{card.number}</div>)}</>}
          <p className="vg-deck-print-warning">此為玩家自行整理的牌組，不代表已通過賽事合法性驗證。官方參考：{RULES_URL}</p>
        </div>
      </section>
      {selectedInfo && <div className="vg-deck-info-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedInfo(null);}}>
        <div className="vg-deck-info-dialog" role="dialog" aria-modal="true" aria-label="卡牌資料">
          <button type="button" className="vg-deck-dialog-close" onClick={()=>setSelectedInfo(null)} aria-label="關閉卡牌資訊">×</button>
          <div className="vg-deck-info-image"><VanguardImage card={selectedInfo}/></div>
          <div><h3>{selectedInfo.name}</h3><p>{selectedInfo.nameJp}</p><p>{selectedInfo.number} · {selectedInfo.pack} · {selectedInfo.rarity}</p><p>Grade {selectedInfo.grade} · {selectedInfo.nations?.join(" / ") || selectedInfo.clans?.join(" / ") || "—"}</p><p className="vg-deck-info-effect">{selectedInfo.effect||"能力未收錄"}</p></div>
        </div>
      </div>}
    </VanguardState>
    <p className="vg-deck-bottom-note">本功能依日本版 2026 年 12 月已發布之一般規則作基本檢查，未涵蓋所有禁限卡／例外。牌組僅儲存於此瀏覽器；清除網站資料可能失去牌組，建議另存 JSON。</p>
  </div>;
}
