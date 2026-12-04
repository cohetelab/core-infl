'use strict';
// ===== 유틸 =====
const h = (t, a, ...k) => {
  const e = document.createElement(t);
  if (a === undefined || a === null) a = {};
  else if (typeof a !== 'object' || a instanceof Node || Array.isArray(a)) { k.unshift(a); a = {}; }
  for (const [x, y] of Object.entries(a)) {
    if (x.startsWith('on')) e[x] = y; else if (x === 'class') e.className = y; else if (x.startsWith('aria-') && y != null) e.setAttribute(x, String(y)); else if (y !== false && y != null) e.setAttribute(x, y === true ? '' : y);
  }
  k.flat(9).forEach(c => { if (c !== false && c != null) e.append(c.nodeType ? c : String(c)); });
  return e;
};
const won = n => '₩' + Math.round(n).toLocaleString('ko-KR');
const man = n => n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '만' : n.toLocaleString('ko-KR');
const toast = m => { const t = document.getElementById('toast'), d = h('div', m); t.append(d); setTimeout(() => d.remove(), 2600); };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ===== 가상 크리에이터 (실제 계정이 아님. 시드 고정) =====
const { TAGS, CAP } = CoreInflData;
const CREATORS = CoreInflData.list();
// 이미지 검색 데모에서 선택하는 무드 색상 팔레트. 실제 이미지 분석은 수행하지 않는다.
const grad = (hue, i = 0) => { const a = hue % 190; return `linear-gradient(${135 + i * 30}deg,hsl(${a},38%,38%),hsl(${a + 30},40%,28%))`; };
const byId = id => CREATORS.find(c => c.id === id);
// Original, AI-generated demo media; never copied from a real creator account.
const MEDIA = {
 skincare: '스킨케어 루틴', makeup: '립 메이크업', lifestyle: '카페에서의 일상', serum: '뷰티 제품',
 hair: '헤어 케어', fitness: '러닝 일상', mens: '남성 선케어', nails: '네일과 향수',
 'sun-care':'선케어 루틴', fashion:'스트리트 일상', eye:'아이 메이크업', 'mens-outdoor':'남성 향수'
};
const mediaSeed = c => [...c.id].reduce((n,x) => (n * 31 + x.charCodeAt(0)) >>> 0, 0);
function mediaName(c, variant = 0, portrait = false) {
 const n = mediaSeed(c);
 const choices = c.gender === '남성' ? ['mens','mens-outdoor','serum'] : ['skincare','makeup','lifestyle','serum','hair','fitness','nails','sun-care','fashion','eye'];
 const primary = choices[n % choices.length];
 if (portrait && ['serum','nails','eye'].includes(primary)) return c.gender === '남성' ? 'mens' : ['skincare','makeup','hair'][n % 3];
 if (portrait || !variant) return primary;
 return variant % 2 ? (primary === 'serum' ? 'nails' : 'serum') : (primary === 'nails' ? 'serum' : 'nails');
}
function media(c, {variant = 0, portrait = false, eager = false, className = ''} = {}) {
 const name = mediaName(c, variant, portrait);
 return h('img', {class: 'creator-media ' + className, src: '../public/demo-media/' + name + '.webp', alt: MEDIA[name] + ' · AI 생성 예시', width: 480, height: 640, loading: eager ? 'eager' : 'lazy', decoding: 'async', onerror: e => { e.currentTarget.hidden = true; e.currentTarget.parentElement.classList.add('media-unavailable'); }});
}
const avatar = c => h('span', {class:'avatar', 'aria-hidden':true}, media(c,{portrait:true}), h('span',{class:'avatar-fallback'},c.handle[0].toUpperCase()));

// ===== 상태 (localStorage) =====
const requestedWorkspace = new URLSearchParams(location.search).get('workspace') || 'local';
const appWorkspace = AdminStore.workspaces().find(w => w.id === requestedWorkspace) || AdminStore.record('local');
if (appWorkspace.sample) AdminStore.seedSamples();
const KEY = appWorkspace.key;
const seed = () => ({ onboarded: false, boards: [], campaigns: [], proposals: [], excluded: [], balance: 0, charges: [], threads: [], autoReply: true, plan: null, brand: { name: '', company: '', biz: '', phone: '', site: '' }, seq: 1 });
let S = Object.assign(seed(), JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const nid = p => p + (S.seq++);
const STAGES = ['제안', '협의', '출고', '업로드', '정산대기', '완료'];
const PLAN = { STANDARD: { price: 299000, campaigns: 5, sends: 1000 }, PRO: { price: 599000, campaigns: 15, sends: 3000 } };
const TRIAL = { campaigns: 2, sends: 100 }; // 체험 환경의 캠페인·발송 한도
const limits = () => S.plan ? PLAN[S.plan] : TRIAL;

// ===== 공통 UI =====
const ui = { sel: new Set(), q: '', imageHue: null, filters: { gender: '', type: '', ad: '', gb: false }, cf: { minF: 0, maxF: 1e9, minER: 0, maxFee: 1e9, gender: '', type: '' }, sort: { k: 'followers', d: -1 }, show: 36, tab: 'tasks', thread: null, aiOpen: false, aiLog: [], setTab: 'sub', invTab: '전체', setStatus: '대상', gbOpen: false };
function modal(title, body, actions = []) {
  const bg = h('div', { class: 'modalbg', onclick: e => { if (e.target === bg) bg.remove(); } }, h('div', { class: 'modal' }, h('h2', title), body, h('div', { class: 'foot' }, ...actions.map(([l, f, dark]) => h('button', { class: 'btn' + (dark ? ' dark' : ''), onclick: () => { if (f() !== false) bg.remove(); } }, l)))));
  document.body.append(bg); return bg;
}
const field = (label, input) => h('div', { class: 'field' }, h('label', label), input);
const visible = () => CREATORS.filter(c => !c.disabled && !S.excluded.includes(c.id));

// ===== 라우터 =====
const ROUTES = { discover: pgDiscover, creators: pgCreators, boards: pgBoards, campaigns: pgCampaigns, proposals: pgProposals, library: pgLibrary, settlements: pgSettlements, inquiries: pgInquiries, settings: pgSettings, groupbuy: pgGroupbuy };
const route = () => (location.hash.replace(/^#\/?/, '') || 'discover');
function render() {
  const r = route(), page = (ROUTES[r] || pgDiscover)();
  const top = ['discover', 'creators', 'boards'].includes(r)
    ? h('div', { class: 'top' }, ...[['discover', '발견'], ['creators', '크리에이터'], ['boards', '보드']].map(([k, l]) => h('a', { class: r === k ? 'on' : '', href: '#/' + k, 'aria-current': r === k ? 'page' : null }, l)), h('span', { class: 'sp' }),
      h('button', { class: 'notify', 'aria-label': '확인할 알림 0개', onclick: () => toast('새 알림이 없습니다.') }, icon('bell', 20), h('sup', '0')), h('button', { class: 'btn', onclick: pgExcluded }, icon('eyeoff'), '제외한 크리에이터' + (S.excluded.length ? ' ' + S.excluded.length : '')), h('button', { class: 'btn dark', onclick: addCreator }, '크리에이터 추가'))
    : h('div', { class: 'top' }, h('b', { style: 'font-size:14px' }, { campaigns: '제품 협찬', proposals: '제품 협찬', library: '제품 협찬', settlements: '제품 협찬', inquiries: '문의', settings: '설정', groupbuy: '공동 구매' }[r] || ''));
  const rail = h('nav', { class: 'rail', 'aria-label': '주 메뉴' }, h('div', { class: 'm', title: 'core-infl', 'aria-label': 'core-infl' }, 'ci'),
    ...[['users', '크리에이터', () => location.hash = '#/discover', ['discover', 'creators', 'boards']], ['plus', '캠페인 생성', () => wizard(), []], ['gift', '제품 협찬', () => location.hash = '#/campaigns', ['campaigns', 'proposals', 'library', 'settlements']], ['bag', '공동 구매', () => location.hash = '#/groupbuy', ['groupbuy']], ['message', '문의', () => location.hash = '#/inquiries', ['inquiries']], ['settings', '설정', () => location.hash = '#/settings', ['settings']]]
      .map(([i, t, f, on]) => h('button', { title: t, 'aria-label': t, 'aria-current': on.includes(r) ? 'page' : null, class: on.includes(r) ? 'on' : '', onclick: f }, icon(i), h('span', { class: 'nav-label' }, t))),
    h('a', { class: 'admin-link', href: '../admin/index.html?role=brand&workspace=' + encodeURIComponent(appWorkspace.id), title: '어드민', 'aria-label': '어드민' }, icon('shield')),
    h('button', { class: 'rail-toggle', title: ui.railOpen ? '메뉴 접기' : '메뉴 펼치기', 'aria-label': ui.railOpen ? '메뉴 접기' : '메뉴 펼치기', 'aria-expanded': !!ui.railOpen, onclick: () => { ui.railOpen = !ui.railOpen; render(); } }, icon('panel')));
  if (appWorkspace.id !== 'local') top.append(h('span', { class: 'workspace-badge' }, (S.brand.name || appWorkspace.label) + (appWorkspace.sample ? ' · 샘플' : '')));
  const root = document.getElementById('root'); root.replaceChildren(h('div', { class: 'shell' + (ui.railOpen ? ' expanded' : '') }, rail, h('div', { class: 'main' }, top, page)));
  root.append(h('button', { class: 'fab', title: 'core-infl AI 열기', 'aria-label': 'core-infl AI 열기', 'aria-expanded': ui.aiOpen, onclick: () => { ui.aiOpen = !ui.aiOpen; render(); } }, icon('chat', 28)));
  if (ui.aiOpen) root.append(aiPanel());
  if (ui.sel.size && ['discover', 'creators'].includes(r)) root.append(h('div', { class: 'selbar' }, ui.sel.size + '명 선택', h('button', { class: 'btn', onclick: () => sendTo([...ui.sel]) }, '제안 보내기'), h('button', { class: 'btn', onclick: () => saveToBoard([...ui.sel]) }, '보드에 저장'), h('button', { class: 'btn', onclick: () => { ui.sel.clear(); render(); } }, '해제')));
  if (r === 'discover' && !S.onboarded) { S.onboarded = true; save(); onboarding(); }
}
addEventListener('hashchange', () => { ui.sel.clear(); render(); window.scrollTo(0, 0); });

// ===== 발견 =====
ui.scope = '전체'; ui.adv = { fMin: '', fMax: '', vMin: '', vMax: '', eMin: '', eMax: '' }; ui.cat = '뷰티';
const advOn = () => Object.values(ui.adv).some(v => v !== '');
const inRange = (v, lo, hi) => (lo === '' || v >= +lo) && (hi === '' || v <= +hi);
function match(c, q) { const t = ((ui.scope === '캡션 검색' ? '' : c.handle + ' ') + c.caption + ' ' + c.tags.join(' ')).toLowerCase(); const w = q.toLowerCase().split(/\s+/).filter(Boolean); return w.length ? w.filter(x => t.includes(x)).length / w.length : 1; }
function pgDiscover() {
  const A = ui.adv;
  let list = visible().filter(c => (!ui.filters.gender || c.gender === ui.filters.gender) && (!ui.filters.type || c.type === ui.filters.type) && (!ui.filters.ad || c.ad) && (!ui.filters.gb || c.fee === null || c.fee <= 300000) && inRange(c.followers, A.fMin, A.fMax) && inRange(c.views, A.vMin, A.vMax) && inRange(c.er, A.eMin, A.eMax));
  if (ui.q) list = list.map(c => [c, match(c, ui.q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  if (ui.imageHue !== null) { const d = c => Math.min(Math.abs(c.hue - ui.imageHue), 360 - Math.abs(c.hue - ui.imageHue)); list = [...list].sort((a, b) => d(a) - d(b)); }
  const inp = h('input', { 'aria-label': '검색어', placeholder: '한강에서 러닝하는 여자 크리에이터', value: ui.q, onkeydown: e => { if (e.key === 'Enter') { ui.q = inp.value; ui.show = 36; render(); } } });
  const chip = (l, on, f) => h('button', { class: 'chip' + (on ? ' on' : ''), onclick: f }, l);
  const scope = h('select', { class: 'scope', 'aria-label': '텍스트 검색 유형', onchange: e => { ui.scope = e.target.value; render(); } }, ['전체', '캡션 검색'].map(v => h('option', { selected: ui.scope === v }, v)));
  return h('div', { class: 'page discover-page' },
    h('div', { class: 'search' }, h('div', { class: 'in' }, scope, inp, h('button', { class: 'ib' + (advOn() ? ' on' : ''), title: '고급 필터', 'aria-label': '고급 검색', onclick: advFilter }, icon('sliders')), h('button', { class: 'ib' + (ui.imageHue !== null ? ' on' : ''), title: '이미지로 검색', 'aria-label': '이미지로 검색', onclick: imageSearch }, icon('image'))), ui.imageHue !== null ? h('button', { class: 'btn sm', onclick: () => { ui.imageHue = null; render(); } }, '이미지 해제') : null),
    h('div', { class: 'chips' }, h('select', { class: 'chip', onchange: e => { ui.cat = e.target.value; toast('데모: 카테고리는 뷰티 데이터만 있습니다.'); } }, ['뷰티', '패션', '리빙 · 라이프'].map(v => h('option', { selected: ui.cat === v }, v))), chip('여성', ui.filters.gender === '여성', () => { ui.filters.gender = ui.filters.gender === '여성' ? '' : '여성'; render(); }), chip('남성', ui.filters.gender === '남성', () => { ui.filters.gender = ui.filters.gender === '남성' ? '' : '남성'; render(); }), chip('피드', ui.filters.type === '피드', () => { ui.filters.type = ui.filters.type === '피드' ? '' : '피드'; render(); }), chip('릴스', ui.filters.type === '릴스', () => { ui.filters.type = ui.filters.type === '릴스' ? '' : '릴스'; render(); }), chip('#광고', ui.filters.ad, () => { ui.filters.ad = !ui.filters.ad; render(); }), chip('공구 · 제품추천', ui.filters.gb, () => { ui.filters.gb = !ui.filters.gb; render(); }), chip('고급 필터', advOn(), advFilter), advOn() ? chip('초기화', false, () => { ui.adv = { fMin: '', fMax: '', vMin: '', vMax: '', eMin: '', eMax: '' }; render(); }) : null, h('span', { class: 'result-count', title: '가상 크리에이터와 AI 생성 예시 이미지' }, list.length + '명', h('span', { class: 'demo-media-label' }, ' · 데모'))),
    list.length ? h('div', { class: 'masonry', 'aria-label':'크리에이터 콘텐츠' }, list.slice(0, ui.show).map((c,i) => tile(c,i))) : h('div', { class: 'empty' }, '조건에 맞는 크리에이터가 없습니다.'),
    list.length > ui.show ? h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn', onclick: () => { ui.show += 36; render(); } }, '더 보기')) : null);
}
function tile(c, index = 20) {
  const on = ui.sel.has(c.id);
  return h('div', { class: 'tile' + (on ? ' sel' : ''), style: 'aspect-ratio:100 / ' + c.ratio * .72 },
    media(c,{eager:index < 10}),
    h('button', { class: 'tile-open', 'aria-label': c.handle + ' 리포트 보기', onclick: () => detail(c.id) }),
    c.type === '릴스' ? h('span',{class:'tile-play','aria-hidden':true},icon('play',20)) : null,
    h('div', { class: 'tags' }, c.tags.slice(0, 2).map(t => h('i', '#' + t))),
    h('button', { class: 'ck', 'aria-label': c.handle + ' 선택', 'aria-pressed': on, onclick: () => { on ? ui.sel.delete(c.id) : ui.sel.add(c.id); render(); } }, on ? icon('check', 13) : null),
    h('div', { class: 'cap' }, h('div',{class:'tile-identity'},avatar(c),h('b', c.handle)),h('small', '팔로워 ' + man(c.followers) + ' · 조회수 ' + man(c.views))));
}
function imageSearch() {
  let pick = ui.imageHue; const sw = h('div', { class: 'row' });
  const draw = () => sw.replaceChildren(...[10, 50, 130, 200, 260, 320].map(hh => h('button', { style: `width:52px;height:52px;border-radius:12px;background:${grad(hh)};outline:${pick === hh ? '3px solid var(--acc)' : 'none'}`, onclick: () => { pick = hh; draw(); } })));
  draw();
  modal('이미지로 검색', h('div', {}, h('div', { class: 'demo' }, '데모: 실제 이미지 분석 대신 "무드 색상"으로 유사도 정렬합니다.'), sw), [['취소', () => { }], ['검색', () => { ui.imageHue = pick; ui.show = 36; render(); }, true]]);
}
// 고급 필터: 팔로워 수 / 평균 조회수 / 평균 참여율(ER) 범위
function advFilter() {
  const mk = (k, ph, suffix) => { const i = h('input', { type: 'number', min: 0, value: ui.adv[k], placeholder: ph, oninput: () => { ui.adv[k] = i.value; } }); return h('div', { class: 'rng' }, i, suffix ? h('span', suffix) : null); };
  const grp = (t, a, b, suf) => h('div', {}, h('div', { class: 'gl' }, t), h('div', { class: 'pair' }, mk(a, '최소', suf), h('span', '~'), mk(b, '최대', suf)));
  modal('고급 필터', h('div', { class: 'advbox' }, grp('팔로워 수', 'fMin', 'fMax'), grp('평균 조회수', 'vMin', 'vMax'), grp('평균 참여율(ER)', 'eMin', 'eMax', '%')),
    [['초기화', () => { ui.adv = { fMin: '', fMax: '', vMin: '', vMax: '', eMin: '', eMax: '' }; ui.show = 36; render(); }], ['적용', () => { ui.show = 36; render(); }, true]]);
}

// 5단계 온보딩. 예시 콘텐츠는 자체 생성 이미지로 구성.
function onboarding() {
  const ph = (hue, w, hgt, extra = '') => h('div', { class:'onboarding-preview', style: `width:${w}px;height:${hgt}px;border-radius:8px;overflow:hidden;${extra}` }, media(CREATORS[hue % CREATORS.length],{eager:true}));
  const pcard = (hue, w, hgt) => h('div', { class: 'pc', style: `width:${w}px` }, ph(hue, w, hgt, 'border-radius:10px 10px 0 0'), h('div', { class: 'pcf' }, h('i', '◔'), h('b')));
  const rng = (a, b, suf) => h('div', { class: 'pair' }, h('div', { class: 'rng ro' }, h('span', a), suf ? h('span', suf) : null), h('span', '–'), h('div', { class: 'rng ro' }, h('span', b), suf ? h('span', suf) : null));
  const kpi = (l, v) => h('div', { class: 'kp' }, h('div', { class: 'kl' }, l, h('i', 'ⓘ')), h('b', v));
  const steps = [
    ['AI가 이미지를 직접 분석해요', '태그·본문 검색으로 찾을 수 없던 포스트까지 발견하세요',
      () => h('div', { class: 'sps' }, h('div', { class: 'sp1 on' }, h('span', { class: 'st' }, '✦ 이미지 검색'), '🔍 한강에서 러닝하는 여자 크리에이터'), h('div', { class: 'sp1' }, h('span', { class: 'st' }, '# 캡션 검색'), '🔍 29CM'))],
    ['참고 이미지로도 검색할 수 있어요', '이미지를 복사한 뒤 검색창에서 ⌘V 또는 Ctrl+V로 붙여넣어 비슷한 게시물을 찾아보세요.',
      () => h('div', { style: 'display:grid;gap:22px;justify-items:center;width:100%' }, h('div', { class: 'pasted' }, ph(30, 86, 104, 'border-radius:6px'), h('b', '⧉')), h('div', { class: 'sbox' }, '🔍', ph(30, 24, 24, 'border-radius:4px')))],
    ['비슷한 크리에이터를 찾아보세요', '비슷한 스타일 더보기를 통해 비슷한 크리에이터를 손쉽게 찾을 수 있어요',
      () => h('div', { style: 'display:flex;gap:14px;align-items:center' }, h('div', { style: 'text-align:center;font-size:12px' }, pcard(20, 115, 154), h('div', { style: 'margin-top:12px;line-height:1.4' }, '비슷한 스타일', h('br'), '더보기')), h('span', { style: 'color:var(--sub)' }, '→'), pcard(60, 111, 148), pcard(150, 110, 148))],
    ['성과 지표로 좁혀보세요', '팔로워 수, 평균 조회수, 평균 참여율로 원하는 크리에이터를 좁혀보세요.',
      () => h('div', { class: 'advcard' }, h('b', { style: 'font-size:13px' }, '고급 필터'), h('div', { class: 'gl' }, '팔로워 수'), rng('10000', '50000'), h('div', { class: 'gl' }, '평균 조회수'), rng('30000', '100000'), h('div', { class: 'gl' }, '평균 참여율(ER)'), rng('2', '5', '%'))],
    ['크리에이터 리포트를 확인하세요', '카드 왼쪽 아래 프로필을 누르면 조회수, 참여율, 적정 원고료와 예상 CPM을 확인할 수 있어요.',
      () => h('div', { class: 'repcard' }, h('div', { class: 'rh' }, h('div', {}, h('b', '@core_infl_creator'), h('small', '크리에이터 리포트')), h('span', { class: 'pill' }, '예시 데이터')), h('b', { style: 'font-size:14px;display:block;margin:14px 0 10px' }, '핵심 지표 요약'),
        h('div', { class: 'kg' }, kpi('릴스 평균 조회수', '18만'), kpi('피드 평균 조회수', '10만'), kpi('전체 평균 조회수', '14만'), kpi('평균 참여율 (ER)', '4.8%'), kpi('평균 좋아요 수', '6.1천'), kpi('평균 댓글 수', '42')))],
  ];
  let i = 0; const bg = h('div', { class: 'modalbg' }); document.body.append(bg);
  const draw = () => { const [t, d, art] = steps[i], last = i === steps.length - 1;
    bg.replaceChildren(h('div', { class: 'ob' }, h('button', { class: 'x', title: '닫기', onclick: () => bg.remove() }, '✕'), h('div', { class: 'art', style: `height:${[289, 289, 289, 335, 385][i]}px` + (i >= 3 ? ';align-items:start;padding-top:42px' : '') }, art()), h('div', { class: 'obb' }, h('h2', t), h('p', d)),
      h('div', { class: 'obf' }, h('div', { class: 'dots' }, steps.map((_, k) => h('i', { class: k === i ? 'on' : '' }))), h('span', { class: 'sp' }), i > 0 ? h('button', { class: 'sqb', title: '이전', onclick: () => { i--; draw(); } }, '‹') : null, h('button', { class: 'btn dark', style: 'height:32px;padding:0 14px', onclick: () => { if (last) bg.remove(); else { i++; draw(); } } }, last ? '시작하기' : '다음 ›')))); };
  draw();
}

// ===== 크리에이터 표 =====
function pgCreators() {
  const f = ui.cf; let list = visible().filter(c => c.followers >= f.minF && c.followers <= f.maxF && c.er >= f.minER && (c.fee === null || c.fee <= f.maxFee) && (!f.gender || c.gender === f.gender) && (!f.type || c.type === f.type));
  if (ui.q) list = list.filter(c => match(c, ui.q) > 0);
  const k = ui.sort.k; list = [...list].sort((a, b) => ((a[k] ?? -1) - (b[k] ?? -1)) * ui.sort.d);
  const sel = (label, key, opts) => h('select', { class: 'chip', 'aria-label': label, onchange: e => { const [a, b] = e.target.value.split('|'); if (key === 'f') { f.minF = +a; f.maxF = +b; } else if (key === 'er') f.minER = +a; else if (key === 'fee') f.maxFee = +a; else f[key] = e.target.value; ui.show = 36; render(); } },
    ...opts.map(([l, v]) => h('option', { value: v, selected: (key === 'f' ? f.minF + '|' + f.maxF : key === 'er' ? String(f.minER) : key === 'fee' ? String(f.maxFee) : f[key]) === String(v) }, label + (l === '전체' ? '' : ' ' + l))));
  const th = (l, key) => h('th', { 'aria-sort': ui.sort.k === key ? (ui.sort.d < 0 ? 'descending' : 'ascending') : 'none' }, h('button', { class: 'table-sort', onclick: () => { ui.sort = { k: key, d: ui.sort.k === key ? -ui.sort.d : -1 }; render(); } }, l + (ui.sort.k === key ? (ui.sort.d < 0 ? ' ↓' : ' ↑') : ' ⇅')));
  const inp = h('input', { type: 'search', 'aria-label': '크리에이터 검색', placeholder: '계정명, 프로필 설명, 게시물 본문 검색', value: ui.q, onkeydown: e => { if (e.key === 'Enter') { ui.q = inp.value; ui.show = 36; render(); } } });
  const shown = list.slice(0, ui.show);
  const selectedAll = shown.length > 0 && shown.every(c => ui.sel.has(c.id));
  const checkbox = (label, checked, change) => h('input', { type: 'checkbox', 'aria-label': label, checked, onchange: change });
  return h('div', { class: 'page creators-page' },
    h('section', { class: 'creator-controls', 'aria-label': '크리에이터 검색 및 필터' },
      h('div', { class: 'creator-search' }, h('div', { class: 'creator-search-input' }, icon('search'), inp),
        h('select', { class: 'btn search-scope', 'aria-label': '검색 유형', onchange: e => { ui.scope = e.target.value; render(); } }, ['전체', '캡션 검색'].map(v => h('option', { selected: ui.scope === v }, v))),
        h('button', { class: 'btn search-help', 'aria-label': '검색 방법', onclick: () => toast('검색어를 입력하고 Enter를 누르세요. 여러 단어는 공백으로 구분할 수 있어요.') }, icon('help'))),
      h('div', { class: 'chips creator-filters' }, h('span', { class: 'filter-label' }, icon('sliders', 14), '필터'),
        sel('성별', 'gender', [['전체', ''], ['여성', '여성'], ['남성', '남성']]),
        sel('콘텐츠 유형', 'type', [['전체', ''], ['릴스', '릴스'], ['피드', '피드']]),
        sel('팔로워', 'f', [['전체', '0|1000000000'], ['1만 미만', '0|9999'], ['1만~10만', '10000|99999'], ['10만 이상', '100000|1000000000']]),
        sel('평균 참여율 (ER)', 'er', [['전체', 0], ['3% 이상', 3], ['6% 이상', 6]]),
        sel('적정 원고료', 'fee', [['전체', 1e9], ['10만 이하', 100000], ['30만 이하', 300000]]),
        h('button', { class: 'reset-filters', onclick: () => { ui.cf = { minF: 0, maxF: 1e9, minER: 0, maxFee: 1e9, gender: '', type: '' }; ui.q = ''; ui.show = 36; render(); } }, '초기화'))),
    h('section', { class: 'creator-results', 'aria-label': '크리에이터 검색 결과' },
      h('div', { class: 'cnt' }, h('span', { 'aria-live': 'polite' }, list.length.toLocaleString() + '명'), h('span', { class: 'sp' }),
        h('select', { class: 'btn', 'aria-label': '정렬', onchange: e => { const [k,d] = e.target.value.split('|'); ui.sort = { k, d: +d }; render(); } },
          [['팔로워 높은 순','followers|-1'],['팔로워 낮은 순','followers|1'],['조회수 높은 순','views|-1'],['참여율 높은 순','er|-1'],['원고료 낮은 순','fee|1']].map(([l,v]) => h('option', { value: v, selected: v === ui.sort.k + '|' + ui.sort.d }, l)))),
      h('p', { class: 'table-hint' }, '표를 좌우로 밀어 성과 지표와 최근 콘텐츠를 확인하세요.'),
      h('div', { class: 'creator-table-scroll', role: 'region', 'aria-label': '가로로 스크롤 가능한 크리에이터 표', tabindex: 0 },
        h('table', { class: 'creator-table' },
          h('colgroup', {}, ...[48,220,130,130,130,130,300,96].map(w => h('col', { style: 'width:' + w + 'px' }))),
          h('thead', {}, h('tr', {}, h('th', { class: 'check-cell' }, checkbox('현재 페이지 전체 선택', selectedAll, () => { shown.forEach(c => selectedAll ? ui.sel.delete(c.id) : ui.sel.add(c.id)); render(); })), h('th', { class: 'creator-cell' }, '크리에이터'), th('팔로워', 'followers'), th('평균 조회수', 'views'), th('참여율', 'er'), th('예상 원고료', 'fee'), h('th', { class: 'recent-cell' }, '최근 콘텐츠'), h('th', { class: 'l' }, '리포트'))),
          h('tbody', {}, ...shown.map(c => h('tr', { class: ui.sel.has(c.id) ? 'selected' : '' },
            h('td', { class: 'check-cell' }, checkbox(c.handle + ' 선택', ui.sel.has(c.id), () => { ui.sel.has(c.id) ? ui.sel.delete(c.id) : ui.sel.add(c.id); render(); })),
            h('td', { class: 'creator-cell' }, h('div', { class: 'creator-identity' }, avatar(c), h('button', { class: 'creator-handle', onclick: () => detail(c.id) }, '@' + c.handle))),
            h('td', c.followers.toLocaleString()), h('td', c.views.toLocaleString()), h('td', c.er + '%'), h('td', c.fee ? won(c.fee) : '제품 제공 협업 가능'),
            h('td', { class: 'recent-cell' }, h('div', { class: 'thumbs' }, [0,1,2].map(i => h('button', { class: 'content-thumb', 'aria-label': c.handle + '의 최근 콘텐츠 ' + (i+1) + ' 보기', onclick: () => detail(c.id) }, media(c,{variant:i}), c.type === '릴스' ? icon('play',12) : null)))),
            h('td', { class: 'l' }, h('button', { class: 'btn report-button', onclick: () => detail(c.id) }, '상세 보기'))))),
          !shown.length ? h('tbody', {}, h('tr', {}, h('td', { colspan: 8, class: 'empty' }, '조건에 맞는 크리에이터가 없습니다. 필터를 초기화하거나 다른 검색어를 입력해 보세요.'))) : null)),
      list.length > ui.show ? h('div', { class: 'load-more' }, h('button', { class: 'btn', onclick: () => { ui.show += 36; render(); } }, '더 보기')) : null));
}
function detail(id) {
  const c = byId(id); if (!c) return;
  document.querySelector('.drawer')?.close();
  const opener = document.activeElement;
  const d = h('dialog', {class:'drawer', 'aria-label':'@' + c.handle + ' 크리에이터 리포트'});
  const close = () => d.close();
  d.append(h('div', {class:'row report-heading'}, h('b', {style:'font-size:16px'}, '크리에이터 리포트'), h('span',{class:'sp'}), h('button',{class:'btn sm','aria-label':'리포트 닫기',onclick:close},icon('close',16),'닫기')),
    h('div',{class:'report-profile'},avatar(c),h('div',{},h('h2','@'+c.handle),h('p',c.caption),h('div',{class:'report-tags'},c.tags.map(t=>h('span',{class:'pill'},'#'+t))))),
    h('p',{class:'report-demo'},'가상 크리에이터 · AI 생성 예시 이미지 · 지표는 데모 데이터입니다.'),
    h('section',{class:'report-section'},h('h3','핵심 지표'),h('div',{class:'report-metrics'},[['팔로워',c.followers.toLocaleString()+'명'],['평균 조회수',c.views.toLocaleString()+'회'],['평균 참여율 (ER)',c.er+'%'],['예상 원고료',c.fee?won(c.fee):'제품 제공 협업']].map(([l,v])=>h('div',{},h('small',l),h('strong',v))))),
    h('section',{class:'report-section'},h('div',{class:'row'},h('h3','최근 콘텐츠'),h('span',{class:'sp'}),h('span',{class:'report-content-type'},c.type+' · '+c.gender)),h('div',{class:'report-gallery'},[0,1,2].map(i=>h('div',{class:'report-content'},media(c,{variant:i,eager:true}),c.type==='릴스'?h('span',{class:'tile-play','aria-hidden':true},icon('play',20)):null))),h('p',{class:'report-description'},c.caption+(c.ad?' · 광고 경험 있음':''))),
    h('div',{class:'report-actions'},h('button',{class:'btn dark',onclick:()=>{close();sendTo([id]);}},'제안 보내기'),h('button',{class:'btn',onclick:()=>{close();saveToBoard([id]);}},'보드에 저장'),h('button',{class:'btn',onclick:()=>{S.excluded.push(id);save();close();toast('제외했습니다. 모든 검색에서 숨겨집니다.');render();}},icon('eyeoff'),'제외')));
  d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
  d.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const controls=[...d.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')];
    const first=controls[0],last=controls[controls.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  d.addEventListener('close',()=>{d.remove();opener?.isConnected&&opener.focus();},{once:true});
  document.body.append(d);d.showModal();
}
function pgExcluded() {
  const body = h('div', {}, S.excluded.length ? S.excluded.map(id => h('div', { class: 'row', style: 'padding:6px 0;border-bottom:1px solid var(--line)' }, '@' + byId(id).handle, h('span', { class: 'sp' }), h('button', { class: 'btn sm', onclick: () => { S.excluded = S.excluded.filter(x => x !== id); save(); render(); toast('제외를 해제했습니다.'); } }, '해제'))) : h('div', { class: 'empty' }, '아직 제외한 크리에이터가 없습니다.'), h('p', { style: 'color:var(--sub);margin-top:10px' }, '제외한 크리에이터는 검색·추천·자동제안과 저장된 보드에 노출되지 않습니다.'));
  modal('제외한 크리에이터', body, [['닫기', () => { }]]);
}
function addCreator() {
  const i = h('input', { placeholder: '@계정명' });
  modal('크리에이터 추가', h('div', {}, h('div', { class: 'demo' }, '데모: 실제 Instagram 조회 없이 가상 프로필로 등록됩니다.'), field('Instagram 계정', i)), [['취소', () => { }], ['추가', () => { const hd = i.value.replace(/^@/, '').trim(); if (!hd) { toast('계정명을 입력하세요.'); return false; } const r = mulberry(hd.length * 977 + hd.charCodeAt(0)); const fo = Math.round(10 ** (3 + r() * 2.5)); CoreInflData.upsert({ id: 'x' + Date.now(), handle: hd, followers: fo, views: Math.round(fo * .3), er: 3, fee: fo < 8000 ? null : Math.round(fo * 2.5 / 10000) * 10000, gender: '여성', type: '릴스', ad: false, tags: ['데일리'], hue: Math.floor(r() * 360), ratio: 160, caption: CAP.데일리 }); CREATORS.splice(0, CREATORS.length, ...CoreInflData.list()); toast('@' + hd + ' 추가됨'); ui.cf = { minF: 0, maxF: 1e9, minER: 0, maxFee: 1e9, gender: '', type: '' }; render(); }, true]]);
}

// ===== 보드 =====
function saveToBoard(ids) {
  const sel = h('select', {}, ...S.boards.map(b => h('option', { value: b.id }, b.name)), h('option', { value: '__new' }, '+ 새 보드'));
  const nm = h('input', { placeholder: '새 보드 이름' });
  modal('보드에 저장', h('div', {}, field('보드', sel), field('새 보드 이름 (새 보드 선택 시)', nm)), [['취소', () => { }], ['저장', () => { let b = S.boards.find(x => x.id === sel.value); if (!b) { b = { id: nid('b'), name: nm.value.trim() || '새 보드', ids: [] }; S.boards.push(b); } ids.forEach(i => !b.ids.includes(i) && b.ids.push(i)); save(); ui.sel.clear(); toast(`'${b.name}'에 ${ids.length}명 저장`); render(); }, true]]);
}
function pgBoards() {
  return h('div', { class: 'page' }, h('div', { class: 'row', style: 'margin-bottom:12px' }, h('h1', '보드'), h('span', { class: 'sp' }), h('button', { class: 'btn dark', onclick: () => { const n = h('input', { placeholder: '보드 이름' }); modal('새 보드', field('이름', n), [['취소', () => { }], ['만들기', () => { if (!n.value.trim()) return false; S.boards.push({ id: nid('b'), name: n.value.trim(), ids: [] }); save(); render(); }, true]]); } }, '새 보드')),
    S.boards.length ? S.boards.map(b => h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', b.name), h('span', { class: 'pill' }, b.ids.filter(i => !S.excluded.includes(i)).length + '명'), h('span', { class: 'sp' }), h('button', { class: 'btn sm', onclick: () => sendTo(b.ids.filter(i => !S.excluded.includes(i))) }, '제안 보내기'), h('button', { class: 'btn sm', onclick: () => { S.boards = S.boards.filter(x => x !== b); save(); render(); } }, '삭제')),
      h('div', { class: 'thumbs', style: 'margin-top:10px;flex-wrap:wrap' }, b.ids.filter(i => !S.excluded.includes(i)).map(i => h('button', { class:'board-preview', 'aria-label':byId(i).handle+' 리포트 보기', onclick: () => detail(i) }, media(byId(i)), h('span', '@' + byId(i).handle)))))) : h('div', { class: 'empty' }, h('b', '보드가 없습니다'), h('br'), '첫 번째 보드를 만들어보세요.'));
}

// ===== 캠페인 / 제안 =====
function monthCount() { const m = new Date().toISOString().slice(0, 7); return S.campaigns.filter(c => c.created.startsWith(m)).length; }
function wizard(prefill) {
  if (S.accountStatus === 'suspended') { toast('운영이 중지된 브랜드입니다. 서비스 운영자에게 문의해 주세요.'); return; }
  const l = limits(); if (monthCount() >= l.campaigns) { toast(`캠페인 생성 한도(${l.campaigns}개)에 도달했습니다. 설정에서 플랜을 확인하세요.`); return; }
  const f = { type: h('select', {}, h('option', '제품 협찬'), h('option', '공동구매')), name: h('input', { placeholder: '예: 수분 크림 협찬 캠페인' }), prod: h('input', { placeholder: '제품명' }), goal: h('input', { type: 'number', value: 3, min: 1 }), cap: h('input', { type: 'number', value: 300000, step: 50000 }), tags: h('input', { placeholder: '선호 태그 (쉼표) 예: 스킨케어, 민감성' }) };
  modal('캠페인 생성', h('div', {}, field('유형', f.type), field('캠페인 이름', f.name), field('제품', f.prod), field('목표 인원', f.goal), field('원고료 상한(원)', f.cap), field('선호 태그', f.tags)),
    [['취소', () => { }], ['생성', () => { if (!f.name.value.trim()) { toast('캠페인 이름을 입력하세요.'); return false; } const c = { id: nid('K'), type: f.type.value, name: f.name.value.trim(), product: f.prod.value.trim(), goal: Math.max(1, +f.goal.value || 1), cap: +f.cap.value || 300000, tags: f.tags.value.split(',').map(x => x.trim()).filter(Boolean), created: new Date().toISOString(), auto: true }; S.campaigns.push(c); save(); toast('캠페인을 만들었습니다.'); location.hash = '#/campaigns'; render(); if (prefill?.length) pickCampaign(prefill, c.id); }, true]]);
}
function sendTo(ids) {
  if (!ids.length) return;
  if (!S.campaigns.length) { toast('먼저 캠페인을 만드세요.'); wizard(ids); return; }
  const sel = h('select', {}, ...S.campaigns.map(c => h('option', { value: c.id }, `${c.name} (${c.type})`)));
  modal(`${ids.length}명에게 제안 보내기`, field('캠페인', sel), [['취소', () => { }], ['보내기', () => pickCampaign(ids, sel.value), true]]);
}
function sentCount() { return S.proposals.length; }
function pickCampaign(ids, cid) {
  if (S.accountStatus === 'suspended') { toast('운영이 중지된 브랜드입니다.'); return false; }
  const l = limits(), room = l.sends - sentCount(); if (room <= 0) { toast('발송 한도에 도달했습니다.'); return false; }
  const c = S.campaigns.find(x => x.id === cid); let n = 0;
  for (const id of ids.slice(0, room)) { if (S.proposals.some(p => p.cid === cid && p.creator === id)) continue; const cr = byId(id); S.proposals.push({ id: nid('P'), cid, creator: id, fee: cr.fee ?? 0, stage: '제안', created: new Date().toISOString(), rights: Math.random() < .6 }); n++; }
  ui.sel.clear(); save(); toast(n ? `${n}명에게 제안을 보냈습니다. (${c.name})` : '이미 제안한 크리에이터입니다.'); render();
}
function respond(p) { // 제안 응답 시뮬레이션: 수락 → 협의 + 문의 스레드 생성
  p.stage = '협의'; const cr = byId(p.creator), c = S.campaigns.find(x => x.id === p.cid);
  S.threads.push({ id: nid('T'), pid: p.id, unread: true, answered: false, msgs: [{ from: 'cr', t: `안녕하세요 @${cr.handle}입니다. '${c.name}' 제안 감사합니다. 일정과 배송은 어떻게 진행되나요?` }] });
}
function runAgent(c) {
  if (S.accountStatus === 'suspended') { toast('운영이 중지된 브랜드입니다.'); return; }
  if (c.auto === false) { toast('중지된 캠페인입니다. 어드민에서 다시 시작할 수 있어요.'); return; }
  const already = new Set(S.proposals.filter(p => p.cid === c.id).map(p => p.creator));
  const need = Math.max(0, c.goal - S.proposals.filter(p => p.cid === c.id && p.stage !== '제안').length);
  if (!need) { toast('목표 인원을 이미 채웠습니다.'); return; }
  const pool = visible().filter(x => !already.has(x.id) && (x.fee === null || x.fee <= c.cap)).map(x => [x, (c.tags.length ? c.tags.filter(t => x.tags.includes(t)).length : 0) * 10 + Math.log10(x.views + 1) + Math.random()]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const batch = pool.slice(0, Math.min(need * 3, limits().sends - sentCount())); if (!batch.length) { toast('보낼 수 있는 후보/발송 한도가 없습니다.'); return; }
  let acc = 0; batch.forEach(cr => { const p = { id: nid('P'), cid: c.id, creator: cr.id, fee: cr.fee ?? 0, stage: '제안', created: new Date().toISOString(), rights: Math.random() < .6 }; S.proposals.push(p); if (Math.random() < .4) { respond(p); acc++; } });
  save(); toast(`AI가 ${batch.length}명에게 제안, ${acc}명이 수락했습니다. (응답은 데모용 무작위)`); render();
}
const subnav = cur => h('div', { class: 'subnav' }, [['campaigns', '캠페인'], ['proposals', '제안 관리'], ['library', '콘텐츠 갤러리'], ['settlements', '정산']].map(([k, l]) => h('a', { class: cur === k ? 'on' : '', href: '#/' + k }, l)));
function pgCampaigns() {
  const st = s => S.proposals.filter(p => p.stage === s).length;
  return h('div', { class: 'page' }, subnav('campaigns'), h('div', { class: 'row', style: 'margin-bottom:12px' }, h('h1', '캠페인'), h('span', { class: 'pill' }, `이번 달 ${monthCount()} / ${limits().campaigns}`), h('span', { class: 'sp' }), h('button', { class: 'btn dark', onclick: () => wizard() }, '캠페인 만들기')),
    h('div', { class: 'kpis' }, [['협상 요청', st('협의')], ['출고 대기', st('출고')], ['정산 대기', st('정산대기')], ['완료', st('완료')]].map(([l, v]) => h('div', { class: 'kpi' }, h('small', l), h('b', v)))),
    S.campaigns.length ? S.campaigns.map(c => { const ps = S.proposals.filter(p => p.cid === c.id), ok = ps.filter(p => p.stage !== '제안').length, pct = Math.min(100, ok / c.goal * 100);
      return h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', c.name), h('span', { class: 'pill acc' }, c.type), h('span', { class: 'sp' }), h('button', { class: 'btn sm', onclick: () => runAgent(c) }, '✦ 오늘 모집 실행'), h('button', { class: 'btn sm', onclick: () => { S.campaigns = S.campaigns.filter(x => x !== c); S.proposals = S.proposals.filter(p => p.cid !== c.id); S.threads = S.threads.filter(t => S.proposals.some(p => p.id === t.pid)); save(); render(); } }, '삭제')),
        h('p', { style: 'color:var(--sub);margin-top:4px' }, `${c.product || '제품 미입력'} · 목표 ${c.goal}명 · 원고료 상한 ${won(c.cap)}${c.tags.length ? ' · #' + c.tags.join(' #') : ''}`), h('div', { class: 'bar' }, h('i', { style: `width:${pct}%` })),
        h('div', { class: 'row', style: 'color:var(--sub)' }, `달성 ${ok} / ${c.goal}`, `총 발송 ${ps.length}`, `응답 대기 ${ps.filter(p => p.stage === '제안').length}`, `수락 ${ok}`)); }) : h('div', { class: 'empty' }, h('b', '등록된 캠페인이 없습니다.'), h('br'), '첫 캠페인을 만들어보세요.'));
}
const NEXT = { 제안: ['수락 시뮬레이션', p => respond(p)], 협의: ['합의 완료 → 출고 요청', p => p.stage = '출고'], 출고: ['출고 완료', p => p.stage = '업로드'], 업로드: ['콘텐츠 업로드 확인', p => p.stage = '정산대기'], 정산대기: ['정산 페이지로', () => location.hash = '#/settlements'], 완료: null };
function pgProposals() {
  const tabs = [['tasks', '할 일'], ['cal', '업로드 캘린더'], ['all', '전체 내역']];
  const rows = S.proposals.filter(p => ui.tab === 'all' || (ui.tab === 'tasks' && !['완료'].includes(p.stage)) || ui.tab === 'cal' && p.stage === '업로드');
  return h('div', { class: 'page' }, subnav('proposals'), h('h1', '제안 관리'), h('p', { class: 'lead' }, '제안 협의부터 출고와 콘텐츠 진행, 정산까지 관리합니다.'),
    h('div', { class: 'chips' }, tabs.map(([k, l]) => h('button', { class: 'chip' + (ui.tab === k ? ' on' : ''), onclick: () => { ui.tab = k; render(); } }, l))),
    rows.length ? h('div', { class: 'card', style: 'padding:0;overflow:auto' }, h('table', {}, h('tr', {}, h('th', '제안 ID'), h('th', '캠페인'), h('th', '크리에이터'), h('th', '원고료'), h('th', '상태'), h('th', '')), ...rows.map(p => { const c = S.campaigns.find(x => x.id === p.cid), nx = NEXT[p.stage]; return h('tr', {}, h('td', p.id), h('td', c?.name || '-'), h('td', '@' + byId(p.creator).handle), h('td', p.fee ? won(p.fee) : '제품 제공'), h('td', h('span', { class: 'pill ' + (p.stage === '완료' ? 'ok' : p.stage === '제안' ? '' : 'acc') }, p.stage)), h('td', nx ? h('button', { class: 'btn sm', onclick: () => { nx[1](p); save(); render(); } }, nx[0]) : '')); }))) : h('div', { class: 'empty' }, ui.tab === 'cal' ? '예정된 업로드가 없습니다.' : '진행 중인 제안이 없습니다.'));
}
function pgLibrary() {
  const done = S.proposals.filter(p => p.stage === '완료'); let rf = ui.rf || '';
  return h('div', { class: 'page' }, subnav('library'), h('div', { class: 'row', style: 'margin-bottom:8px' }, h('div', {}, h('h1', '콘텐츠 갤러리'), h('p', { class: 'lead', style: 'margin:0' }, '완료된 결과 콘텐츠와 2차 활용 조건을 한 곳에서 확인하세요.')), h('span', { class: 'sp' }), h('button', { class: 'btn dark', onclick: () => toast('데모: 광고 소재 만들기는 구현하지 않았습니다.') }, '광고 소재 만들기')),
    h('div', { class: 'chips' }, h('select', { class: 'chip', onchange: e => { ui.rf = e.target.value; render(); } }, h('option', { value: '' }, '전체 권리'), h('option', { value: 'y', selected: rf === 'y' }, '2차 활용 허용'), h('option', { value: 'n', selected: rf === 'n' }, '2차 활용 불가'))),
    done.filter(p => !rf || (rf === 'y') === p.rights).length ? h('div', { class: 'masonry' }, done.filter(p => !rf || (rf === 'y') === p.rights).map(p => { const c = byId(p.creator); return h('div', { class: 'tile', style: `height:${c.ratio * 1.4}px` }, media(c), h('div', { class: 'tags' }, h('i', p.rights ? '2차 활용 허용' : '2차 활용 불가')), h('div', { class: 'cap' }, h('b', '@' + c.handle), S.campaigns.find(x => x.id === p.cid)?.name || '')); })) : h('div', { class: 'empty' }, h('b', '표시할 콘텐츠가 없습니다.'), h('br'), '제안을 완료(정산)하면 여기에 쌓입니다.'));
}
function pgSettlements() {
  const due = S.proposals.filter(p => p.stage === '정산대기'), paid = S.proposals.filter(p => p.stage === '완료');
  const tab = ui.setStatus;
  const settle = p => { if (S.balance < p.fee) { toast('정산 잔액이 부족합니다. 충전 후 다시 시도하세요.'); return; } S.balance -= p.fee; p.stage = '완료'; p.paidAt = new Date().toISOString(); save(); toast(p.id + ' 정산 완료'); render(); };
  return h('div', { class: 'page' }, subnav('settlements'), h('div', { class: 'row', style: 'margin-bottom:10px' }, h('div', {}, h('h1', '정산'), h('p', { class: 'lead', style: 'margin:0' }, '잔액, 크리에이터별 정산 준비 상태, 요청 결과를 한곳에서 관리하세요.')), h('span', { class: 'sp' }),
    h('button', { class: 'btn dark', onclick: () => { const a = h('select', {}, [500000, 1000000, 3000000].map(v => h('option', { value: v }, won(v)))); modal('정산금 충전', h('div', {}, h('div', { class: 'demo' }, '데모: 실제 결제 없이 잔액만 늘어납니다.'), field('충전 금액', a)), [['취소', () => { }], ['충전', () => { S.balance += +a.value; S.charges.unshift({ t: new Date().toISOString(), v: +a.value }); save(); render(); }, true]]); } }, '정산금 충전')),
    h('div', { class: 'kpis' }, h('div', { class: 'kpi' }, h('small', '정산 잔액'), h('b', won(S.balance))), h('div', { class: 'kpi' }, h('small', '정산 대상'), h('b', due.length + '건')), h('div', { class: 'kpi' }, h('small', '지급 완료'), h('b', paid.length + '건'))),
    h('div', { class: 'chips' }, ['대상', '지급 이력', '충전 내역'].map(k => h('button', { class: 'chip' + (tab === k ? ' on' : ''), onclick: () => { ui.setStatus = k; render(); } }, k === '대상' ? '정산 대상' : k))),
    tab === '충전 내역' ? (S.charges.length ? h('div', { class: 'card' }, S.charges.map(c => h('div', { class: 'row', style: 'padding:6px 0' }, c.t.slice(0, 16).replace('T', ' '), h('span', { class: 'sp' }), '+' + won(c.v)))) : h('div', { class: 'empty' }, '충전 내역이 없습니다.'))
      : h('div', { class: 'card', style: 'padding:0;overflow:auto' }, h('table', {}, h('tr', {}, ['캠페인 ID', '캠페인', '크리에이터', '제안 ID', '원고료', '잔액 차감', '실지급액', '지급 준비'].map(x => h('th', x))), ...(tab === '대상' ? due : paid).map(p => h('tr', {}, h('td', p.cid), h('td', S.campaigns.find(c => c.id === p.cid)?.name || '-'), h('td', '@' + byId(p.creator).handle), h('td', p.id), h('td', won(p.fee)), h('td', won(p.fee)), h('td', won(p.fee)), h('td', tab === '대상' ? h('button', { class: 'btn sm dark', onclick: () => settle(p) }, '정산하기') : h('span', { class: 'pill ok' }, '완료')))))) ,
    (tab === '대상' ? due : paid).length || tab === '충전 내역' ? null : h('div', { class: 'empty' }, '표시할 내역이 없습니다.'));
}

// ===== 공동구매 (랜딩 설명 기반의 단순 구현) =====
function pgGroupbuy() {
  const url = h('input', { placeholder: '상품 링크를 붙여넣으세요', style: 'flex:1;border:1px solid var(--line);border-radius:8px;padding:7px 10px' });
  const items = S.gb || (S.gb = []);
  return h('div', { class: 'page' }, h('h1', '공동 구매'), h('p', { class: 'lead' }, '상품을 등록하면 크리에이터별 판매 링크가 만들어지고 주문·정산 현황을 볼 수 있습니다. 플랫폼 수수료 없음(랜딩 문구).'),
    h('div', { class: 'demo' }, '데모: 링크의 가격·옵션을 실제로 불러오지 않고, 입력값으로 가상 상품을 등록합니다. 주문은 시뮬레이션입니다.'),
    h('div', { class: 'row', style: 'margin-bottom:12px' }, url, h('button', { class: 'btn dark', onclick: () => { if (!url.value.trim()) { toast('상품 링크를 입력하세요.'); return; } const r = mulberry(url.value.length * 31); const price = Math.round((50000 + r() * 150000) / 1000) * 1000; items.push({ id: nid('G'), url: url.value.trim().slice(0, 120), name: '공동구매 상품 ' + (items.length + 1), price, gb: Math.round(price * .8 / 100) * 100, links: [], orders: 0 }); save(); render(); } }, '상품 등록')),
    items.length ? items.map(g => h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', g.name), h('span', { class: 'pill' }, `${won(g.price)} → 공동구매가 ${won(g.gb)}`), h('span', { class: 'sp' }), h('button', { class: 'btn sm', onclick: () => { const free = visible().filter(c => !g.links.includes(c.id)).slice(0, 1)[0]; if (free) { g.links.push(free.id); save(); render(); } } }, '+ 크리에이터 링크'), h('button', { class: 'btn sm', onclick: () => { g.orders += g.links.length * (1 + Math.floor(Math.random() * 5)); save(); render(); } }, '주문 시뮬레이션')),
      h('div', { class: 'kpis', style: 'margin:10px 0 0' }, [['활성 링크', g.links.length + '개'], ['주문', g.orders + '건'], ['매출', won(g.orders * g.gb)]].map(([l, v]) => h('div', { class: 'kpi' }, h('small', l), h('b', v)))), g.links.length ? h('p', { style: 'color:var(--sub);margin-top:8px' }, g.links.map(i => '@' + byId(i).handle).join(', ')) : null)) : h('div', { class: 'empty' }, '등록된 상품이 없습니다.'));
}

// ===== 문의 =====
const BOT = [[/일정|언제|마감|업로드/, c => `캠페인 일정 기준으로 안내드립니다. 출고 후 업로드까지 보통 7일 내외이며, 조정이 필요하면 브랜드 확인 후 확정 안내드릴게요.`], [/배송|출고|택배|발송/, c => `제품은 합의 완료 후 순차 출고됩니다. 송장 등록 시 알림을 드립니다.`], [/원고료|비용|금액|페이/, (c, p) => p.fee ? `이번 제안 원고료는 ${won(p.fee)}입니다. 조정이 필요하면 브랜드 확인이 필요해 전달드리겠습니다.` : `이번 건은 제품 제공 협업입니다.`]];
function pgInquiries() {
  const ts = S.threads, flt = ui.invTab, list = ts.filter(t => flt === '전체' || (flt === '읽지 않음' && t.unread) || (flt === '미답변' && !t.answered) || (flt === '진행 중' && S.proposals.find(p => p.id === t.pid)?.stage !== '완료'));
  const cur = ts.find(t => t.id === ui.thread);
  const ctx = t => { const p = S.proposals.find(x => x.id === t.pid); return [p, byId(p.creator), S.campaigns.find(c => c.id === p.cid)]; };
  const box = h('input', { placeholder: '메시지를 입력하세요...' });
  const send = () => { const v = box.value.trim(); if (!v || !cur) return; cur.msgs.push({ from: 'me', t: v }); cur.answered = true; save();
    if (S.autoReply) { const [p, cr, c] = ctx(cur); const hit = BOT.find(b => b[0].test(cur.msgs.at(-1).t) || b[0].test(cur.msgs.filter(m => m.from === 'cr').at(-1)?.t || '')); setTimeout(() => { cur.msgs.push({ from: 'ai', t: 'AI 자동 응답 · ' + (hit ? hit[1](c, p) : '문의 확인했습니다. 담당자가 확인 후 답변드리겠습니다.') }); save(); if (route() === 'inquiries') render(); }, 500); }
    render(); };
  return h('div', { class: 'page' }, h('div', { class: 'row', style: 'margin-bottom:10px' }, h('h1', '문의'), h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: () => { ts.forEach(t => t.unread = false); save(); render(); } }, '모두 읽음 처리'), h('label', { class: 'btn' }, h('input', { type: 'checkbox', checked: S.autoReply, onchange: e => { S.autoReply = e.target.checked; save(); } }), 'AI 자동 응답')),
    h('div', { class: 'chips' }, ['전체', '진행 중', '읽지 않음', '미답변'].map(k => h('button', { class: 'chip' + (flt === k ? ' on' : ''), onclick: () => { ui.invTab = k; render(); } }, k))),
    h('div', { class: 'chatwrap' }, h('div', { class: 'tlist' }, list.length ? list.map(t => { const [, cr] = ctx(t); return h('div', { class: 'titem' + (cur?.id === t.id ? ' on' : ''), onclick: () => { ui.thread = t.id; t.unread = false; save(); render(); } }, h('b', '@' + cr.handle, t.unread ? h('span', { class: 'pill bad' }, 'N') : null), h('small', t.msgs.at(-1).t)); }) : h('div', { class: 'empty' }, '아직 문의가 없습니다.')),
      cur ? h('div', { class: 'tview' }, h('div', { class: 'msgs' }, cur.msgs.map(m => h('div', { class: 'msg ' + (m.from === 'cr' ? '' : m.from) }, m.t))), h('div', { class: 'send' }, box, h('button', { class: 'btn dark', onclick: send }, '보내기'))) : h('div', { class: 'empty' }, '채팅방을 선택하세요')));
}

// ===== 설정 =====
function pgSettings() {
  const tabs = [['sub', '구독 관리'], ['brand', '회원 정보'], ['noti', '알림']];
  const body = ui.setTab === 'sub' ? h('div', {}, h('h1', '구독 플랜'), h('p', { class: 'lead' }, '무료체험 종료 후 원하는 플랜을 선택하여 계속 이용하실 수 있습니다'), h('div', { class: 'demo' }, '데모: 실제 결제 없이 플랜만 바뀝니다. 체험 한도(캠페인 2개·발송 100건)는 데모 규칙입니다.'),
    h('div', { class: 'plans' },
      ...[['STANDARD', '단일 브랜드/카테고리, 기본 협업량', ['월 협업 30건 이하', '캠페인 생성 월 5개 · 발송량 월 1,000건', '압도적인 크리에이터 검색 기능', '브랜드 감도에 맞춘 크리에이터 자동 제안, 협상 기능', '문의량을 50% 줄여주는 커스텀 CX 매니저', '제품 협찬 + 공동구매까지 (추가 수수료 0원)']], ['PRO', '더 많은 협업량', ['월 협업 100건 이하', '캠페인 생성 월 15개 · 발송량 월 3,000건', 'Standard의 모든 기능', 'Standard보다 3배 이상 많은 사용량']]].map(([k, d, ls]) => h('div', { class: 'plan' + (S.plan === k ? ' cur' : '') }, h('h3', k), h('p', { style: 'color:var(--sub);font-size:12px' }, d), h('div', { class: 'pr' }, won(PLAN[k].price), h('small', { style: 'font-size:12px;color:var(--sub);font-weight:400' }, ' /월 (VAT 별도)')), h('ul', ls.map(x => h('li', x))), h('button', { class: 'btn dark', disabled: S.plan === k, onclick: () => { S.plan = k; save(); toast(k + ' 플랜으로 변경(데모)'); render(); } }, S.plan === k ? '이용 중' : '결제하기'))),
      h('div', { class: 'plan' }, h('h3', 'ENTERPRISE'), h('p', { style: 'color:var(--sub);font-size:12px' }, '복수 브랜드, 플랫폼 맞춤 지원'), h('div', { class: 'pr' }, '별도 문의'), h('ul', ['월 협업 100건 초과 · 맞춤 운영', 'Pro의 모든 기능', '제한 없는 사용량', '전담 매니저 지원', '커스텀 개발, API 연동 등'].map(x => h('li', x))), h('a', { class: 'btn', href: 'mailto:core-infl@overflowing.team' }, '문의하기'))),
    S.plan ? h('p', { style: 'margin-top:12px' }, h('button', { class: 'btn', onclick: () => { S.plan = null; save(); render(); } }, '구독 해지(데모)')) : h('p', { style: 'margin-top:12px;color:var(--sub)' }, '현재: 구독 없음'))
    : ui.setTab === 'brand' ? (() => { const f = {}; const mk = (k, l) => { f[k] = h('input', { value: S.brand[k] || '' }); return field(l, f[k]); };
      return h('div', { style: 'max-width:480px' }, h('h1', '회원 정보'), h('p', { class: 'lead' }, '브랜드와 담당자 정보를 최신 상태로 관리하세요.'), mk('name', '브랜드명 *'), mk('company', '회사명 *'), mk('biz', '사업자번호 (숫자만)'), mk('phone', '연락처 (숫자만)'), mk('site', '웹사이트'),
        h('button', { class: 'btn dark', onclick: () => { if (!f.name.value.trim() || !f.company.value.trim()) { toast('브랜드명과 회사명은 필수입니다.'); return; } for (const k of ['biz', 'phone']) if (f[k].value && !/^\d+$/.test(f[k].value)) { toast('사업자번호·연락처는 숫자만 입력하세요.'); return; } for (const k in f) S.brand[k] = f[k].value.trim(); save(); toast('저장했습니다.'); } }, '변경 사항 저장')); })()
      : h('div', {}, h('h1', '알림'), h('p', { class: 'lead' }, '데모에서는 알림을 발송하지 않습니다.'), h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: S.autoReply, onchange: e => { S.autoReply = e.target.checked; save(); } }), '문의 AI 자동 응답'));
  return h('div', { class: 'page' }, h('div', { class: 'chips' }, tabs.map(([k, l]) => h('button', { class: 'chip' + (ui.setTab === k ? ' on' : ''), onclick: () => { ui.setTab = k; render(); } }, l))), body);
}

// ===== core-infl AI 패널 (규칙 기반) =====
function aiPanel() {
  const ask = q => {
    ui.aiLog.push({ r: 'me', t: q }); let a;
    if (/캠페인 생성/.test(q)) { a = '캠페인 생성 창을 열었어요.'; setTimeout(() => wizard(), 50); }
    else if (/문의/.test(q) && /(정리|답장)/.test(q)) { const u = S.threads.filter(t => !t.answered); a = u.length ? `답장이 필요한 문의 ${u.length}건:\n` + u.map(t => { const p = S.proposals.find(x => x.id === t.pid); return `· @${byId(p.creator).handle}: ${t.msgs.at(-1).t.slice(0, 40)}`; }).join('\n') : '답장이 필요한 문의가 없습니다.'; }
    else if (/서비스 문의|core-infl/.test(q)) a = '서비스 문의: core-infl@overflowing.team / 0505-008-6005 (랜딩 하단 공개 정보)';
    else a = '이 데모는 규칙 기반이라 아래 세 가지만 답해요.';
    ui.aiLog.push({ r: 'ai', t: a }); render();
  };
  const i = h('input', { placeholder: '메시지를 입력하세요...', style: 'flex:1;border:1px solid var(--line);border-radius:8px;padding:6px 10px', onkeydown: e => { if (e.key === 'Enter' && i.value.trim()) { const v = i.value; i.value = ''; ask(v); } } });
  return h('div', { class: 'ai' }, h('div', { class: 'row', style: 'padding:10px 12px;border-bottom:1px solid var(--line)' }, h('b', 'core-infl AI'), h('span', { class: 'pill' }, '규칙 기반 · LLM 아님'), h('span', { class: 'sp' }), h('button', { class: 'btn sm', onclick: () => { ui.aiOpen = false; render(); } }, '닫기')),
    h('div', { class: 'msgs' }, ui.aiLog.length ? ui.aiLog.map(m => h('div', { class: 'msg ' + (m.r === 'me' ? 'me' : ''), style: 'white-space:pre-wrap' }, m.t)) : h('div', { class: 'empty', style: 'padding:14px' }, '무엇을 도와드릴까요?')),
    h('div', { class: 'hint' }, ['캠페인 생성', '답장 필요한 문의 정리', 'core-infl 서비스 문의'].map(q => h('button', { class: 'btn sm', onclick: () => ask(q) }, q))), h('div', { class: 'send' }, i));
}

addEventListener('storage', event => {
 if(event.key===KEY){S=Object.assign(seed(),JSON.parse(event.newValue||'{}'));render();}
 if(event.key===CoreInflData.KEY){CREATORS.splice(0,CREATORS.length,...CoreInflData.list());render();}
});
render();
