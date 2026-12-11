import test from "node:test";
import assert from "node:assert/strict";
import { buildUnionArenaIndex, toUASearchTokens, matchUnionArenaIndex, shouldClearLinkedProductScope, stripUnionArenaProductParams } from "../src/utils/unionArenaSearch.js";
const normalize = (value) => String(value ?? "").trim().toLowerCase()
  .replace(/魯/g, "鲁").replace(/路/g, "路").replace(/團/g, "团").replace(/騎/g, "骑");
const cards = [
  {cardNo:"UA01ST/CGH-1-001",cardCode:"CGH-1-001",productCode:"UA01ST",nameZh:"扇 要",productNameZh:"Code Geass 反叛的魯路修",colorZh:"紫",featureZh:"黑色騎士團",effectZh:"發生能量"},
  {cardNo:"UA02BT/HUN-1-010",cardCode:"HUN-1-010",productCode:"UA02BT",nameZh:"酷拉皮卡",colorZh:"黃",effectZh:"抽牌"},
  {cardNo:"UA37BT/FMA-1-AP06",cardCode:"FMA-1-AP06",productCode:"UA37BT",nameJp:"アクションポイントカード",productNameZh:"鋼之鍊金術師"}
];
const index = buildUnionArenaIndex(cards,normalize);
function hits(query) {
  const parts=toUASearchTokens(normalize(query));
  return index.map((entry,i)=> matchUnionArenaIndex(entry,parts)?i:-1).filter(x=>x>=0);
}
test("exact card number",()=>assert.deepEqual(hits("UA01ST/CGH-1-001"),[0]));
test("partial card number",()=>assert.deepEqual(hits("CGH-1-001"),[0]));
test("separator-free card number",()=>assert.deepEqual(hits("CGH1001"),[0]));
test("Traditional and Simplified Chinese",()=>{
 assert.deepEqual(hits("魯路修"),[0]);
 assert.deepEqual(hits("鲁路修"),[0]);
 assert.deepEqual(hits("黑色騎士團"),[0]);
});
test("multiple words can occur in different fields",()=>assert.deepEqual(hits("Code Geass 紫"),[0]));
test("Japanese card name",()=>assert.deepEqual(hits("アクションポイント"),[2]));
test("different products remain distinct",()=>assert.deepEqual(hits("UA02BT"),[1]));
test("empty input matches all and unknown input matches none",()=>{
 assert.deepEqual(hits("   "),[0,1,2]);
 assert.deepEqual(hits("no-matching-card-9999"),[]);
});

// MTS-UA-SCOPE-FIX-v1.2
// Regression: a BLUE LOCK product deep link must not trap later global searches.
test("new keyword releases a linked product scope", () => {
  assert.equal(shouldClearLinkedProductScope("  魯路修 ", true), true);
  assert.equal(shouldClearLinkedProductScope("UA01ST/CGH-1-001", true), true);
  assert.equal(shouldClearLinkedProductScope("", true), false);
  assert.equal(shouldClearLinkedProductScope("  ", true), false);
  assert.equal(shouldClearLinkedProductScope("魯路修", false), false);
});
test("remove only product deep-link fields without losing other params", () => {
  assert.equal(stripUnionArenaProductParams("#/games/union-arena/cards?product=570012&code=UA12ST&name=BLUE+LOCK"),
    "#/games/union-arena/cards");
  assert.equal(stripUnionArenaProductParams("#/games/union-arena/cards?product=570012&view=grid"),
    "#/games/union-arena/cards?view=grid");
  assert.equal(stripUnionArenaProductParams("#/games/union-arena/cards"),
    "#/games/union-arena/cards");
});
