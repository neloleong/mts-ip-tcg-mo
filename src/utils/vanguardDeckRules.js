/**
 * MTS Vanguard basic deck checks (Japanese card pool, 2026-12-10 reference).
 * This is NOT a tournament-legality certification. Official restricted/choice
 * lists, special ride lines, dual-nation exceptions and clan/nation mappings
 * require independent verification.
 * https://cf-vanguard.com/howto/fighters_rule/card/
 */
export const FORMATS = Object.freeze({
  D: { label: "D 標準賽制", main: 50, ride: 5, gMax: 16, affiliation: "nation" },
  V: { label: "V 標準賽制", main: 50, ride: 0, gMax: 0, affiliation: "clan" },
  P: { label: "P 高級賽制", main: 50, ride: 0, gMax: 16, affiliation: "clan" },
});
export const RIDE_GRADES = ["g0", "g1", "g2", "g3"];
export const DEFAULT_CREST = "Energy Generator（一般選項；需確認實卡）";

export function emptyDeck(format = "D") {
  return {
    format, title: "我的 Vanguard 牌組", nation: "", clan: "",
    main: [], ride: { g0: "", g1: "", g2: "", g3: "", crest: "" },
    g: [], updatedAt: "",
  };
}
export function countZone(entries = []) {
  return entries.reduce((n, entry) => n + Math.max(0, Number(entry.qty) || 0), 0);
}
export function normName(card) {
  return String(card?.nameJp || card?.name || card?.number || card?.id || "")
    .normalize("NFKC").replace(/[\s　]+/g, "").toLocaleLowerCase("ja");
}
export function normAffiliation(value) {
  return String(value || "").normalize("NFKC").split("/").pop().trim().toLocaleLowerCase("ja");
}
export function hasAffiliation(card, key, type) {
  if (!key) return true;
  const arr = type === "nation" ? card?.nations : card?.clans;
  return Array.isArray(arr) && arr.some(v => normAffiliation(v) === normAffiliation(key));
}
export function isZero(card) {
  return card?.series === "ZERO" || String(card?.id || "").startsWith("zero:");
}
export function isGUnit(card) {
  return (card?.types || []).some(v => /G单位|G單位|Gユニット|G\s*unit/i.test(String(v)));
}
export function eligibleForFormat(card, format) {
  if (!card || isZero(card)) return false;
  if (format === "P") return true;
  if (format === "V") return card.series === "V系列" || /^D-VS\d/i.test(card.pack || card.number || "");
  if (format === "D") return card.series === "D系列" && !/^D-VS\d/i.test(card.pack || card.number || "");
  return false;
}
/** Trigger metadata is obtained from archive detail shards, not from grade.
 * Unknown means the archive field is missing or cannot be interpreted.
 */
export function classifyTrigger(card) {
  if (!card?._detailsLoaded) return "unknown";
  const raw = card.trigger;
  const value = Array.isArray(raw) ? raw.join("/") : String(raw ?? "");
  if (!value || /^(?:-|none|null|無|无|なし)$/i.test(value.trim())) return "none";
  if (/オーバー|over.?trigger|超觸發|超触发|超越触发/i.test(value)) return "over";
  if (/クリティカル|critical|暴擊|暴击|爆擊|爆击/i.test(value)) return "critical";
  if (/ドロー|draw|抽牌|抽卡|引触发|引觸發/i.test(value)) return "draw";
  if (/フロント|front|前列/i.test(value)) return "front";
  if (/ヒール|heal|治癒|治疗|治療|治愈/i.test(value)) return "heal";
  return "unknown";
}
export function inferGrade(card) {
  const m = String(card?.grade ?? "").match(/[0-4]/);
  return m ? Number(m[0]) : null;
}
export function sanitizeDeck(value, expectedFormat = "D") {
  const format = FORMATS[expectedFormat] ? expectedFormat : "D";
  const d = emptyDeck(format);
  if (!value || typeof value !== "object") return d;
  d.title = String(value.title || d.title).slice(0, 100);
  d.nation = String(value.nation || "").slice(0, 120);
  d.clan = String(value.clan || "").slice(0, 120);
  const cleanItems = items => Array.isArray(items) ? items.slice(0, 120).filter(item =>
    typeof item?.id === "string" && item.id.length < 300 &&
    Number.isInteger(Number(item.qty)) && Number(item.qty) > 0 && Number(item.qty) <= 16
  ).map(({id, qty}) => ({id, qty: Number(qty)})) : [];
  d.main = cleanItems(value.main);
  d.g = cleanItems(value.g);
  if (value.ride && typeof value.ride === "object") {
    for (const key of RIDE_GRADES) {
      d.ride[key] = typeof value.ride[key] === "string" ? value.ride[key].slice(0, 300) : "";
    }
    d.ride.crest = ["energy", "other"].includes(value.ride.crest) ? value.ride.crest : "";
  }
  return d;
}
export function getDeckTotals(deck, catalog) {
  const selected = [];
  for (const {id, qty} of deck.main || []) {
    const card = catalog.get(id);
    if (card) selected.push({card, qty, zone: "main"});
  }
  for (const k of RIDE_GRADES) {
    const card = catalog.get(deck.ride?.[k]);
    if (card) selected.push({card, qty: 1, zone: k});
  }
  for (const {id, qty} of deck.g || []) {
    const card = catalog.get(id);
    if (card) selected.push({card, qty, zone: "g"});
  }
  const trigger = {critical:0, draw:0, front:0, heal:0, over:0, none:0, unknown:0};
  const grade = {0:0,1:0,2:0,3:0,4:0,other:0};
  for (const {card,qty,zone} of selected) {
    if (zone !== "g") {
      const type=classifyTrigger(card);
      trigger[type]+=qty;
    }
    if (zone === "main") {
      const g=inferGrade(card);
      if (g === null) grade.other+=qty;
      else grade[g]+=qty;
    }
  }
  return {
    main: countZone(deck.main),
    ride: RIDE_GRADES.filter(k=>!!deck.ride?.[k]).length + Number(!!deck.ride?.crest),
    g: countZone(deck.g), trigger, grade, selected,
    triggerKnown: Object.entries(trigger).reduce((n,[type,v])=>n+(type !== "unknown" && type !== "none"?v:0),0)
  };
}
export function validateDeck(deck, catalog) {
  const format = FORMATS[deck.format] ? deck.format : "D";
  const result = { errors: [], warnings: [], info: [], totals: getDeckTotals(deck,catalog), certified: false };
  const {errors,warnings,totals} = result;
  if (totals.main !== 50) errors.push(`主牌組須恰好 50 張（目前 ${totals.main} 張）。`);
  if (format === "D") {
    if (!deck.nation) errors.push("請選擇 D 賽制的國家。");
    for (const [i,key] of RIDE_GRADES.entries()) {
      const id=deck.ride?.[key];
      if (!id) { errors.push(`Ride Deck 缺少 Grade ${i} 卡。`); continue; }
      const card=catalog.get(id);
      if (!card) {errors.push(`Ride Deck Grade ${i} 卡牌不存在於資料庫。`);continue;}
      if (inferGrade(card)!==i) errors.push(`Ride Deck 的 Grade ${i} 欄位卡片等級不符。`);
    }
    if (!deck.ride?.crest) errors.push("Ride Deck 尚未設定 Crest。");
    if (totals.ride !== 5) errors.push("標準 Ride Deck 應為 5 張（特殊例外需另行核對）。");
    if (totals.g > 16) errors.push("G Deck 不可超過 16 張。");
    if (totals.g) warnings.push("D 賽制只有特定 Ride Line 可使用 G Deck；本工具未驗證該適用條件。");
    if (deck.ride?.crest === "other") warnings.push("特殊 Crest 的適用條件及 Ride Deck 張數需人工核對。");
  } else {
    if (!deck.clan) errors.push("請選擇集團 Clan。");
    if (totals.ride || deck.ride?.crest) errors.push(`${format} 賽制不可使用 Ride Deck。`);
    if (format === "V" && totals.g) errors.push("V 賽制不可使用 G Deck。");
    if (format === "P" && totals.g > 16) errors.push("P 的 G Deck 最多 16 張。");
  }
  const names = new Map();
  for(const entry of totals.selected) {
    const {card,qty,zone}=entry;
    const name=normName(card);
    names.set(name, (names.get(name)||0)+qty);
    if (!eligibleForFormat(card, format)) {
      errors.push(`${card.name || card.number} 與 ${format} 卡池不符（若屬官方特例，請人工核對）。`);
    }
    if (zone === "g") {
      if (!isGUnit(card)) warnings.push(`G Deck 中 ${card.name || card.number} 未能確認是 G 單位。`);
    } else if (isGUnit(card)) {
      errors.push(`${card.name || card.number} 是 G 單位，不應放入主牌組或 Ride Deck。`);
    }
    if (zone !== "g") {
      if (format === "D" && deck.nation && !hasAffiliation(card,deck.nation,"nation")) {
        if (!(zone.startsWith("g") && !(card.nations||[]).length && !(card.clans||[]).length)) {
          warnings.push(`${card.name || card.number} 未確認符合所選國家（特殊例外可能適用）。`);
        }
      }
      if (format !== "D" && deck.clan) {
        if ((card.clans||[]).length && !hasAffiliation(card,deck.clan,"clan"))
          warnings.push(`${card.name || card.number} 的集團不同，需查證可否使用。`);
        if (!(card.clans||[]).length && (card.nations||[]).length)
          warnings.push(`${card.name || card.number} 是國家卡，P／V 的集團對應或特例尚未自動核實。`);
      }
    }
  }
  for(const [name,qty] of names) if(qty>4) errors.push(`同名卡「${name}」共 ${qty} 張，超過一般 4 張上限（特殊例外需核對）。`);
  const {trigger} = totals;
  if (trigger.unknown > 0) {
    warnings.push(`有 ${trigger.unknown} 張主牌組／Ride Deck 卡的觸發種類未確認，暫不能判定 16 張觸發限制。`);
  } else {
    if (totals.triggerKnown !== 16) errors.push(`觸發卡合計須為 16 張（目前 ${totals.triggerKnown} 張）。`);
  }
  for(const [type,max] of [["over",1],["heal",4],["critical",8],["draw",8],["front",8]]) {
    if(trigger[type]>max) errors.push(`${type} 觸發卡 ${trigger[type]} 張，超過上限 ${max} 張。`);
  }
  if (format !== "D") warnings.push("V／P 賽制的 Sentinel、特殊組牌與官方禁限卡清單尚未完整自動驗證。");
  else warnings.push("D 賽制的國家特例、赫月限制、特殊 Ride Deck／G Deck 及官方禁限卡尚未完整自動驗證。");
  warnings.push("資料庫卡圖及翻譯為參考資料；參賽前請依最新官方規則人工核對。");
  result.info = [errors.length ? "牌組尚未符合基本張數或資料條件。" : "基本檢查通過；不代表已獲官方賽事合法性認證。"];
  return result;
}
export function canAddCard(deck, card, zone, catalog) {
  if (!card || isZero(card)) return {ok:false,reason:"ZERO 或無效卡不可加入實體牌組。"};
  if (!eligibleForFormat(card,deck.format)) return {ok:false,reason:"此卡未歸入目前賽制卡池；特殊例外需另外核對。"};
  const sum=getDeckTotals(deck,catalog);
  if (zone === "main" && sum.main >= 50) return {ok:false,reason:"主牌組已滿 50 張。"};
  if (zone === "g") {
    if (deck.format === "V") return {ok:false,reason:"V 賽制沒有 G Deck。"};
    if (!isGUnit(card)) return {ok:false,reason:"只能把識別為 G 單位的卡加入 G Deck。"};
    if(sum.g >= 16) return {ok:false,reason:"G Deck 已達 16 張。"};
  }
  if(zone==="main"&&isGUnit(card)) return {ok:false,reason:"G 單位要放到 G Deck。"};
  const counts=new Map();
  for(const {card:existing,qty} of sum.selected) {
    const k=normName(existing);counts.set(k,(counts.get(k)||0)+qty);
  }
  if((counts.get(normName(card))||0)>=4)return {ok:false,reason:"同名卡已達 4 張的一般上限。"};
  return {ok:true,reason:""};
}
