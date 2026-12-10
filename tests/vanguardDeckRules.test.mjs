import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
 emptyDeck, getDeckTotals, validateDeck, eligibleForFormat, canAddCard,
 classifyTrigger, sanitizeDeck, normName,
} from '../src/utils/vanguardDeckRules.js';
const fake=(id,overrides={})=>({id,name:id,nameJp:id,grade:'2',series:'D系列',types:['普通单位'],nations:['龙族帝国/ドラゴンエンパイア'],clans:[],_detailsLoaded:true,trigger:'',...overrides});
const d1=fake('d1');
const d2=fake('d2',{name:'Another',nameJp:'X',grade:'0',trigger:'クリティカル'});
const d3=fake('d3',{grade:'1'});
const d4=fake('d4',{grade:'3'});
const v1=fake('v1',{series:'V系列',clans:['皇家騎士團/ロイヤルパラディン']});
const zero=fake('z1',{series:'ZERO'});
const g1=fake('g1',{series:'無印與G系列',grade:'4',types:['G单位'],clans:['皇家騎士團/ロイヤルパラディン']});
const map=new Map([d1,d2,d3,d4,v1,zero,g1].map(c=>[c.id,c]));

test('D checks 50+5 basic numbers and 16 triggers',()=>{
 const d=emptyDeck('D');d.nation=d1.nations[0];
 d.main=[{id:d1.id,qty:34},{id:d2.id,qty:16}];
 d.ride={g0:'d2',g1:'d3',g2:'d1',g3:'d4',crest:'energy'};
 const r=validateDeck(d,map);
 assert.equal(r.totals.main,50);assert.equal(r.totals.ride,5);
 assert.equal(r.totals.triggerKnown,17);
 assert.ok(r.errors.some(s=>s.includes('暴')||s.includes('同名')));
 assert.ok(r.errors.some(s=>s.includes('觸發')||s.includes('同名')));
});
test('V rejects non-V cards and G deck',()=>{
 const d=emptyDeck('V');d.clan=v1.clans[0];d.main=[{id:'d1',qty:3},{id:'v1',qty:2}];d.g=[{id:'g1',qty:1}];
 const r=validateDeck(d,map);
 assert.ok(r.errors.some(s=>s.includes('卡池')));
 assert.ok(r.errors.some(s=>s.includes('G Deck')));
});
test('P allows G deck up to 16 and rejects ZERO',()=>{
 const d=emptyDeck('P');d.clan=v1.clans[0];d.main=[{id:'z1',qty:1},{id:'v1',qty:49}];d.g=[{id:'g1',qty:17}];
 const r=validateDeck(d,map);
 assert.ok(r.errors.some(s=>s.includes('卡池')));
 assert.ok(r.errors.some(s=>s.includes('16')));
 assert.equal(eligibleForFormat(g1,'P'),true);
 assert.equal(eligibleForFormat(zero,'P'),false);
});
test('common name printings share max four',()=>{
 const c1=fake('s1',{name:'不同翻譯',nameJp:'共通名'});
 const c2=fake('s2',{name:'不同圖片',nameJp:'共通名'});
 const cards=new Map([[c1.id,c1],[c2.id,c2]]);
 const d=emptyDeck('D');d.main=[{id:c1.id,qty:3},{id:c2.id,qty:1}];
 assert.equal(normName(c1),normName(c2));
 assert.equal(canAddCard(d,c1,'main',cards).ok,false);
});
test('trigger classifier is conservative with unknown fields',()=>{
 assert.equal(classifyTrigger(fake('a',{_detailsLoaded:false})), 'unknown');
 assert.equal(classifyTrigger(fake('a',{trigger:'暴擊觸發'})), 'critical');
 assert.equal(classifyTrigger(fake('a',{trigger:'治癒觸發'})), 'heal');
 assert.equal(classifyTrigger(fake('a',{trigger:'other-id'})), 'unknown');
});
test('sanitizer rejects invalid quantities, clamps title length and ignores unrelated properties',()=>{
 const input={title:'q'.repeat(120),format:'P',main:[{id:'x',qty:3},{id:'y',qty:-1}],ride:{g1:'test',crest:'invalid'},injection:'fail'};
 const res=sanitizeDeck(input,'D');
 assert.equal(res.format,'D');assert.equal(res.title.length,100);
 assert.equal(res.main.length,1);assert.equal(res.ride.crest,'');assert.equal(res.injection,undefined);
});
test('V has no ride deck and no G deck',()=>{
 const d=emptyDeck('V');d.ride={g0:'v1',g1:'',g2:'',g3:'',crest:''};
 const r=validateDeck(d,map);
 assert.ok(r.errors.some(s=>s.includes('Ride Deck')));
});
test('unknown trigger defers 16-trigger judgement rather than claiming fully legal',()=>{
 const d=emptyDeck('D');d.main=[{id:'pending',qty:50}];
 const pending=fake('pending',{_detailsLoaded:false});
 const r=validateDeck(d,new Map([['pending',pending]]));
 assert.ok(r.warnings.some(s=>s.includes('未確認')));
 assert.equal(r.certified,false);
});
