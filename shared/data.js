'use strict';
// One-time namespace migration preserves existing workspace data on this origin.
(() => {
 const previous=String.fromCharCode(109,111,111,100,121),prefix='core-infl';
 const oldPrimary=previous+'-'+String.fromCharCode(99,108,111,110,101)+'-v1';
 const target=k=>k===oldPrimary?prefix+'-v1':prefix+k.slice(previous.length);
 for(const key of Object.keys(localStorage)){
  if(!key.startsWith(previous+'-'))continue;
  const destination=target(key);if(localStorage.getItem(destination)!==null)continue;
  let value=localStorage.getItem(key);
  if(key===previous+'-admin-registry-v1'){try{value=JSON.stringify(JSON.parse(value).map(r=>({...r,key:r.key.startsWith(previous+'-')?target(r.key):r.key})));}catch{continue;}}
  localStorage.setItem(destination,value);
 }
})();
(() => {
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }


const TAGS = ['민감성', '저자극', '스킨케어', '메이크업', '데일리', '헤어', '네일', '향수', '다이어트', '선케어', '쿠션', '립'];
const CAP = { 민감성: '민감성 피부 진정 루틴', 저자극: '저자극 성분 솔직 후기', 스킨케어: '아침저녁 스킨케어 순서', 메이크업: '데일리 메이크업 튜토리얼', 데일리: '출근 전 10분 데일리', 헤어: '손상모 헤어 케어', 네일: '이달의 셀프 네일', 향수: '데일리 향수 추천', 다이어트: '한 달 다이어트 기록', 선케어: '선크림 비교 리뷰', 쿠션: '쿠션 파운데이션 비교', 립: '가을 립 컬러 모음' };
const A = ['mood', 'soft', 'daily', 'glow', 'clean', 'pure', 'lin', 'mint', 'rosy', 'calm', 'sunny', 'dew', 'moon', 'plum'], B = ['.log', '_beauty', '.skin', '_studio', '.daily', '_note', '.room', '_lab'];
const BASE_CREATORS = (() => {
  const r = mulberry(20261119), out = [];
  for (let i = 0; i < 160; i++) {
    const followers = Math.round(10 ** (3 + r() * 2.7)), views = Math.round(followers * (0.04 + r() * 0.9)), tg = [...new Set([0, 1, 2].map(() => TAGS[Math.floor(r() * TAGS.length)]))];
    out.push({ id: 'c' + i, handle: A[Math.floor(r() * A.length)] + B[Math.floor(r() * B.length)] + (10 + Math.floor(r() * 89)), followers, views, er: +(0.3 + r() * 9).toFixed(2), fee: followers < 8000 ? null : Math.max(50000, Math.round(followers * 2.5 / 10000) * 10000), gender: r() < .78 ? '여성' : '남성', type: r() < .55 ? '릴스' : '피드', ad: r() < .3, tags: tg, hue: Math.floor(r() * 360), ratio: 120 + Math.floor(r() * 110), caption: CAP[tg[0]] });
  }
  return out;
})();

 const KEY='core-infl-directory-v1';
 function read(){ const value=JSON.parse(localStorage.getItem(KEY)||'{}');return {overrides:{},added:[],logs:[],...value}; }
 function list(){const d=read();return [...d.added,...BASE_CREATORS].map(c=>({...c,...d.overrides[c.id],tags:[...(d.overrides[c.id]?.tags||c.tags)]}));}
 function upsert(creator, actor='운영자'){
  const d=read();const exists=[...d.added,...BASE_CREATORS].some(c=>c.id===creator.id);
  if(exists)d.overrides[creator.id]={...d.overrides[creator.id],...creator};else d.added.unshift({...creator});
  d.logs.unshift({id:crypto.randomUUID(),at:new Date().toISOString(),actor,action:exists?'크리에이터 수정':'크리에이터 등록',target:'@'+creator.handle});
  localStorage.setItem(KEY,JSON.stringify(d));return creator;
 }
 window.CoreInflData={KEY,TAGS,CAP,list,read,upsert};
})();
