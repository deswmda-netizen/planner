// ===== 기본 설정 =====
const DEFAULT_CATS = [
  { id: 'exercise', name: '운동', slot: 1 },
  { id: 'work', name: '작업', slot: 2 },
  { id: 'diet', name: '식단', slot: 3 },
  { id: 'growth', name: '자기계발', slot: 4 },
  { id: 'meet', name: '약속', slot: 5 },
];
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8];
const validHex = v => /^#[0-9a-f]{6}$/i.test(v || '');
const withColor = c => ({ ...c, color: validHex(c.custom) ? c.custom : `var(--cat-${c.slot || 8})` });
// 카테고리 목록은 설정(계정)에 저장 — 없으면 기본값
function getCats() {
  const list = S.settings?.categories;
  return (Array.isArray(list) && list.length ? list : DEFAULT_CATS).map(withColor);
}
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmtNum = v => String(Math.round(v * 100) / 100);
// 기록(몸무게 등) 항목 — 설정(계정)에 저장
const getMetrics = () => (Array.isArray(S.settings?.metrics) ? S.settings.metrics : []).map(withColor);
const METRIC_PRESETS = [['몸무게', 'kg'], ['체지방', '%'], ['수면', '시간'], ['걸음 수', '보'], ['물', '잔']];
const OTHER_CAT = { id: '__other', name: '기타', color: 'var(--sub)' };
const prefCat = pref => { const cs = getCats(); return (cs.find(c => c.id === pref) || cs[0]).id; };

// ===== 테마 =====
const THEMES = [
  { id: 'default', name: '기본', desc: '깔끔한 화이트/블랙 · 아이폰 다크 모드 따라감', fonts: '' },
  { id: 'retro', name: '레트로', desc: '70년대 인쇄물 · 크림 종이와 선셋 스트라이프',
    fonts: 'family=Fraunces:opsz,wght@9..144,600;9..144,800&family=Hahmlet:wght@600;700&family=IBM+Plex+Sans+KR:wght@400;600' },
  { id: 'space', name: '우주', desc: '딥 스페이스 · 성운, 별빛, 네온 글로우',
    fonts: 'family=Orbitron:wght@600;800&family=Orbit' },
  { id: 'aero', name: '프루티거 에어로', desc: '2000년대 유광 · 하늘, 물방울, 아쿠아',
    fonts: 'family=Nunito:wght@600;800;900&family=Gothic+A1:wght@400;600;800' },
  { id: 'pop', name: '팝아트 만화', desc: '하프톤 도트 · 굵은 먹선과 코믹 타이포',
    fonts: 'family=Bangers&family=Bagel+Fat+One&family=Do+Hyeon' },
  { id: 'pastel', name: '파스텔', desc: '몽글한 그라데이션 · 둥근 카드와 소프트 톤',
    fonts: 'family=Quicksand:wght@600;700&family=Gowun+Dodum&family=Jua' },
];
function applyTheme(id) {
  const t = THEMES.find(x => x.id === id) || THEMES[0];
  document.documentElement.dataset.theme = t.id;
  try { localStorage.setItem('planner-theme', t.id); } catch { }
  const link = document.getElementById('theme-font');
  const href = t.fonts ? `https://fonts.googleapis.com/css2?${t.fonts}&display=swap` : 'data:text/css,';
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
  requestAnimationFrame(() => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const tc = document.getElementById('tc'); if (tc && bg) tc.setAttribute('content', bg);
  });
}
function loadAllThemeFonts() {
  if (document.getElementById('all-theme-fonts')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.id = 'all-theme-fonts';
  l.href = `https://fonts.googleapis.com/css2?${THEMES.filter(t => t.fonts).map(t => t.fonts).join('&')}&display=swap`;
  document.head.appendChild(l);
}
try { applyTheme(localStorage.getItem('planner-theme') || 'default'); } catch { applyTheme('default'); }
// 글씨 크기 (기기별 — 폰과 PC를 따로 맞출 수 있게)
const ZOOMS = [[0.88, '작게'], [1, '보통'], [1.12, '크게'], [1.25, '더 크게'], [1.4, '아주 크게']];
const getZoom = () => { try { return parseFloat(localStorage.getItem('planner-zoom')) || 1; } catch { return 1; } };
function applyZoom(z) {
  document.documentElement.style.zoom = z === 1 ? '' : String(z);
  try { localStorage.setItem('planner-zoom', String(z)); } catch { }
}
const zoomSeg = () => `<div class="seg" id="zoomSeg">${ZOOMS.map(([z, n]) => `<button class="${Math.abs(getZoom() - z) < 0.001 ? 'on' : ''}" data-a="setZoom" data-z="${z}">${n}</button>`).join('')}</div>`;
const catOf = id => getCats().find(c => c.id === id) || OTHER_CAT;
// 카테고리 순서대로 묶고, 삭제된 카테고리 항목은 '기타'로
function groupByCat(items, getCat) {
  const cats = getCats(), ids = new Set(cats.map(c => c.id));
  const groups = cats.map(c => ({ c, items: items.filter(x => getCat(x) === c.id) }));
  groups.push({ c: OTHER_CAT, items: items.filter(x => !ids.has(getCat(x))) });
  return groups.filter(g => g.items.length);
}
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const DEL = Symbol('delete');

// ===== 날짜 =====
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const todayStr = () => ymd(new Date());
const ymOf = s => s.slice(0, 7);
const ddOf = s => s.slice(8, 10);
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const daysInMonth = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const fmtMD = s => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
const fmtFull = s => `${fmtMD(s)} (${WD[parse(s).getDay()]})`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const $ = sel => document.querySelector(sel);
function normLink(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}
const linkBtn = url => url ? `<a class="linkout" href="${esc(url)}" target="_blank" rel="noopener" aria-label="바로가기 열기">${I.ext}</a>` : '';

// ===== 아이콘 =====
const I = {
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grip: '<svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  sortI: '<svg viewBox="0 0 24 24"><path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  xmark: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  tToday: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9l1.5 1.5L12 8M8 15l1.5 1.5L12 14M14.5 9.5H17M14.5 15.5H17"/></svg>',
  tCal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  tRoutine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a8 8 0 0 1 14-4.5L20 8M20 4v4h-4M20 13a8 8 0 0 1-14 4.5L4 16M4 20v-4h4"/></svg>',
  tStats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 20V12M12 20V5M19 20v-9"/></svg>',
};

// ===== 상태 =====
const S = {
  screen: 'loading', // loading | login | app
  mode: 'local',     // local | cloud
  tab: 'today',
  date: todayStr(),
  lastToday: todayStr(),
  calYm: ymOf(todayStr()),
  statsMode: 'week',
  statsRef: todayStr(),
  routines: {},
  months: {},
  settings: {},
  watching: new Set(),
  ready: false,
  user: null,
  authErr: '',
};
let backend = null;
let F = null; // 현재 열린 시트의 대상

function ensureMonth(ym) {
  if (S.watching.has(ym) || !backend) return;
  S.watching.add(ym);
  backend.watchMonth(ym, data => { S.months[ym] = data || {}; scheduleRender(); });
}
function month(ym) { ensureMonth(ym); return S.months[ym] || {}; }
function dayData(date) { return month(ymOf(date)).days?.[ddOf(date)] || {}; }
function recValue(date, id) { const v = dayData(date).rec?.[id]; return typeof v === 'number' ? v : null; }
function recSeries(id, from, to) {
  const out = [];
  for (const [ym, m] of Object.entries(S.months)) for (const [dd, day] of Object.entries(m.days || {})) {
    const v = day?.rec?.[id], date = `${ym}-${dd}`;
    if (typeof v === 'number' && (!from || date >= from) && (!to || date <= to)) out.push([date, v]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}
function prevValue(id, date) {
  ensureMonth(addMonths(ymOf(date), -1));
  const s = recSeries(id, null, addDays(date, -1));
  return s.length ? s[s.length - 1] : null;
}

// ===== 저장소: 로컬(설정 전 미리보기용) =====
function setPath(root, path, value) {
  let o = root;
  for (let i = 0; i < path.length - 1; i++) {
    if (typeof o[path[i]] !== 'object' || o[path[i]] === null) o[path[i]] = {};
    o = o[path[i]];
  }
  const k = path[path.length - 1];
  if (value === DEL) delete o[k]; else o[k] = value;
}

function localBackend() {
  const KEY = 'planner-data-v1';
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { data = {}; }
  data.routines ||= {}; data.months ||= {}; data.settings ||= {};
  const subs = { routines: [], months: {}, settings: [] };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { } };
  const clone = o => JSON.parse(JSON.stringify(o || {}));
  return {
    watchRoutines(cb) { subs.routines.push(cb); queueMicrotask(() => cb(clone(data.routines))); },
    watchMonth(ym, cb) { (subs.months[ym] ||= []).push(cb); queueMicrotask(() => cb(clone(data.months[ym]))); },
    watchSettings(cb) { subs.settings.push(cb); queueMicrotask(() => cb(clone(data.settings))); },
    set(kind, ym, path, value) {
      const root = kind === 'routines' ? data.routines : kind === 'settings' ? data.settings : (data.months[ym] ||= {});
      setPath(root, path, value);
      save();
      if (kind === 'routines') subs.routines.forEach(cb => cb(clone(data.routines)));
      else if (kind === 'settings') subs.settings.forEach(cb => cb(clone(data.settings)));
      else (subs.months[ym] || []).forEach(cb => cb(clone(data.months[ym])));
    },
  };
}

// ===== 저장소: Firebase (동기화) =====
async function cloudBackend(cfg) {
  const V = '11.0.2';
  const base = `https://www.gstatic.com/firebasejs/${V}`;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  const app = appMod.initializeApp(cfg);
  const auth = authMod.getAuth(app);
  let db;
  try {
    db = fsMod.initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() }),
    });
  } catch {
    db = fsMod.initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  const { doc, onSnapshot, setDoc, deleteField } = fsMod;
  let uid = null;
  const onErr = e => toast('동기화 오류: ' + (e.code || e.message));

  const be = {
    auth, authMod,
    setUser(u) { uid = u; },
    watchRoutines(cb) {
      onSnapshot(doc(db, 'users', uid, 'data', 'routines'), s => cb((s.data() || {}).items || {}), onErr);
    },
    watchMonth(ym, cb) {
      onSnapshot(doc(db, 'users', uid, 'months', ym), s => cb(s.data() || {}), onErr);
    },
    watchSettings(cb) {
      onSnapshot(doc(db, 'users', uid, 'data', 'settings'), s => cb(s.data() || {}), onErr);
    },
    set(kind, ym, path, value) {
      const ref = kind === 'routines' ? doc(db, 'users', uid, 'data', 'routines')
        : kind === 'settings' ? doc(db, 'users', uid, 'data', 'settings')
        : doc(db, 'users', uid, 'months', ym);
      const full = kind === 'routines' ? ['items', ...path] : path;
      const obj = {};
      let o = obj;
      full.forEach((k, i) => {
        if (i === full.length - 1) o[k] = value === DEL ? deleteField() : value;
        else o = o[k] = {};
      });
      setDoc(ref, obj, { merge: true }).catch(onErr);
    },
  };
  return be;
}

// ===== 데이터 조작 =====
const M = {
  setDay(date, path, value) { backend.set('month', ymOf(date), ['days', ddOf(date), ...path], value); },
  toggleRoutine(date, rid) {
    const cur = dayData(date).checks?.[rid];
    M.setDay(date, ['checks', rid], cur ? DEL : true);
  },
  put(coll, obj) { backend.set('month', ymOf(obj.date), [coll, obj.id], obj); },
  remove(coll, obj) { backend.set('month', ymOf(obj.date), [coll, obj.id], DEL); },
  patch(coll, obj, field, value) { backend.set('month', ymOf(obj.date), [coll, obj.id, field], value); },
  saveRoutine(r) { backend.set('routines', null, [r.id], r); },
  deleteRoutine(id) { backend.set('routines', null, [id], DEL); },
};

// ===== 루틴 계산 =====
function occurs(r, date) {
  if (!r || date < r.from) return false;
  if (r.until && date > r.until) return false;
  const d = parse(date);
  switch (r.type) {
    case 'daily': return true;
    case 'weekly': return (r.days || []).includes(d.getDay());
    case 'interval': return diffDays(r.anchor || r.from, date) % Math.max(1, r.every || 1) === 0;
    case 'monthly': return (r.monthDays || []).includes(d.getDate());
  }
  return false;
}
function schedText(r) {
  switch (r.type) {
    case 'daily': return '매일';
    case 'weekly': {
      const ds = [...(r.days || [])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      const key = ds.join(',');
      if (ds.length === 7) return '매일';
      if (key === '1,2,3,4,5') return '평일';
      if (key === '6,0') return '주말';
      return ds.map(x => WD[x]).join('·');
    }
    case 'interval': return r.every === 2 ? '격일' : `${r.every}일마다`;
    case 'monthly': return `매월 ${[...(r.monthDays || [])].sort((a, b) => a - b).join(', ')}일`;
  }
  return '';
}
const catIndex = id => { const i = getCats().findIndex(c => c.id === id); return i < 0 ? 99 : i; };
const hasSuccessor = id => Object.values(S.routines).some(x => x.prev === id);

// 이 날만 따로 정한 시간이 있으면 그걸, 없으면 루틴 기본 시간 ('' = 이 날은 시간 없음)
function routineTime(r, day) { const v = day?.times?.[r.id]; return typeof v === 'string' ? v : (r.time || ''); }
function dayItems(date) {
  const m = month(ymOf(date));
  const day = m.days?.[ddOf(date)] || {};
  const occ = Object.values(S.routines).filter(r => occurs(r, date));
  const routines = occ.filter(r => !day.skip?.[r.id]).map(r => ({
    kind: 'routine', id: r.id, title: r.title, cat: r.cat, done: !!day.checks?.[r.id], failed: !day.checks?.[r.id] && !!day.fails?.[r.id],
    memo: day.memos?.[r.id] || '', sort: r.order || 0, link: r.link || '', time: routineTime(r, day),
  }));
  const skipped = occ.filter(r => day.skip?.[r.id]);
  const todos = Object.values(m.todos || {}).filter(t => t.date === date).map(t => ({
    kind: 'todo', id: t.id, title: t.title, cat: t.cat, done: !!t.done, failed: !t.done && !!t.failed, memo: t.memo || '', sort: typeof t.order === 'number' ? t.order : 1e13 + (t.created || 0), link: t.link || '', time: t.time || '',
  }));
  const events = Object.values(m.events || {}).filter(e => e.date === date)
    .sort((a, b) => (a.start || '').localeCompare(b.start || '') || (a.created || 0) - (b.created || 0));
  const tasks = [...routines, ...todos].sort((a, b) => catIndex(a.cat) - catIndex(b.cat) || a.sort - b.sort);
  const done = tasks.filter(x => x.done).length;
  return { tasks, events, skipped, done, total: tasks.length, pct: tasks.length ? Math.round(done * 100 / tasks.length) : null };
}

// ===== 렌더링 =====
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  Promise.resolve().then(() => { renderQueued = false; render(); });
}

function render() {
  const root = $('#root');
  if (S.screen === 'loading') { root.innerHTML = '<div class="empty" style="margin-top:30vh">불러오는 중…</div>'; return; }
  if (S.screen === 'login') { root.innerHTML = viewLogin(); return; }
  if (S.screen === 'error') { root.innerHTML = `<div class="empty" style="margin-top:30vh">${esc(S.authErr)}</div>`; return; }
  let body = '';
  if (!S.ready) body = '<div class="empty" style="margin-top:20vh">불러오는 중…</div>';
  else if (S.tab === 'today') body = viewToday();
  else if (S.tab === 'calendar') { S.tab = 'stats'; body = viewStats(); }
  else if (S.tab === 'routines') body = viewRoutines();
  else body = viewStats();
  const prevPos = {};
  root.querySelectorAll('[data-key]').forEach(el => { prevPos[el.dataset.key] = el.getBoundingClientRect().top; });
  const tab = (id, label, icon) => `<button class="${S.tab === id ? 'on' : ''}" data-a="tab" data-tab="${id}">${icon}<span>${label}</span></button>`;
  root.innerHTML = `
    <div class="app">${body}</div>
    ${S.tab === 'today' && S.ready && !S.reorder ? `<button class="fab" data-a="addItem" aria-label="추가">${I.plus}</button>` : ''}
    <nav class="tabs"><div class="inner">
      ${tab('today', '하루', I.tToday)}${tab('routines', '루틴', I.tRoutine)}${tab('stats', '통계', I.tStats)}
    </div></nav>`;
  // 체크로 순서가 바뀐 항목이 스르륵 이동하도록
  if (Object.keys(prevPos).length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.querySelectorAll('[data-key]').forEach(el => {
      const p = prevPos[el.dataset.key]; if (p == null) return;
      const d = p - el.getBoundingClientRect().top;
      if (Math.abs(d) > 2) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
}

function viewLogin() {
  return `<div class="login">
    <h1>일정</h1>
    <p>로그인하면 아이폰과 PC에서 같은 기록을 볼 수 있어요.</p>
    <form id="loginForm" onsubmit="return false">
      <input class="inp" type="email" name="email" placeholder="이메일" autocomplete="username" autocapitalize="off">
      <input class="inp" type="password" name="password" placeholder="비밀번호 (6자 이상)" autocomplete="current-password">
      <div class="err">${esc(S.authErr)}</div>
      <button class="btn primary" data-a="login">로그인</button>
      <button class="btn" data-a="signup">처음이면: 계정 만들기</button>
    </form>
  </div>`;
}

function taskRow(x, mode) {
  const c = catOf(x.cat);
  const key = `${S.date}:${x.kind}:${x.id}`;
  const lead = mode === 'time' ? `<span class="time tl ${x.time && !x.done && S.date === todayStr() && x.time < nowHM() ? 'late' : ''}">${x.time ? esc(x.time) : '—'}</span>` : '';
  const late = x.time && !x.done && S.date === todayStr() && x.time < nowHM();
  const tm = mode !== 'time' && x.time ? `<span class="tm ${late ? 'late' : ''}">${esc(x.time)}</span>` : '';
  const catTag = mode === 'time' ? `<span class="ctag"><i class="dot"></i>${esc(c.name)}</span>` : '';
  const grip = S.reorder ? `<span class="grip" data-drag="row" aria-label="끌어서 순서 바꾸기">${I.grip}</span>` : '';
  return `<div class="row drow ${x.done ? 'done' : ''} ${x.failed ? 'failed' : ''}" data-key="${key}" data-kind="${x.kind}" data-id="${x.id}" style="--c:${c.color}">
    <button class="check" data-a="toggle" data-kind="${x.kind}" data-id="${x.id}" aria-label="${x.failed ? '못 함 (누르면 해제)' : '완료 표시 (꾹 누르면 못 함)'}">${x.failed ? I.xmark : I.check}</button>
    ${lead}
    <button class="body" data-a="openItem" data-kind="${x.kind}" data-id="${x.id}">
      <span class="title">${tm}${esc(x.title)}</span>${x.memo ? `<span class="memo">${esc(x.memo)}</span>` : ''}${catTag}
    </button>
    ${linkBtn(x.link)}
    ${x.kind === 'routine' ? '<span class="tag">루틴</span>' : ''}
    ${grip}
  </div>`;
}

// 접기/펼치기 상태 (계정에 저장 → 폰·PC 같이)
const isFolded = id => !!S.settings.folded?.[id];
const foldBtn = (id, label) => `<span class="fold" aria-hidden="true">${I.chev}</span>`;
function catGroup(c, count, listHtml) {
  const canDrag = S.reorder && c.id !== OTHER_CAT.id;
  const f = isFolded(c.id);
  return `<div class="grp ${f ? 'folded' : ''}" data-cat="${esc(c.id)}"><div class="sec foldable" style="--c:${c.color}" data-a="toggleFold" data-id="${esc(c.id)}" role="button" aria-expanded="${!f}"><span class="dot"></span>${esc(c.name)}${foldBtn()}<span class="count">${count}</span>${canDrag ? `<span class="grip" data-drag="grp" data-a="noop" aria-label="카테고리 순서 바꾸기">${I.grip}</span>` : ''}</div>${listHtml}</div>`;
}

function viewToday() {
  const d = S.date, t = todayStr();
  const info = dayItems(d);
  const rel = d === t ? `오늘 · <span class="nowclock">${nowHM()}</span>` : d === addDays(t, -1) ? '어제' : d === addDays(t, 1) ? '내일' : `${parse(d).getFullYear()}년`;
  const isToday = d === t;
  const nowLine = () => `<div class="nowline"><span>지금 ${nowHM()}</span></div>`;
  const pct = info.pct ?? 0;
  let html = `
    <div class="top">
      <div class="daynav">
        <button class="iconbtn" data-a="prevDay" aria-label="이전 날">${I.left}</button>
        <label class="datebtn"><small>${rel}</small><h1>${fmtFull(d)}</h1>
          <input type="date" value="${d}" data-change="pickDate" aria-label="날짜 선택"></label>
        <button class="iconbtn" data-a="nextDay" aria-label="다음 날">${I.right}</button>
      </div>
      <div class="right">
        ${d !== t ? '<button class="pill" data-a="goToday">오늘</button>' : ''}
        <button class="iconbtn" data-a="settings" aria-label="설정">${I.gear}</button>
      </div>
    </div>
    <div class="prog ${info.total && pct === 100 ? 'full' : ''}">
      <div class="row1"><span class="pct">${info.total ? pct + '%' : '–'}</span><span class="cnt">${info.done} / ${info.total} 완료</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>`;

  if (info.events.length) {
    const evRows = info.events.map(e => `
      <button class="row ${isToday && (e.end || e.start) && (e.end || e.start) < nowHM() ? 'muted' : ''}" data-a="openEvent" data-id="${e.id}" style="--c:${catOf(e.cat).color}">
        <span class="time">${e.start ? esc(e.start) + (e.end ? '–' + esc(e.end) : '') : '종일'}</span>
        <span class="body"><span class="title">${esc(e.title)}</span>${e.memo ? `<span class="memo">${esc(e.memo)}</span>` : ''}</span>
        <span class="dot"></span>
      </button>`);
    if (isToday && info.events.some(e => e.start)) {
      let i = info.events.findIndex(e => e.start && e.start >= nowHM()); if (i < 0) i = evRows.length;
      evRows.splice(i, 0, nowLine());
    }
    html += `<div class="sec">일정</div><div class="list">${evRows.join('')}</div>`;
  }

  if (!info.tasks.length && !info.events.length && !info.skipped.length) {
    html += `<div class="empty">이 날은 할 일이 없어요.<br>+ 버튼으로 추가하거나 루틴 탭에서 루틴을 만들어 보세요.</div>`;
  }

  if (info.tasks.length) {
    const ro = !!S.reorder;
    const mode = ro || S.settings.sortMode !== 'time' ? 'cat' : 'time';
    const doneLast = !ro && S.settings.doneLast !== false;
    const dd = dayData(d), scope = S.settings.orderScope === 'day' ? 'day' : 'all';
    const hasDayOrder = !!(dd.catOrder || (dd.itemOrder && Object.keys(dd.itemOrder).length));
    if (ro) html += `<div class="robar">
      <div class="robar-top"><span>≡ 를 끌어서 순서를 바꿔요. 다른 카테고리로 옮기면 카테고리도 바뀌어요</span><button class="pill toggle on" data-a="toggleReorder">완료</button></div>
      <div class="robar-row"><span>바꾼 순서 적용</span>
        <div class="seg mini"><button class="${scope === 'all' ? 'on' : ''}" data-a="orderScope" data-scope="all">모든 날</button><button class="${scope === 'day' ? 'on' : ''}" data-a="orderScope" data-scope="day">이 날만</button></div></div>
      ${hasDayOrder ? '<button class="robar-reset" data-a="resetDayOrder">이 날만 따로 정한 순서 지우기</button>' : ''}
    </div>`;
    else html += `<div class="viewbar">
      <div class="seg mini">
        <button class="${mode === 'cat' ? 'on' : ''}" data-a="sortMode" data-mode="cat">카테고리별</button>
        <button class="${mode === 'time' ? 'on' : ''}" data-a="sortMode" data-mode="time">시간순</button>
      </div>
      <div class="vb-r"><button class="pill toggle ${doneLast ? 'on' : ''}" data-a="toggleDoneLast" aria-pressed="${doneLast}">${doneLast ? I.check : ''}완료 아래로</button>
      <button class="pill icon" data-a="toggleReorder" aria-label="순서 편집" title="순서 편집">${I.sortI}</button></div>
    </div>`;
    const byTime = (a, b) => (a.time ? 0 : 1) - (b.time ? 0 : 1) || (a.time || '').localeCompare(b.time || '');
    const pend = doneLast ? info.tasks.filter(x => !x.done && !x.failed) : info.tasks;
    const fin = doneLast ? info.tasks.filter(x => x.done || x.failed) : [];
    const nFail = fin.filter(x => x.failed).length;
    if (mode === 'cat') {
      html += `<div class="grps" data-box="cats">`;
      // 이 날만 따로 정한 순서가 있으면 그걸 먼저 따름
      const co = Array.isArray(dd.catOrder) ? dd.catOrder : null, io = dd.itemOrder || {};
      const groups = groupByCat(pend, x => x.cat).map((g, i) => ({ ...g, i }));
      if (co) groups.sort((a, b) => ((co.indexOf(a.c.id) + 1) || 1e3 + a.i) - ((co.indexOf(b.c.id) + 1) || 1e3 + b.i));
      const rk = x => io[`${x.kind}_${x.id}`];
      for (const { c, items } of groups) {
        const all = info.tasks.filter(x => (catOf(x.cat).id === c.id));
        const dn = all.filter(x => x.done).length;
        items.sort((a, b) => {
          const ra = rk(a), rb = rk(b);
          if (ra != null && rb != null) return ra - rb;
          if (ra != null || rb != null) return ra != null ? -1 : 1;
          return a.sort - b.sort;
        });
        html += catGroup(c, `${dn}/${all.length}`, `<div class="list" data-box="items">${items.map(x => taskRow(x, 'cat')).join('')}</div>`);
      }
      html += `</div>`;
    } else if (pend.length) {
      const items = [...pend].sort((a, b) => byTime(a, b) || catIndex(a.cat) - catIndex(b.cat) || a.sort - b.sort);
      const rows = items.map(x => taskRow(x, 'time'));
      if (isToday && items.some(x => x.time)) {
        let i = items.findIndex(x => !x.time || x.time >= nowHM()); if (i < 0) i = rows.length;
        rows.splice(i, 0, nowLine());
      }
      html += `<div class="sec">시간순</div><div class="list">${rows.join('')}</div>`;
    }
    if (doneLast && !pend.length) html += `<div class="empty" style="padding:22px 12px">${nFail ? `남은 할 일이 없어요. (못 한 것 ${nFail}개)` : '오늘 할 일을 모두 끝냈어요.'}</div>`;
    if (fin.length) {
      const f = isFolded('__done');
      html += `<div class="grp ${f ? 'folded' : ''}"><div class="sec foldable" data-a="toggleFold" data-id="__done" role="button" aria-expanded="${!f}">${nFail ? '완료 · 못 함' : '완료'}${foldBtn()}<span class="count">${nFail ? `${fin.length - nFail} · ${nFail}` : fin.length}</span></div>
        <div class="list">${fin.map(x => taskRow(x, mode)).join('')}</div></div>`;
    }
  }

  const metrics = getMetrics();
  html += `<div class="sec">기록<button class="sec-btn" data-a="manageMetrics">${metrics.length ? '편집' : '+ 기록 항목 만들기'}</button></div>`;
  if (metrics.length) {
    html += `<div class="list">` + metrics.map(m => {
      const v = recValue(d, m.id), p = prevValue(m.id, d);
      const diff = v != null && p ? v - p[1] : null;
      return `<button class="row" data-a="openRec" data-id="${esc(m.id)}" style="--c:${m.color}">
        <span class="dot"></span>
        <span class="body"><span class="title">${esc(m.name)}</span>${p ? `<span class="memo">지난 기록 ${fmtNum(p[1])}${esc(m.unit)} · ${fmtMD(p[0])}</span>` : ''}</span>
        ${diff ? `<span class="diff ${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'}${fmtNum(Math.abs(diff))}</span>` : ''}
        <span class="recv ${v == null ? 'empty' : ''}">${v == null ? '입력' : `${fmtNum(v)}<small>${esc(m.unit)}</small>`}</span>
      </button>`;
    }).join('') + `</div>`;
  } else {
    html += `<p class="hint">몸무게, 수면 시간처럼 매일 바뀌는 숫자를 기록하면 통계에서 그래프로 볼 수 있어요.</p>`;
  }

  if (d < t) {
    const undone = Object.values(month(ymOf(d)).todos || {}).filter(x => x.date === d && !x.done).length;
    if (undone) html += `<button class="btn" style="margin-top:20px" data-a="moveUndone">못 한 할 일 ${undone}개 → 오늘로 옮기기</button>`;
  }

  if (info.skipped.length) {
    html += `<div class="sec">이 날 제외한 루틴</div><div class="list">` + info.skipped.map(r => `
      <button class="row muted" data-a="openItem" data-kind="routine" data-id="${r.id}" style="--c:${catOf(r.cat).color}">
        <span class="dot"></span><span class="body"><span class="title">${esc(r.title)}</span></span></button>`).join('') + `</div>`;
  }

  const day = dayData(d);
  if (d <= t && (Object.keys(day.checks || {}).length || Object.keys(day.memos || {}).length || Object.keys(day.skip || {}).length)) {
    html += `<button class="linkbtn" data-a="clearDay">이 날 루틴 체크·메모 기록 지우기</button>`;
  }
  return html;
}

function monthEventList(ym) {
  const evs = Object.values(month(ym).events || {}).filter(e => ymOf(e.date) === ym)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''));
  if (!evs.length) return '';
  return `<div class="sec">이번 달 일정<span class="count">${evs.length}개</span></div><div class="list">` + evs.map(e => `
      <button class="row" data-a="openEvent" data-id="${e.id}" data-date="${e.date}" style="--c:${catOf(e.cat).color}">
        <span class="time">${parse(e.date).getDate()}일 (${WD[parse(e.date).getDay()]})${e.start ? ' ' + esc(e.start) : ''}</span>
        <span class="body"><span class="title">${esc(e.title)}</span></span><span class="dot"></span></button>`).join('') + `</div>`;
}

// 한 달 달력 칸 (달력 탭과 통계 월간에서 같이 씀)
function calGrid(ym) {
  const t = todayStr();
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const n = daysInMonth(ym);
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<div class="cell blank"></div>';
  for (let day = 1; day <= n; day++) {
    const date = `${ym}-${pad(day)}`;
    const info = dayItems(date);
    let style = '', cls = '', p = '';
    if (date <= t && info.total) {
      if (info.pct === 100) cls = 'full';
      else style = `--a:${(0.07 + 0.43 * info.pct / 100).toFixed(2)}`;
      p = info.pct + '%';
    }
    if (date === t) cls += ' today';
    if (parse(date).getDay() === 0) cls += ' sun';
    cells += `<button class="cell ${cls}" style="${style}" data-a="openDate" data-date="${date}">
      <span class="n">${day}</span><span class="p">${p}</span>${info.events.length ? '<span class="ev"></span>' : ''}</button>`;
  }
  return `<div class="wk">${WD.map(w => `<div>${w}</div>`).join('')}</div>
    <div class="cal">${cells}</div>
    <div class="legend">0% <i style="--a:.07"></i><i style="--a:.28"></i><i style="--a:.5"></i><i class="f"></i> 100%</div>`;
}

function viewCalendar() {
  const ym = S.calYm, t = todayStr();
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const n = daysInMonth(ym);
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<div class="cell blank"></div>';
  let sumDone = 0, sumTotal = 0, perfect = 0;
  const monthEvents = [];
  for (let day = 1; day <= n; day++) {
    const date = `${ym}-${pad(day)}`;
    const info = dayItems(date);
    info.events.forEach(e => monthEvents.push(e));
    const past = date <= t;
    let style = '', cls = '', p = '';
    if (past && info.total) {
      sumDone += info.done; sumTotal += info.total;
      if (info.pct === 100) { cls = 'full'; perfect++; }
      else style = `--a:${(0.07 + 0.43 * info.pct / 100).toFixed(2)}`;
      p = info.pct + '%';
    }
    if (date === t) cls += ' today';
    if (parse(date).getDay() === 0) cls += ' sun';
    cells += `<button class="cell ${cls}" style="${style}" data-a="openDate" data-date="${date}">
      <span class="n">${day}</span><span class="p">${p}</span>${info.events.length ? '<span class="ev"></span>' : ''}</button>`;
  }
  const rate = sumTotal ? Math.round(sumDone * 100 / sumTotal) : null;
  monthEvents.sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''));
  let html = `
    <div class="top">
      <h1>${y}년 ${m}월</h1>
      <div class="right">
        ${ym !== ymOf(t) ? '<button class="pill" data-a="calToday">이번 달</button>' : ''}
        <button class="iconbtn" data-a="calPrev" aria-label="이전 달">${I.left}</button>
        <button class="iconbtn" data-a="calNext" aria-label="다음 달">${I.right}</button>
      </div>
    </div>
    <div class="wk">${WD.map(w => `<div>${w}</div>`).join('')}</div>
    <div class="cal">${cells}</div>
    <div class="legend">0% <i style="--a:.07"></i><i style="--a:.28"></i><i style="--a:.5"></i><i class="f"></i> 100%</div>
    <div class="tiles" style="margin-top:16px">
      <div class="tile"><div class="v">${rate ?? '–'}${rate != null ? '%' : ''}</div><div class="k">이번 달 달성률</div></div>
      <div class="tile"><div class="v">${perfect}일</div><div class="k">100% 달성</div></div>
      <div class="tile"><div class="v">${monthEvents.length}개</div><div class="k">일정</div></div>
    </div>`;
  if (monthEvents.length) {
    html += `<div class="sec">이번 달 일정</div><div class="list">` + monthEvents.map(e => `
      <button class="row" data-a="openEvent" data-id="${e.id}" data-date="${e.date}" style="--c:${catOf(e.cat).color}">
        <span class="time">${parse(e.date).getDate()}일 (${WD[parse(e.date).getDay()]})${e.start ? ' ' + esc(e.start) : ''}</span>
        <span class="body"><span class="title">${esc(e.title)}</span></span><span class="dot"></span></button>`).join('') + `</div>`;
  }
  return html;
}

function viewRoutines() {
  const t = todayStr();
  const all = Object.values(S.routines).filter(r => !hasSuccessor(r.id));
  const active = all.filter(r => !r.until || r.until >= t);
  const ended = all.filter(r => r.until && r.until < t);
  const inner = r => `<span class="body"><span class="title">${esc(r.title)}</span>
      <span class="memo">${schedText(r)}${r.time ? ` · ${esc(r.time)}` : ''}${r.from > t ? ` · ${fmtMD(r.from)}부터` : ''}${r.until ? ` · ${fmtMD(r.until)}까지` : ''}</span></span>`;
  const row = r => `<button class="row ${r.until && r.until < t ? 'muted' : ''}" data-a="editRoutine" data-id="${r.id}">${inner(r)}</button>`;
  const drow = r => `<div class="row drow" data-key="r:${r.id}" data-kind="routine" data-id="${r.id}">${inner(r)}<span class="grip" data-drag="row" aria-label="끌어서 순서 바꾸기">${I.grip}</span></div>`;
  let html = `<div class="top"><h1>루틴</h1><div class="right">${S.reorder ? '<button class="pill toggle on" data-a="toggleReorder">완료</button>' : `<button class="pill icon" data-a="toggleReorder" aria-label="순서 편집" title="순서 편집">${I.sortI}</button><button class="pill" data-a="manageCats">카테고리 편집</button><button class="textbtn" data-a="addRoutine">+ 추가</button>`}</div></div>`;
  if (S.reorder) html += `<p class="hint" style="margin-top:6px">≡ 를 끌어서 루틴·카테고리 순서를 바꿔요. 다른 카테고리로 옮기면 카테고리도 바뀌어요. 하루 탭 순서에도 똑같이 적용돼요.</p>`;
  if (!active.length) html += `<div class="empty">아직 루틴이 없어요.<br>매일 반복할 일을 루틴으로 만들면 날마다 체크리스트에 자동으로 떠요.</div>`;
  html += `<div class="grps" data-box="cats">`;
  for (const { c, items } of groupByCat(active, r => r.cat)) {
    const list = items.sort((a, b) => (a.order || 0) - (b.order || 0));
    html += catGroup(c, `${list.length}개`, `<div class="list" data-box="items">${list.map(S.reorder ? drow : row).join('')}</div>`);
  }
  html += `</div>`;
  if (ended.length) {
    html += `<div class="sec">종료된 루틴</div><div class="list">${ended.map(row).join('')}</div>
      <p class="hint">종료된 루틴의 지난 체크 기록은 그대로 남아 있어요.</p>`;
  }
  return html;
}

function statsRange() {
  if (S.statsMode === 'week') {
    const dow = (parse(S.statsRef).getDay() + 6) % 7;
    const start = addDays(S.statsRef, -dow), end = addDays(start, 6);
    return { start, end, label: `${fmtMD(start)} – ${fmtMD(end)}` };
  }
  const ym = ymOf(S.statsRef);
  const [y, m] = ym.split('-').map(Number);
  return { start: `${ym}-01`, end: `${ym}-${pad(daysInMonth(ym))}`, label: `${y}년 ${m}월` };
}

function streak() {
  const t = todayStr();
  const froms = Object.values(S.routines).map(r => r.from).sort();
  const earliest = froms[0] || t;
  let d = t, n = 0;
  if (dayItems(t).pct !== 100) d = addDays(t, -1);
  for (let i = 0; i < 400 && d >= addDays(earliest, -31); i++) {
    const ym = ymOf(d);
    if (!S.months[ym]) { ensureMonth(ym); break; }
    const x = dayItems(d);
    if (x.total === 0) { d = addDays(d, -1); continue; }
    if (x.pct === 100) { n++; d = addDays(d, -1); } else break;
  }
  return n;
}

function viewStats() {
  const t = todayStr();
  const { start, end, label } = statsRange();
  let d = start, cols = '', labels = '', done = 0, total = 0, perfect = 0, recDays = 0;
  const cat = {}, rt = {}, wd = {};
  let idx = 0, run = 0, bestRun = 0;
  while (d <= end) {
    const info = dayItems(d);
    const counted = d <= t && info.total > 0;
    if (counted) {
      done += info.done; total += info.total; recDays++;
      if (info.pct === 100) { perfect++; run++; bestRun = Math.max(bestRun, run); } else run = 0;
      const w = parse(d).getDay(); (wd[w] ||= []).push(info.pct);
      for (const x of info.tasks) if (x.kind === 'routine') { const o = (rt[x.title] ||= { d: 0, t: 0, cat: x.cat }); o.t++; if (x.done) o.d++; }
      for (const x of info.tasks) { (cat[x.cat] ||= { d: 0, t: 0 }); cat[x.cat].t++; if (x.done) cat[x.cat].d++; }
    }
    const h = counted ? Math.max(info.pct, 2) : 0;
    cols += `<button data-a="openDate" data-date="${d}" aria-label="${fmtMD(d)} ${counted ? info.pct + '%' : ''}"><i class="${counted && info.pct === 100 ? 'full' : ''}" style="height:${h}%"></i></button>`;
    const dd = parse(d).getDate();
    const lab = S.statsMode === 'week' ? WD[parse(d).getDay()] : (dd === 1 || dd % 5 === 0 ? dd : '');
    labels += `<span>${lab}</span>`;
    d = addDays(d, 1); idx++;
  }
  const rate = total ? Math.round(done * 100 / total) : null;
  let catHtml = '';
  const known = new Set(getCats().map(c => c.id));
  for (const k of Object.keys(cat)) if (!known.has(k)) { const o = (cat.__other ||= { d: 0, t: 0 }); o.d += cat[k].d; o.t += cat[k].t; }
  for (const c of [...getCats(), OTHER_CAT]) {
    const v = cat[c.id]; if (!v) continue;
    const p = Math.round(v.d * 100 / v.t);
    catHtml += `<div class="catrow" style="--c:${c.color}"><div class="h"><span class="dot"></span>${c.name}<small>${v.d}/${v.t}</small><span class="v">${p}%</span></div>
      <div class="bar"><i style="width:${p}%"></i></div></div>`;
  }
  // 루틴별
  const rtList = Object.entries(rt).map(([name, v]) => ({ name, ...v, p: Math.round(v.d * 100 / v.t) })).sort((a, b) => b.p - a.p || b.t - a.t);
  const rtHtml = rtList.map(r => `<div class="catrow" style="--c:${catOf(r.cat).color}"><div class="h"><span class="dot"></span>${esc(r.name)}<small>${r.d}/${r.t}일</small><span class="v">${r.p}%</span></div>
      <div class="bar"><i style="width:${r.p}%"></i></div></div>`).join('');
  // 기록 그래프
  const metricHtml = getMetrics().map(m => {
    const pts = recSeries(m.id, start, end < t ? end : t);
    const first = pts[0], last = pts[pts.length - 1];
    const ch = pts.length > 1 ? last[1] - first[1] : 0;
    const vs = pts.map(x => x[1]);
    return `<div class="chart mchart" style="--c:${m.color}">
      <div class="mh"><span class="dot"></span><b>${esc(m.name)}</b>
        ${last ? `<span class="v">${fmtNum(last[1])}<small>${esc(m.unit)}</small></span>` : ''}</div>
      ${pts.length > 1 ? `<div class="msub">기간 변화 <b class="${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}">${ch > 0 ? '+' : ''}${fmtNum(ch)}${esc(m.unit)}</b> · 최저 ${fmtNum(Math.min(...vs))} · 최고 ${fmtNum(Math.max(...vs))}</div>` : ''}
      ${lineChart(pts, start, end < t ? end : t)}
    </div>`;
  }).join('');
  // 월간 회고
  let review = '';
  if (S.statsMode === 'month' && start <= t) {
    const ym = ymOf(start), [yy, mm] = ym.split('-').map(Number);
    const pym = addMonths(ym, -1);
    let pd = 0, ptot = 0;
    for (let i = 1, n = daysInMonth(pym); i <= n; i++) { const x = dayItems(`${pym}-${pad(i)}`); pd += x.done; ptot += x.total; }
    const prate = ptot && pd ? Math.round(pd * 100 / ptot) : null;
    const wdBest = Object.entries(wd).map(([w, arr]) => [Number(w), arr.reduce((a, b) => a + b, 0) / arr.length]).sort((a, b) => b[1] - a[1])[0];
    const best = rtList[0], worst = [...rtList].reverse().find(r => r.p < 100 && r !== best);
    const mChanges = getMetrics().map(m => { const pts = recSeries(m.id, start, end); return pts.length > 1 ? `${esc(m.name)} ${fmtNum(pts[0][1])} → ${fmtNum(pts[pts.length - 1][1])}${esc(m.unit)}` : ''; }).filter(Boolean);
    const lines = [
      best ? `<li><span>가장 잘 지킨 루틴</span><b>${esc(best.name)}</b><em>${best.d}/${best.t}일</em></li>` : '',
      worst ? `<li><span>아쉬운 루틴</span><b>${esc(worst.name)}</b><em>${worst.d}/${worst.t}일</em></li>` : '',
      wdBest ? `<li><span>가장 잘한 요일</span><b>${WD[wdBest[0]]}요일</b><em>평균 ${Math.round(wdBest[1])}%</em></li>` : '',
      ...mChanges.map(x => `<li><span>기록 변화</span><b>${x}</b></li>`),
    ].join('');
    review = `<div class="review">
      <div class="rv-h">${mm}월 회고${ymOf(t) === ym ? '<small>진행 중</small>' : ''}</div>
      <div class="rv-grid">
        <div><b>${rate ?? '–'}${rate != null ? '%' : ''}</b><span>달성률${rate != null && prate != null ? ` · 지난달보다 ${rate - prate >= 0 ? '+' : ''}${rate - prate}%p` : ''}</span></div>
        <div><b>${perfect}일</b><span>100% 달성 · 최장 ${bestRun}일 연속</span></div>
      </div>
      ${lines ? `<ul class="rv-list">${lines}</ul>` : '<p class="hint">기록이 쌓이면 이번 달 요약이 여기에 나타나요.</p>'}
    </div>`;
  }
  return `
    <div class="top"><h1>통계</h1><button class="iconbtn" data-a="settings" aria-label="설정">${I.gear}</button></div>
    <div class="seg">
      <button class="${S.statsMode === 'week' ? 'on' : ''}" data-a="statsMode" data-mode="week">주간</button>
      <button class="${S.statsMode === 'month' ? 'on' : ''}" data-a="statsMode" data-mode="month">월간</button>
    </div>
    <div class="periodnav">
      <button class="iconbtn" data-a="statsPrev" aria-label="이전">${I.left}</button>
      <b>${label}</b>
      <button class="iconbtn" data-a="statsNext" aria-label="다음">${I.right}</button>
    </div>
    ${review}
    <div class="tiles">
      <div class="tile"><div class="v">${rate ?? '–'}${rate != null ? '%' : ''}</div><div class="k">달성률</div></div>
      <div class="tile"><div class="v">${perfect}<small style="font-size:14px;color:var(--sub)">/${recDays}일</small></div><div class="k">100% 달성한 날</div></div>
      <div class="tile"><div class="v">${streak()}일</div><div class="k">연속 100% (현재)</div></div>
    </div>
    ${S.statsMode === 'month' ? `<div class="sec">달력</div>${calGrid(ymOf(start))}${monthEventList(ymOf(start))}` : ''}
    <div class="sec">날짜별 달성률</div>
    <div class="chart"><div class="cols">${cols}</div><div class="labels">${labels}</div></div>
    <div class="sec">카테고리별</div>
    ${catHtml ? `<div class="list">${catHtml}</div>` : '<div class="empty">이 기간의 기록이 없어요.</div>'}
    ${rtHtml ? `<div class="sec">루틴별</div><div class="list">${rtHtml}</div>` : ''}
    <div class="sec">기록 변화<button class="sec-btn" data-a="manageMetrics">${getMetrics().length ? '편집' : '+ 기록 항목 만들기'}</button></div>
    ${metricHtml || '<p class="hint">하루 탭의 "기록"에서 몸무게 같은 수치를 매일 입력하면 여기 그래프로 보여요.</p>'}`;
}

function lineChart(points, start, end) {
  if (!points.length) return '<p class="hint" style="margin:6px 2px">이 기간에 입력한 값이 없어요.</p>';
  const n = diffDays(start, end) + 1, W = 320, H = 120, P = 10;
  const vs = points.map(p => p[1]);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (lo === hi) { lo -= 1; hi += 1; }
  const m = (hi - lo) * 0.18; lo -= m; hi += m;
  const X = d => P + (n === 1 ? 0.5 : diffDays(start, d) / (n - 1)) * (W - 2 * P);
  const Y = v => P + (1 - (v - lo) / (hi - lo)) * (H - 2 * P);
  const pts = points.map(([d, v]) => `${X(d).toFixed(1)},${Y(v).toFixed(1)}`);
  const area = `${X(points[0][0]).toFixed(1)},${H - P} ${pts.join(' ')} ${X(points[points.length - 1][0]).toFixed(1)},${H - P}`;
  return `<svg class="lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="기록 그래프">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--sep)" stroke-width="1"/>
    <polygon points="${area}" fill="var(--c)" opacity=".12"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="var(--c)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${points.map(([d, v]) => `<circle cx="${X(d).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.4" fill="var(--c)"><title>${fmtMD(d)} ${fmtNum(v)}</title></circle>`).join('')}
  </svg>`;
}

// ===== 시트 (입력창) =====
function openSheet(html, short) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop" data-a="closeSheet"></div><div class="sheet ${short ? 'short' : ''}" role="dialog">${html}</div>`;
  root.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  const root = $('#sheet-root');
  root.classList.remove('open'); root.innerHTML = ''; F = null;
  document.body.style.overflow = '';
}
const sheetHead = (title, saveAction) => `<div class="sheet-head"><button data-a="closeSheet">취소</button><b>${title}</b>${saveAction ? `<button class="textbtn" data-a="${saveAction}">저장</button>` : '<span></span>'}</div>`;
const catChips = (cats, sel) => `<div class="chips">${cats.map(c => `<label class="chip" style="--c:${c.color}"><input type="radio" name="cat" value="${c.id}" ${c.id === sel ? 'checked' : ''}><span><i class="dot"></i>${esc(c.name)}</span></label>`).join('')}<button class="chip-edit" data-a="manageCats">✎ 카테고리 편집</button></div>`;
const segRadio = (name, opts, sel) => `<div class="seg">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === sel ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;

function itemSheet(kind, obj) {
  const isNew = !obj;
  F = { kind, obj };
  const cat = obj?.cat || prefCat(kind === 'event' ? 'meet' : 'work');
  openSheet(`${sheetHead(isNew ? '추가' : kind === 'event' ? '일정' : '할 일', 'saveItem')}
    <form id="f" data-type="${kind}" onsubmit="return false">
      ${isNew ? segRadio('type', [['todo', '할 일 (체크)'], ['event', '일정 (시간)']], kind) : ''}
      <label class="field"><span>제목</span><input class="inp" name="title" value="${esc(obj?.title || '')}" autocomplete="off" enterkeyhint="done"></label>
      <div class="field"><span>카테고리</span>${catChips(getCats(), cat)}</div>
      <div class="field"><span class="flabel">날짜${isNew ? '' : ' (바꾸면 그 날로 옮겨져요)'}</span><input class="inp" type="date" name="date" value="${obj?.date || S.date}">
        <div class="chips quick"><button class="chip-q" data-a="quickDate" data-to="today">오늘</button><button class="chip-q" data-a="quickDate" data-to="tomorrow">내일</button><button class="chip-q" data-a="quickDate" data-to="1">+1일</button><button class="chip-q" data-a="quickDate" data-to="7">+1주</button></div></div>
      <label class="field only-todo"><span>시간 (선택)</span><input class="inp" type="time" name="time" value="${obj?.time || ''}"></label>
      <div class="field only-event"><span>시간 (비워두면 종일)</span>
        <div class="timerow"><input class="inp" type="time" name="start" value="${obj?.start || ''}"><span>–</span><input class="inp" type="time" name="end" value="${obj?.end || ''}"></div></div>
      <label class="field"><span>바로가기 링크 (선택)</span><input class="inp" name="link" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="https://..." value="${esc(obj?.link || '')}"></label>
      <label class="field"><span>메모</span><textarea class="inp" name="memo" rows="4">${esc(obj?.memo || '')}</textarea></label>
      ${isNew ? '' : '<button class="btn danger" data-a="deleteItem">삭제</button>'}
    </form>`);
  if (isNew) $('#f [name=title]').focus();
}

function routineDaySheet(rid) {
  const r = S.routines[rid]; if (!r) return;
  const d = S.date;
  const day = dayData(d);
  const skipped = !!day.skip?.[rid];
  F = { kind: 'routineDay', id: rid, date: d };
  openSheet(`${sheetHead(esc(r.title), 'saveRoutineMemo')}
    <div class="info"><span class="dot" style="--c:${catOf(r.cat).color}"></span>${catOf(r.cat).name} · ${schedText(r)} 루틴</div>
    <div class="info">${fmtFull(d)}</div>
    ${r.link ? `<a class="btn primary" href="${esc(r.link)}" target="_blank" rel="noopener" style="text-decoration:none">바로가기 열기</a>` : ''}
    <form id="f" onsubmit="return false">
      <div class="field"><span class="flabel">이 날 시간 (이 날에만 적용)</span>
        <div class="timerow"><input class="inp" type="time" name="dayTime" value="${routineTime(r, day)}"><button class="pill" data-a="clearDayTime">시간 없음</button></div>
        ${typeof day.times?.[rid] === 'string' ? `<button class="robar-reset" style="margin-top:6px;color:var(--accent)" data-a="resetDayTime">루틴 기본 시간으로 되돌리기${r.time ? ` (${esc(r.time)})` : ''}</button>` : `<p class="hint" style="margin:6px 2px 0">루틴 기본 시간: ${r.time ? esc(r.time) : '없음'}</p>`}</div>
      <label class="field"><span>이 날의 메모</span><textarea class="inp" name="memo" rows="5" placeholder="예: 스쿼트 60kg 5x5">${esc(day.memos?.[rid] || '')}</textarea></label>
      <div class="field"><span class="flabel">다른 날로 미루기</span><div class="timerow"><input class="inp" type="date" name="moveTo" value="${addDays(d, 1)}"><button class="pill" data-a="deferRoutine">미루기</button></div></div>
      <p class="hint">이 날은 제외되고, 고른 날짜에 같은 이름의 할 일로 추가돼요.</p>
    </form>
    <button class="btn" data-a="${skipped ? 'unskipDay' : 'skipDay'}">${skipped ? '이 날 다시 포함하기' : '이 날만 제외하기'}</button>
    <p class="hint">제외하면 이 날 달성률 계산에서 빠져요. (쉬는 날 등)</p>
    <button class="btn" data-a="editRoutine" data-id="${rid}">루틴 자체 수정하기</button>`);
}

function routineSheet(r) {
  const t = todayStr();
  const isNew = !r;
  const type = r?.type || 'daily';
  const locked = r && r.from < t;
  F = { kind: 'routine', obj: r };
  const days = r?.days || [];
  const dayChips = [1, 2, 3, 4, 5, 6, 0].map(i => `<label class="chip"><input type="checkbox" name="days" value="${i}" ${days.includes(i) ? 'checked' : ''}><span>${WD[i]}</span></label>`).join('');
  openSheet(`${sheetHead(isNew ? '루틴 추가' : '루틴 수정', 'saveRoutine')}
    <form id="f" data-rtype="${type}" onsubmit="return false">
      <label class="field"><span>이름</span><input class="inp" name="title" value="${esc(r?.title || '')}" placeholder="예: 헬스 1시간" autocomplete="off" enterkeyhint="done"></label>
      <div class="field"><span>카테고리</span>${catChips(getCats(), r?.cat || prefCat('exercise'))}</div>
      <label class="field"><span>바로가기 링크 (선택)</span><input class="inp" name="link" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="https://..." value="${esc(r?.link || '')}"></label>
      <label class="field"><span>시간 (선택)</span><input class="inp" type="time" name="time" value="${r?.time || ''}"></label>
      <div class="field"><span>반복</span>${segRadio('rtype', [['daily', '매일'], ['weekly', '요일'], ['interval', '간격'], ['monthly', '매월']], type)}</div>
      <div class="field only-weekly"><span>요일 선택</span><div class="chips days">${dayChips}</div></div>
      <div class="field only-interval"><span>며칠마다 (2 = 격일)</span><div class="inline"><input class="inp" type="number" name="every" min="2" max="60" inputmode="numeric" value="${r?.every || 2}"><span>일마다</span></div></div>
      <label class="field only-monthly"><span>매월 며칠 (쉼표로 구분)</span><input class="inp" name="monthDays" inputmode="numeric" placeholder="예: 1, 15" value="${esc((r?.monthDays || []).join(', '))}"></label>
      <label class="field"><span>시작일</span><input class="inp" type="date" name="from" value="${r?.from || t}" ${locked ? 'disabled' : ''}></label>
      <div class="field"><span class="flabel">종료일 (선택)</span><div class="timerow"><input class="inp" type="date" name="until" value="${r?.until || ''}"><button class="pill" data-a="clearUntil">없음</button></div></div>
      ${locked ? '<p class="hint">수정 내용은 오늘부터 적용되고, 지난 날짜의 기록은 그대로 남아요.</p>' : ''}
      ${isNew ? '' : '<button class="btn danger" data-a="deleteRoutine">루틴 삭제</button>'}
    </form>`);
  if (isNew) $('#f [name=title]').focus();
}

function themeGrid() {
  const cur = document.documentElement.dataset.theme;
  return `<div class="themes" id="themeGrid">${THEMES.map(t => `
    <button class="theme ${t.id === cur ? 'on' : ''}" data-a="setTheme" data-id="${t.id}">
      <span class="tprev" data-theme="${t.id}">
        <span class="tcard"><span class="tpct">72%</span><span class="tbar"><i></i></span></span>
        <span class="tdots">${[1, 2, 3, 4, 5].map(n => `<b style="background-color:var(--cat-${n})"></b>`).join('')}</span>
      </span>
      <span class="tname">${t.name}</span><span class="tdesc">${t.desc}</span>
    </button>`).join('')}</div>`;
}

function catList() {
  const cs = getCats();
  return `<div class="list" id="catList" data-box="catlist">${cs.map((c, i) => `
    <div class="catrow2 drow" data-id="${esc(c.id)}" style="--c:${c.color}">
      <span class="dot"></span>
      <button class="name" data-a="editCat" data-id="${esc(c.id)}">${esc(c.name)}</button>
      <span class="grip" data-drag="row" aria-label="끌어서 순서 바꾸기">${I.grip}</span>
    </div>`).join('')}</div>`;
}
function saveCats(list) {
  const clean = list.map(({ id, name, slot, custom }) => ({ id, name, slot, custom: validHex(custom) ? custom : '' }));
  S.settings = { ...S.settings, categories: clean };
  backend.set('settings', null, ['categories'], clean);
  render();
}
function catSheet(c) {
  const isNew = !c;
  const used = new Set(getCats().map(x => x.slot));
  const slot = c?.slot || SLOTS.find(n => !used.has(n)) || 1;
  F = { kind: 'cat', obj: c };
  openSheet(`${sheetHead(isNew ? '카테고리 추가' : '카테고리 편집', 'saveCat')}
    <form id="f" onsubmit="return false">
      <label class="field"><span>이름</span><input class="inp" name="name" value="${esc(c?.name || '')}" maxlength="12" placeholder="예: 독서, 집안일" autocomplete="off" enterkeyhint="done"></label>
      <div class="field"><span>색 (테마마다 어울리는 색으로 바뀌어요)</span>
        <div class="swatches">${SLOTS.map(n => `<label class="sw" style="--c:var(--cat-${n})"><input type="radio" name="slot" value="${n}" ${n === slot && !validHex(c?.custom) ? 'checked' : ''}><span></span></label>`).join('')}
          <label class="sw custom" style="--c:${validHex(c?.custom) ? c.custom : '#888888'}"><input type="radio" name="slot" value="custom" ${validHex(c?.custom) ? 'checked' : ''}><span></span>
            <input type="color" name="customColor" value="${validHex(c?.custom) ? c.custom : '#888888'}" aria-label="직접 색 고르기"></label>
        </div>
        <p class="hint">마지막 무지개 칸은 원하는 색을 직접 고르는 칸이에요. 직접 고른 색은 테마를 바꿔도 그대로예요.</p></div>
      ${isNew ? '' : '<button class="btn danger" data-a="deleteCat">카테고리 삭제</button><p class="hint">삭제해도 이미 만든 루틴·할 일·기록은 지워지지 않고 "기타"로 표시돼요. 나중에 각 항목에서 다른 카테고리로 바꿀 수 있어요.</p>'}
      <button class="btn" data-a="manageCats">카테고리 목록으로</button>
    </form>`);
  if (isNew) $('#f [name=name]').focus();
}

const mvSvg = up => `<svg viewBox="0 0 24 24"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function swatchesHtml(o, fallbackSlot) {
  const slot = o?.slot || fallbackSlot;
  return `<div class="swatches">${SLOTS.map(n => `<label class="sw" style="--c:var(--cat-${n})"><input type="radio" name="slot" value="${n}" ${n === slot && !validHex(o?.custom) ? 'checked' : ''}><span></span></label>`).join('')}
    <label class="sw custom" style="--c:${validHex(o?.custom) ? o.custom : '#888888'}"><input type="radio" name="slot" value="custom" ${validHex(o?.custom) ? 'checked' : ''}><span></span>
      <input type="color" name="customColor" value="${validHex(o?.custom) ? o.custom : '#888888'}" aria-label="직접 색 고르기"></label></div>`;
}
function readSwatch(fd, prevSlot) {
  const isCustom = fd.get('slot') === 'custom';
  return { slot: isCustom ? (prevSlot || 8) : (Number(fd.get('slot')) || 1), custom: isCustom && validHex(fd.get('customColor')) ? fd.get('customColor') : '' };
}
function metricList() {
  const ms = getMetrics();
  return `<div class="list" id="metricList" data-box="metriclist">${ms.length ? ms.map((m, i) => `
    <div class="catrow2 drow" data-id="${esc(m.id)}" style="--c:${m.color}">
      <span class="dot"></span>
      <button class="name" data-a="editMetric" data-id="${esc(m.id)}">${esc(m.name)}${m.unit ? ` <small style="color:var(--sub)">(${esc(m.unit)})</small>` : ''}</button>
      <span class="grip" data-drag="row" aria-label="끌어서 순서 바꾸기">${I.grip}</span>
    </div>`).join('') : '<div class="row"><span class="body" style="color:var(--sub)">아직 기록 항목이 없어요.</span></div>'}</div>`;
}
function saveMetrics(list) {
  const clean = list.map(({ id, name, unit, slot, custom }) => ({ id, name, unit: unit || '', slot, custom: validHex(custom) ? custom : '' }));
  S.settings = { ...S.settings, metrics: clean };
  backend.set('settings', null, ['metrics'], clean);
  render();
}
function metricManagerSheet() {
  F = { kind: 'metricManager' };
  openSheet(`${sheetHead('기록 항목', '')}
    <p class="hint">매일 숫자로 남길 항목이에요. 이름을 누르면 수정·삭제, ≡ 를 끌면 순서를 바꿀 수 있어요.</p>
    ${metricList()}
    <button class="btn primary" data-a="addMetric">+ 기록 항목 추가</button>`);
}
function metricSheet(m) {
  const isNew = !m;
  F = { kind: 'metric', obj: m };
  const used = new Set(getMetrics().map(x => x.slot));
  openSheet(`${sheetHead(isNew ? '기록 항목 추가' : '기록 항목 편집', 'saveMetric')}
    <form id="f" onsubmit="return false">
      ${isNew ? `<div class="chips quick" style="margin-top:4px">${METRIC_PRESETS.map(([n, u]) => `<button class="chip-q" data-a="presetMetric" data-name="${n}" data-unit="${u}">${n}</button>`).join('')}</div>` : ''}
      <label class="field"><span>이름</span><input class="inp" name="name" value="${esc(m?.name || '')}" maxlength="12" placeholder="예: 몸무게" autocomplete="off" enterkeyhint="done"></label>
      <label class="field"><span>단위 (선택)</span><input class="inp" name="unit" value="${esc(m?.unit || '')}" maxlength="6" placeholder="예: kg" autocomplete="off" enterkeyhint="done"></label>
      <div class="field"><span>그래프 색</span>${swatchesHtml(m, SLOTS.find(n => !used.has(n)) || 1)}</div>
      ${isNew ? '' : '<button class="btn danger" data-a="deleteMetric">기록 항목 삭제</button><p class="hint">삭제하면 목록과 그래프에서 사라져요.</p>'}
      <button class="btn" data-a="manageMetrics">기록 항목 목록으로</button>
    </form>`);
  if (isNew) $('#f [name=name]').focus();
}
function recSheet(id) {
  const m = getMetrics().find(x => x.id === id); if (!m) return;
  const d = S.date, v = recValue(d, id), p = prevValue(id, d);
  F = { kind: 'rec', id, date: d };
  openSheet(`${sheetHead(esc(m.name), 'saveRec')}
    <div class="info">${fmtFull(d)}</div>
    <form id="f" onsubmit="return false">
      <label class="field"><span>값${m.unit ? ` (${esc(m.unit)})` : ''}</span>
        <input class="inp big" name="val" type="text" inputmode="decimal" value="${v ?? ''}" placeholder="${p ? fmtNum(p[1]) : '0'}" autocomplete="off" enterkeyhint="done"></label>
    </form>
    ${p ? `<p class="hint">지난 기록: ${fmtNum(p[1])}${esc(m.unit)} (${fmtMD(p[0])})</p>` : ''}
    ${v != null ? '<button class="btn danger" data-a="clearRec">이 날 기록 지우기</button>' : ''}`, true);
  $('#f [name=val]').focus();
}

function catManagerSheet() {
  F = { kind: 'catManager' };
  openSheet(`${sheetHead('카테고리 편집', '')}
    <p class="hint">이름을 누르면 이름·색을 바꾸거나 삭제할 수 있어요. 화살표로 순서를 바꿔요.</p>
    ${catList()}
    <button class="btn primary" data-a="addCat">+ 카테고리 추가</button>`);
}

function settingsSheet() {
  const local = S.mode === 'local';
  loadAllThemeFonts();
  openSheet(`${sheetHead('설정', '')}
    <div class="sec">테마</div>
    ${themeGrid()}
    <p class="hint">${local ? '이 기기에 저장돼요.' : '선택한 테마는 계정에 저장돼서 폰·PC 모두 같이 바뀌어요.'}</p>
    <div class="sec">글씨 크기</div>
    ${zoomSeg()}
    <p class="hint">이 기기에만 적용돼요. 폰과 PC를 따로 맞출 수 있어요.</p>
    <div class="sec">카테고리</div>
    ${catList()}
    <button class="btn" data-a="addCat">+ 카테고리 추가</button>
    <div class="sec">계정</div>
    <div class="list"><div class="row"><span class="body">${local ? '로컬 모드 — 이 기기에만 저장돼요 (동기화 꺼짐)' : esc(S.user?.email || '')}</span></div></div>
    ${local ? '' : '<button class="btn" data-a="logout">로그아웃</button>'}
    <div class="sec">홈 화면에 추가하기</div>
    <p class="hint">아이폰 Safari에서 이 페이지를 열고 → 아래쪽 공유 버튼 → "홈 화면에 추가". 그러면 앱처럼 아이콘으로 열려요.</p>`);
}

// ===== 이벤트 처리 =====
function findTodo(id) {
  for (const ym of Object.keys(S.months)) { const t = S.months[ym].todos?.[id]; if (t) return t; }
  return null;
}
function findEvent(id) {
  for (const ym of Object.keys(S.months)) { const e = S.months[ym].events?.[id]; if (e) return e; }
  return null;
}
function routineChain(r) {
  const ids = new Set([r.id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const x of Object.values(S.routines)) {
      if (ids.has(x.id)) { if (x.prev && !ids.has(x.prev) && S.routines[x.prev]) { ids.add(x.prev); changed = true; } }
      else if (x.prev && ids.has(x.prev)) { ids.add(x.id); changed = true; }
    }
  }
  return [...ids];
}

const A = {
  tab(el) { S.reorder = false; A._tab(el); },
  _tab(el) { S.tab = el.dataset.tab; if (S.tab === 'today') S.date = S.date || todayStr(); render(); window.scrollTo(0, 0); },
  prevDay() { S.date = addDays(S.date, -1); render(); slideIn(-1); },
  nextDay() { S.date = addDays(S.date, 1); render(); slideIn(1); },
  goToday() { S.date = todayStr(); render(); },
  toggle(el) {
    const { kind, id } = el.dataset;
    if (kind === 'routine') {
      if (dayData(S.date).fails?.[id]) { M.setDay(S.date, ['fails', id], DEL); return; } // X → 빈칸
      M.toggleRoutine(S.date, id);
    } else {
      const t = findTodo(id); if (!t) return;
      if (t.failed && !t.done) { M.patch('todos', t, 'failed', DEL); return; }
      M.patch('todos', t, 'done', !t.done);
    }
  },
  // 꾹 누르기(PC는 우클릭) → 못 함(X) / 다시 하면 해제
  markFail(el) {
    const { kind, id } = el.dataset;
    if (kind === 'routine') {
      const on = !dayData(S.date).fails?.[id];
      M.setDay(S.date, ['fails', id], on ? true : DEL);
      if (on) M.setDay(S.date, ['checks', id], DEL);
    } else {
      const t = findTodo(id); if (!t) return;
      const on = !t.failed || t.done;
      M.patch('todos', t, 'failed', on ? true : DEL);
      if (on && t.done) M.patch('todos', t, 'done', false);
    }
    if (navigator.vibrate) try { navigator.vibrate(12); } catch { }
  },
  openItem(el) {
    const { kind, id } = el.dataset;
    if (kind === 'routine') routineDaySheet(id);
    else { const t = findTodo(id); if (t) itemSheet('todo', t); }
  },
  openEvent(el) { const e = findEvent(el.dataset.id); if (e) itemSheet('event', e); },
  addItem() { itemSheet('todo', null); },
  saveItem() {
    const fd = new FormData($('#f'));
    const kind = F.obj ? F.kind : fd.get('type');
    const title = (fd.get('title') || '').trim();
    if (!title) return toast('제목을 입력하세요');
    const date = fd.get('date') || S.date;
    const link = normLink(fd.get('link'));
    if (link === null) return toast('링크 주소가 올바르지 않아요');
    const base = { title, cat: fd.get('cat') || 'work', date, memo: (fd.get('memo') || '').trim(), link };
    const coll = kind === 'event' ? 'events' : 'todos';
    let obj;
    if (kind === 'event') obj = { ...(F.obj || { id: newId(), created: Date.now() }), ...base, start: fd.get('start') || '', end: fd.get('end') || '' };
    else obj = { ...(F.obj || { id: newId(), done: false, created: Date.now() }), ...base, time: fd.get('time') || '' };
    if (F.obj && ymOf(F.obj.date) !== ymOf(date)) M.remove(coll, F.obj);
    M.put(coll, obj);
    closeSheet();
    if (date !== S.date && S.tab === 'today') toast(`${fmtMD(date)}에 추가했어요`);
  },
  deleteItem() {
    if (!confirm('삭제할까요?')) return;
    M.remove(F.kind === 'event' ? 'events' : 'todos', F.obj);
    closeSheet();
  },
  saveRoutineMemo() {
    const fd = new FormData($('#f'));
    const memo = (fd.get('memo') || '').trim();
    M.setDay(F.date, ['memos', F.id], memo || DEL);
    const r = S.routines[F.id], tm = fd.get('dayTime') || '';
    if (r) {
      const cur = dayData(F.date).times?.[F.id];
      // 기본 시간과 같으면 따로 저장하지 않음
      if (tm === (r.time || '')) { if (typeof cur === 'string') M.setDay(F.date, ['times', F.id], DEL); }
      else if (tm !== cur) M.setDay(F.date, ['times', F.id], tm);
    }
    closeSheet();
  },
  clearDayTime() { $('#f [name=dayTime]').value = ''; },
  resetDayTime() { M.setDay(F.date, ['times', F.id], DEL); routineDaySheet(F.id); },
  skipDay() { M.setDay(F.date, ['skip', F.id], true); closeSheet(); },
  unskipDay() { M.setDay(F.date, ['skip', F.id], DEL); closeSheet(); },
  clearDay() {
    if (!confirm(`${fmtFull(S.date)}의 루틴 체크·메모·제외 기록을 지울까요?\n(할 일과 일정은 그대로 남아요)`)) return;
    backend.set('month', ymOf(S.date), ['days', ddOf(S.date)], DEL);
  },
  openDate(el) { S.date = el.dataset.date; S.tab = 'today'; render(); window.scrollTo(0, 0); },
  calPrev() { S.calYm = addMonths(S.calYm, -1); render(); },
  calNext() { S.calYm = addMonths(S.calYm, 1); render(); },
  calToday() { S.calYm = ymOf(todayStr()); render(); },
  addRoutine() { routineSheet(null); },
  editRoutine(el) { const r = S.routines[el.dataset.id]; if (r) routineSheet(r); },
  clearUntil() { $('#f [name=until]').value = ''; },
  saveRoutine() {
    const t = todayStr();
    const fd = new FormData($('#f'));
    const title = (fd.get('title') || '').trim();
    if (!title) return toast('이름을 입력하세요');
    const type = fd.get('rtype');
    const days = fd.getAll('days').map(Number);
    const every = Math.min(60, Math.max(2, parseInt(fd.get('every'), 10) || 2));
    const monthDays = [...new Set((fd.get('monthDays') || '').split(/[,\s]+/).map(Number).filter(n => n >= 1 && n <= 31))];
    if (type === 'weekly' && !days.length) return toast('요일을 하나 이상 고르세요');
    if (type === 'monthly' && !monthDays.length) return toast('날짜를 입력하세요 (예: 1, 15)');
    const link = normLink(fd.get('link'));
    if (link === null) return toast('링크 주소가 올바르지 않아요');
    const ex = F.obj;
    const from = ex && ex.from < t ? ex.from : (fd.get('from') || t);
    const until = fd.get('until') || null;
    if (until && until < from) return toast('종료일이 시작일보다 빨라요');
    const data = {
      title, cat: fd.get('cat') || 'exercise', type,
      days: type === 'weekly' ? days : [], every: type === 'interval' ? every : 0,
      monthDays: type === 'monthly' ? monthDays : [], until, link, time: fd.get('time') || '',
    };
    if (!ex) {
      M.saveRoutine({ id: newId(), ...data, from, anchor: from, order: Date.now(), created: Date.now(), prev: null });
      closeSheet(); return;
    }
    const core = ['title', 'cat', 'type', 'every'].some(k => (ex[k] ?? 0) !== (data[k] ?? 0))
      || String(ex.days || []) !== String(data.days) || String(ex.monthDays || []) !== String(data.monthDays);
    if (ex.from < t && core) {
      // 지난 기록 보존: 기존 루틴은 어제까지로 끝내고, 오늘부터 새 버전 시작
      const nr = {
        ...ex, ...data, id: newId(), from: t, prev: ex.id, created: Date.now(),
        anchor: ex.type === 'interval' && type === 'interval' ? (ex.anchor || ex.from) : t,
      };
      M.saveRoutine({ ...ex, until: addDays(t, -1) });
      M.saveRoutine(nr);
      const day = dayData(t);
      if (day.checks?.[ex.id]) M.setDay(t, ['checks', nr.id], true);
      if (day.memos?.[ex.id]) M.setDay(t, ['memos', nr.id], day.memos[ex.id]);
      if (day.skip?.[ex.id]) M.setDay(t, ['skip', nr.id], true);
    } else {
      M.saveRoutine({ ...ex, ...data, from, anchor: ex.type === 'interval' && ex.from === from ? (ex.anchor || from) : from });
    }
    closeSheet();
  },
  deleteRoutine() {
    const r = F.obj, t = todayStr();
    if (r.from >= t) {
      if (confirm(`"${r.title}" 루틴을 삭제할까요?`)) { routineChain(r).forEach(M.deleteRoutine); closeSheet(); }
      return;
    }
    F = { kind: 'routineDelete', obj: r };
    openSheet(`${sheetHead('루틴 삭제', '')}
      <p style="margin:4px 2px 12px">"${esc(r.title)}"</p>
      <button class="btn" data-a="stopRoutine">오늘부터 중단</button>
      <p class="hint">지난 날짜의 체크 기록은 그대로 남아요. 종료된 루틴 목록에서 다시 볼 수 있어요.</p>
      <button class="btn danger" data-a="purgeRoutine">지난 기록까지 완전 삭제</button>
      <p class="hint">이 루틴이 지난 날짜의 체크리스트와 달성률에서도 사라져요.</p>`, true);
  },
  stopRoutine() {
    const r = F.obj, y = addDays(todayStr(), -1);
    M.saveRoutine({ ...r, until: r.until && r.until < y ? r.until : y });
    closeSheet();
  },
  purgeRoutine() {
    if (!confirm('지난 기록까지 완전히 삭제할까요? 되돌릴 수 없어요.')) return;
    routineChain(F.obj).forEach(M.deleteRoutine);
    closeSheet();
  },
  statsMode(el) { S.statsMode = el.dataset.mode; S.statsRef = todayStr(); render(); },
  statsPrev() { S.statsRef = S.statsMode === 'week' ? addDays(S.statsRef, -7) : addMonths(ymOf(S.statsRef), -1) + '-01'; render(); },
  statsNext() { S.statsRef = S.statsMode === 'week' ? addDays(S.statsRef, 7) : addMonths(ymOf(S.statsRef), 1) + '-01'; render(); },
  settings() { settingsSheet(); },
  orderScope(el) { const v = el.dataset.scope; S.settings = { ...S.settings, orderScope: v }; backend.set('settings', null, ['orderScope'], v); render(); },
  resetDayOrder() {
    if (!confirm('이 날만 따로 정한 순서를 지우고 기본 순서로 돌릴까요?')) return;
    M.setDay(S.date, ['catOrder'], DEL); M.setDay(S.date, ['itemOrder'], DEL); render();
  },
  noop() { },
  toggleFold(el) {
    const id = el.dataset.id, v = !isFolded(id);
    S.settings = { ...S.settings, folded: { ...(S.settings.folded || {}), [id]: v } };
    backend.set('settings', null, ['folded', id], v ? true : DEL);
    render();
  },
  toggleReorder() { S.reorder = !S.reorder; render(); },
  sortMode(el) { S.settings = { ...S.settings, sortMode: el.dataset.mode }; backend.set('settings', null, ['sortMode'], el.dataset.mode); render(); },
  toggleDoneLast() { const v = S.settings.doneLast === false; S.settings = { ...S.settings, doneLast: v }; backend.set('settings', null, ['doneLast'], v); render(); },
  addCat() { catSheet(null); },
  manageMetrics() { metricManagerSheet(); },
  addMetric() { metricSheet(null); },
  editMetric(el) { const m = getMetrics().find(x => x.id === el.dataset.id); if (m) metricSheet(m); },
  presetMetric(el) { $('#f [name=name]').value = el.dataset.name; $('#f [name=unit]').value = el.dataset.unit; },
  moveMetric(el) {
    const ms = getMetrics(), i = ms.findIndex(x => x.id === el.dataset.id), j = i + Number(el.dataset.dir);
    if (i < 0 || j < 0 || j >= ms.length) return;
    [ms[i], ms[j]] = [ms[j], ms[i]]; saveMetrics(ms);
    $('#metricList').outerHTML = metricList();
  },
  saveMetric() {
    const fd = new FormData($('#f'));
    const name = (fd.get('name') || '').trim(); if (!name) return toast('이름을 입력하세요');
    const unit = (fd.get('unit') || '').trim();
    const ms = getMetrics();
    const sw = readSwatch(fd, F.obj?.slot);
    if (F.obj) saveMetrics(ms.map(x => x.id === F.obj.id ? { ...x, name, unit, ...sw } : x));
    else saveMetrics([...ms, { id: 'm' + newId(), name, unit, ...sw }]);
    metricManagerSheet();
  },
  deleteMetric() {
    if (!confirm(`"${F.obj.name}" 기록 항목을 삭제할까요?`)) return;
    saveMetrics(getMetrics().filter(x => x.id !== F.obj.id));
    metricManagerSheet();
  },
  openRec(el) { recSheet(el.dataset.id); },
  saveRec() {
    const raw = (new FormData($('#f')).get('val') || '').trim().replace(',', '.');
    if (!raw) { M.setDay(F.date, ['rec', F.id], DEL); closeSheet(); return; }
    const n = Number(raw); if (!isFinite(n)) return toast('숫자를 입력하세요');
    M.setDay(F.date, ['rec', F.id], n); closeSheet();
  },
  clearRec() { M.setDay(F.date, ['rec', F.id], DEL); closeSheet(); },
  quickDate(el) {
    const inp = $('#f [name=date]'), to = el.dataset.to, t = todayStr();
    inp.value = to === 'today' ? t : to === 'tomorrow' ? addDays(t, 1) : addDays(inp.value || S.date, Number(to));
    toast(`${fmtFull(inp.value)} · 저장을 누르면 적용돼요`);
  },
  moveUndone() {
    const t = todayStr(), list = Object.values(month(ymOf(S.date)).todos || {}).filter(x => x.date === S.date && !x.done);
    list.forEach(x => { if (ymOf(x.date) !== ymOf(t)) M.remove('todos', x); M.put('todos', { ...x, date: t }); });
    toast(`${list.length}개를 오늘로 옮겼어요`);
  },
  deferRoutine() {
    const r = S.routines[F.id]; if (!r) return;
    const to = new FormData($('#f')).get('moveTo');
    if (!to || to === F.date) return toast('옮길 날짜를 고르세요');
    M.setDay(F.date, ['skip', F.id], true);
    M.put('todos', { id: newId(), title: r.title, cat: r.cat, date: to, memo: '', link: r.link || '', time: routineTime(r, dayData(F.date)), done: false, created: Date.now() });
    closeSheet(); toast(`${fmtFull(to)}로 미뤘어요`);
  },
  manageCats() { catManagerSheet(); },
  editCat(el) { const c = getCats().find(x => x.id === el.dataset.id); if (c) catSheet(c); },
  moveCat(el) {
    const cs = getCats(), i = cs.findIndex(x => x.id === el.dataset.id), j = i + Number(el.dataset.dir);
    if (i < 0 || j < 0 || j >= cs.length) return;
    [cs[i], cs[j]] = [cs[j], cs[i]];
    saveCats(cs);
    $('#catList').outerHTML = catList();
  },
  saveCat() {
    const fd = new FormData($('#f'));
    const name = (fd.get('name') || '').trim();
    if (!name) return toast('이름을 입력하세요');
    const isCustom = fd.get('slot') === 'custom';
    const slot = isCustom ? (F.obj?.slot || 8) : (Number(fd.get('slot')) || 1);
    const custom = isCustom && validHex(fd.get('customColor')) ? fd.get('customColor') : '';
    const cs = getCats();
    if (cs.some(x => x.name === name && x.id !== F.obj?.id)) return toast('같은 이름이 이미 있어요');
    if (F.obj) saveCats(cs.map(x => x.id === F.obj.id ? { ...x, name, slot, custom } : x));
    else saveCats([...cs, { id: 'c' + newId(), name, slot, custom }]);
    catManagerSheet();
  },
  deleteCat() {
    const cs = getCats();
    if (cs.length <= 1) return toast('카테고리는 하나 이상 있어야 해요');
    if (!confirm(`"${F.obj.name}" 카테고리를 삭제할까요?`)) return;
    saveCats(cs.filter(x => x.id !== F.obj.id));
    catManagerSheet();
  },
  setZoom(el) { applyZoom(Number(el.dataset.z)); $('#zoomSeg').outerHTML = zoomSeg(); },
  setTheme(el) {
    applyTheme(el.dataset.id);
    if (backend) backend.set('settings', null, ['theme'], el.dataset.id);
    $('#themeGrid').outerHTML = themeGrid();
  },
  closeSheet() { closeSheet(); },
  async logout() {
    if (!confirm('로그아웃할까요?')) return;
    await backend.authMod.signOut(backend.auth);
    location.reload();
  },
  login() { authSubmit(false); },
  signup() { authSubmit(true); },
};

async function authSubmit(isSignup) {
  const fd = new FormData($('#loginForm'));
  const email = (fd.get('email') || '').trim(), pw = fd.get('password') || '';
  if (!email || !pw) { S.authErr = '이메일과 비밀번호를 입력하세요'; render(); return; }
  try {
    const fn = isSignup ? backend.authMod.createUserWithEmailAndPassword : backend.authMod.signInWithEmailAndPassword;
    await fn(backend.auth, email, pw);
    S.authErr = '';
  } catch (e) {
    const map = {
      'auth/invalid-credential': '이메일 또는 비밀번호가 틀렸어요',
      'auth/wrong-password': '비밀번호가 틀렸어요',
      'auth/user-not-found': '없는 계정이에요. 계정 만들기를 눌러주세요',
      'auth/email-already-in-use': '이미 있는 계정이에요. 로그인을 눌러주세요',
      'auth/weak-password': '비밀번호는 6자 이상이어야 해요',
      'auth/invalid-email': '이메일 형식이 올바르지 않아요',
      'auth/too-many-requests': '시도가 너무 많아요. 잠시 후 다시 해주세요',
      'auth/network-request-failed': '인터넷 연결을 확인해주세요',
      'auth/operation-not-allowed': '회원가입이 꺼져 있어요 (Firebase 설정)',
      'auth/admin-restricted-operation': '새 계정 만들기가 꺼져 있어요 (Firebase 설정)',
    };
    S.authErr = map[e.code] || e.code || String(e);
    render();
  }
}

document.addEventListener('click', e => {
  if (e.target.matches?.('input[data-change=pickDate]')) { try { e.target.showPicker(); } catch { } return; }
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.change === 'pickDate' && el.value) { S.date = el.value; render(); return; }
  const form = el.closest('form');
  if (!form) return;
  if (el.name === 'rtype') form.dataset.rtype = el.value;
  if (el.name === 'customColor') { const lab = el.closest('.sw'); lab.style.setProperty('--c', el.value); lab.querySelector('[name=slot]').checked = true; }
  if (el.name === 'type') {
    form.dataset.type = el.value;
    const cur = form.querySelector('[name=cat]:checked')?.value;
    const pick = id => { const r = form.querySelector(`[name=cat][value="${id}"]`); if (r) r.checked = true; };
    if (el.value === 'event' && cur === 'work') pick('meet');
    if (el.value === 'todo' && cur === 'meet') pick('work');
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = todayStr();
  if (t !== S.lastToday) {
    if (S.date === S.lastToday) S.date = t;
    S.lastToday = t;
    render();
  }
});

// 스와이프: 하루(날짜) · 달력(월) · 통계(기간)
function slideIn(dir) {
  const el = document.querySelector('.app');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([{ transform: `translateX(${dir * 36}px)`, opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
}
let sw = null;
document.addEventListener('touchstart', e => {
  sw = null;
  if (e.touches.length !== 1 || S.screen !== 'app' || $('#sheet-root').classList.contains('open')) return;
  if (S.reorder || e.target.closest('input,textarea,.tabs,[data-drag]')) return;
  const p = e.touches[0]; sw = { x: p.clientX, y: p.clientY, t: Date.now() };
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!sw) return;
  const p = e.changedTouches[0], dx = p.clientX - sw.x, dy = p.clientY - sw.y, dt = Date.now() - sw.t;
  sw = null;
  if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6 || dt > 700) return;
  const dir = dx < 0 ? 1 : -1;
  if (S.tab === 'today') S.date = addDays(S.date, dir);
  else if (S.tab === 'calendar') S.calYm = addMonths(S.calYm, dir);
  else if (S.tab === 'stats') S.statsRef = S.statsMode === 'week' ? addDays(S.statsRef, 7 * dir) : addMonths(ymOf(S.statsRef), dir) + '-01';
  else return;
  render(); slideIn(dir);
}, { passive: true });

// ===== 체크 동그라미 꾹 누르기 → 못 함(X) =====
let lp = null, lpFired = 0, eatClick = 0;
document.addEventListener('pointerdown', e => {
  eatClick = 0; lpFired = 0; // 새로 누르기 시작하면 이전 꾹 누르기 처리는 끝
  const c = e.target.closest('.check[data-a=toggle]'); if (!c) return;
  clearTimeout(lp?.t);
  lp = { el: c, x: e.clientX, y: e.clientY, t: setTimeout(() => { lpFired = Date.now(); A.markFail(c); lp = null; }, 480) };
});
document.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.t); lp = null; } });
['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => {
  if (lp) { clearTimeout(lp.t); lp = null; }
  if (lpFired && Date.now() - lpFired < 3000) { eatClick = Date.now(); lpFired = 0; }
}));
// 꾹 누른 손을 뗄 때 따라오는 클릭 한 번만 무시
document.addEventListener('click', e => {
  if (eatClick && Date.now() - eatClick < 400 && e.target.closest('.check')) { e.stopPropagation(); e.preventDefault(); }
  eatClick = 0;
}, true);
document.addEventListener('contextmenu', e => {
  const c = e.target.closest('.check[data-a=toggle]'); if (!c) return;
  e.preventDefault();
  if (lp) { clearTimeout(lp.t); lp = null; lpFired = Date.now(); A.markFail(c); return; } // 안드로이드 등: 꾹 누르기 중 메뉴 이벤트
  if (lpFired && Date.now() - lpFired < 1500) return; // 꾹 누르기로 이미 처리됨
  A.markFail(c);
});

// ===== 끌어서 순서 바꾸기 (≡ 손잡이) =====
let drag = null;
// 같은 목록 안에서 옮길 땐 끌고 있는 칸은 그대로 두고 주변 칸을 옮김 (손가락 추적이 끊기지 않게)
function shiftTo(t, dir) {
  const box = t.parentElement, kids = [...box.children], a = kids.indexOf(drag.item), b = kids.indexOf(t);
  if (dir > 0 && b > a) { for (let i = a + 1; i <= b; i++) drag.item.before(kids[i]); }
  else if (dir < 0 && b < a) { for (let i = a - 1; i >= b; i--) drag.item.after(kids[i]); }
  else return;
  drag.moved = true;
}
function dragMove(dir) {
  if (!dir) return;
  const r = drag.item.getBoundingClientRect();
  const el = document.elementFromPoint(r.left + r.width / 2, drag.y);
  if (!el) return;
  if (drag.grp) {
    const t = el.closest('.grp');
    if (t && t !== drag.item && t.parentElement === drag.box) shiftTo(t, dir);
    return;
  }
  const t = el.closest('.drow');
  if (t === drag.item) return;
  const okList = l => l === drag.item.parentElement || (drag.root && l?.dataset.box === 'items' && l.closest('.grps') === drag.root && l.closest('.grp')?.dataset.cat !== OTHER_CAT.id);
  if (t) {
    if (t.parentElement === drag.item.parentElement) shiftTo(t, dir);
    else if (okList(t.parentElement)) { dir > 0 ? t.before(drag.item) : t.after(drag.item); drag.moved = true; }
    return;
  }
  // 다른 카테고리 제목/빈 곳 위로 오면 그 카테고리로
  const g = drag.root && el.closest('.grp');
  const list = g && g.querySelector('[data-box=items]');
  if (list && list !== drag.item.parentElement && okList(list)) { dir > 0 ? list.prepend(drag.item) : list.append(drag.item); drag.moved = true; }
}
function dragLoop() {
  if (!drag) return;
  const edge = 70, h = innerHeight;
  const scroller = drag.box.closest('.sheet') ;
  let dy = 0;
  if (drag.y < edge) dy = -Math.ceil((edge - drag.y) / 6);
  else if (drag.y > h - edge - 60) dy = Math.ceil((drag.y - (h - edge - 60)) / 6);
  if (dy) { if (scroller) scroller.scrollTop += dy; else scrollBy(0, dy); dragMove(Math.sign(dy)); }
  requestAnimationFrame(dragLoop);
}
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-drag]'); if (!g || drag) return;
  const grp = g.dataset.drag === 'grp';
  const item = g.closest(grp ? '.grp' : '.drow'); if (!item) return;
  e.preventDefault();
  const box = item.parentElement;
  drag = { item, grp, box, from: box, root: !grp && box.dataset.box === 'items' ? box.closest('.grps') : null, x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId };
  try { g.setPointerCapture(e.pointerId); } catch { }
  document.body.classList.add('dragging', grp ? 'drag-grp' : 'drag-row');
  item.classList.add('lifted');
  if (navigator.vibrate) navigator.vibrate(8);
  requestAnimationFrame(dragLoop);
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  e.preventDefault();
  const dir = Math.sign(e.clientY - drag.y);
  drag.x = e.clientX; drag.y = e.clientY; dragMove(dir);
}, { passive: false });
const dragEnd = e => {
  if (!drag || (e && e.pointerId !== drag.pid)) return;
  const d = drag; drag = null;
  document.body.classList.remove('dragging', 'drag-grp', 'drag-row');
  d.item.classList.remove('lifted');
  if (d.moved) commitOrder(d);
};
document.addEventListener('pointerup', dragEnd);
document.addEventListener('pointercancel', dragEnd);
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });

function commitOrder(d) {
  const kind = d.grp ? 'cats' : d.box.dataset.box;
  const onDay = S.tab === 'today' && kind !== 'catlist' && kind !== 'metriclist';
  const dayOnly = onDay && S.settings.orderScope === 'day';
  const dd = onDay ? dayData(S.date) : {};
  if (kind === 'cats' && dayOnly) {
    M.setDay(S.date, ['catOrder'], [...d.box.children].map(x => x.dataset.cat).filter(Boolean));
    render(); return;
  }
  const to = d.item.parentElement;
  if (kind === 'items' && to !== d.box) {
    // 다른 카테고리로 옮김 → 카테고리 변경
    const cat = to.closest('.grp')?.dataset.cat, id = d.item.dataset.id;
    if (cat && cat !== OTHER_CAT.id) {
      if (d.item.dataset.kind === 'routine') { const r = S.routines[id]; if (r) { S.routines[id] = { ...r, cat }; backend.set('routines', null, [id, 'cat'], cat); } }
      else { const t = findTodo(id); if (t) { t.cat = cat; M.patch('todos', t, 'cat', cat); } }
    }
  }
  const boxes = kind === 'items' && to !== d.box ? [d.box, to] : [d.box];
  if (kind === 'items' && dayOnly) {
    boxes.forEach(bx => [...bx.querySelectorAll('.drow')].forEach((el, i) => {
      const k = `${el.dataset.kind}_${el.dataset.id}`;
      if (dd.itemOrder?.[k] !== i) M.setDay(S.date, ['itemOrder', k], i);
    }));
    render(); return;
  }
  // '모든 날'로 바꾸면 이 날의 따로 정한 순서는 지워서 바로 보이게
  if (onDay && kind === 'cats' && dd.catOrder) M.setDay(S.date, ['catOrder'], DEL);
  if (onDay && kind === 'items' && dd.itemOrder) boxes.forEach(bx => [...bx.querySelectorAll('.drow')].forEach(el => {
    const k = `${el.dataset.kind}_${el.dataset.id}`; if (k in dd.itemOrder) M.setDay(S.date, ['itemOrder', k], DEL);
  }));
  if (kind === 'cats' || kind === 'catlist') {
    const shown = [...d.box.children].map(x => d.grp ? x.dataset.cat : x.dataset.id).filter(id => id && id !== OTHER_CAT.id);
    const cats = getCats(), set = new Set(shown), q = [...shown];
    saveCats(cats.map(c => { if (!set.has(c.id)) return c; const id = q.shift(); return cats.find(x => x.id === id); }));
    if ($('#catList') && kind === 'cats') $('#catList').outerHTML = catList();
    return;
  }
  if (kind === 'metriclist') {
    const ms = getMetrics(), ids = [...d.box.children].map(x => x.dataset.id);
    saveMetrics(ids.map(id => ms.find(m => m.id === id)).filter(Boolean));
    return;
  }
  // 항목: 이 목록 순서대로 0,1,2… 번호를 다시 매김 (바뀐 것만 저장)
  boxes.forEach(bx => [...bx.querySelectorAll('.drow')].forEach((el, i) => {
    const id = el.dataset.id;
    if (el.dataset.kind === 'routine') {
      const r = S.routines[id];
      if (r && r.order !== i) { S.routines[id] = { ...r, order: i }; backend.set('routines', null, [id, 'order'], i); }
    } else {
      const t = findTodo(id);
      if (t && t.order !== i) { t.order = i; M.patch('todos', t, 'order', i); }
    }
  }));
  render();
}

// 현재 시각 갱신 (하루 탭, 오늘일 때)
setInterval(() => {
  if (S.screen !== 'app' || S.tab !== 'today' || $('#sheet-root').classList.contains('open')) return;
  if (S.date === todayStr()) render();
}, 30000);

// 입력창에서 엔터 = 저장 (한글 조합 중엔 무시)
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const el = e.target;
  if (!el.closest || !el.closest('#sheet-root form') || el.tagName === 'TEXTAREA') return;
  const save = document.querySelector('#sheet-root .sheet-head .textbtn');
  if (save) { e.preventDefault(); save.click(); }
});

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
}

// ===== 시작 =====
function startApp() {
  S.screen = 'app';
  backend.watchRoutines(r => { S.routines = r || {}; S.ready = true; scheduleRender(); });
  backend.watchSettings(st => {
    S.settings = st || {};
    if (S.settings.theme) applyTheme(S.settings.theme);
    if ($('#themeGrid')) $('#themeGrid').outerHTML = themeGrid();
    if ($('#catList')) $('#catList').outerHTML = catList();
    if ($('#metricList')) $('#metricList').outerHTML = metricList();
    scheduleRender();
  });
  render();
}

async function boot() {
  const cfg = window.FIREBASE_CONFIG;
  render();
  if (!cfg || !cfg.apiKey) {
    S.mode = 'local';
    backend = localBackend();
    startApp();
    return;
  }
  S.mode = 'cloud';
  try {
    backend = await cloudBackend(cfg);
  } catch (e) {
    S.screen = 'error';
    S.authErr = '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 열어주세요.';
    render();
    return;
  }
  let started = false;
  backend.authMod.onAuthStateChanged(backend.auth, user => {
    if (user) {
      if (started) return;
      started = true;
      S.user = { email: user.email };
      backend.setUser(user.uid);
      startApp();
    } else {
      if (started) { location.reload(); return; }
      S.screen = 'login';
      render();
    }
  });
}
boot();
