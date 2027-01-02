import * as ML from './vendor/maplibre-gl.mjs';

const V = 'a7829c59';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* the colours of the map, by day and by night; C = the ones in use. Everything else on the page has its two sets in app.css. c = which of its two colours a land shows */
const DAY = { ink: '#26221d', today: '#2f649f', paper: '#fffdf8', sea: '#c4dce0', land: '#f5f0e5', red: '#b5402a', brown: '#7f563c', water: '#3b7c89', near: '#756c5d', asked: '#8c3a22', big: '#5f83ab', dot: '#4a4038', hill: '#8d7158', on: '#fff', tag: '#fff', haze: '255,253,248', wet: 'rgba(213,230,233,.9)', shoal: ['#d0e4e7', '#dcebed'], river: '#a3c9d1', shore: '#86abb3', coast: '#86a7ae', border: '#9db0c4', city: '#efe0c6', temple: '#dfc79c', brook: '#93bfc8', old: '#5f83ab', wall: '#a07a50', relief: 1, c: 'c' };
const NIGHT = { ink: '#f2ecdf', today: '#8fbdf0', paper: '#12191d', sea: '#14222a', land: '#2b2f31', red: '#f0836f', brown: '#dcb08a', water: '#86c3d0', near: '#a69d8d', asked: '#f5a189', big: '#83a3c9', dot: '#d9cfbd', hill: '#c8a585', on: '#10181c', tag: '#1b2429', haze: '17,23,27', wet: 'rgba(22,37,46,.9)', shoal: ['#1a2d37', '#21363f'], river: '#3d6675', shore: '#45707e', coast: '#4b7380', border: '#66788c', city: '#4b4230', temple: '#6b5a36', brook: '#3d6675', old: '#7fa3cc', wall: '#c9a273', relief: .5, c: 'n' };
let night = document.documentElement.classList.contains('night'), C, INK, TODAY, PAPER, SEA, LAND, RED, BROWN, WATER;
const dress = on => { night = on; C = on ? NIGHT : DAY; ({ ink: INK, today: TODAY, paper: PAPER, sea: SEA, land: LAND, red: RED, brown: BROWN, water: WATER } = C); }; dress(night);
/** the colours of the ways, as they shine at night */
const GLOW = { '#b3261a': '#f0836f', '#1f5fa8': '#7fb2ee', '#2b7a45': '#7cc793', '#7a3f98': '#c79be0', '#8a5a17': '#dba85c', '#6a4c93': '#b9a0e6', '#a8501c': '#eb9a62', '#1c6e7d': '#69bccb', '#1c5563': '#7fc1cf' }, hueOf = c => night ? GLOW[c] || mix(c, '#ffffff', .42) : c;
/** the colour of a way in a card, for both: app.css takes the one that is needed */
const two = (c, k = 'c') => `--${k}:${c};--${k}n:${GLOW[c] || mix(c, '#ffffff', .42)}`;
const SERIF = '"BM Serif","Noto Serif TC","Source Han Serif TC","Songti TC",PMingLiU,serif';
const SANS = '-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif';
const wide = matchMedia('(min-width:860px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
/** the text of the Bible: the passage that is open {b, c, l, t}, and whether it is in sight; side() = how much of the map lies under it on a computer */
const read = $('#read'); let rd = null, rdOn = false; const side = () => rdOn && wide.matches && !F.on ? read.offsetWidth + 16 : 0;
/** the text as a window of its own on a computer: pulled out of its place at the right, {on, x, y, w, h}; win() = where it covers the map now */
const F = (() => { try { return { on: 0, ...JSON.parse(localStorage.getItem('bible-map-text-window') || '{}') }; } catch { return { on: 0 }; } })(); const win = () => { if (!rdOn || !F.on || !wide.matches) return null; const r = read.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
/** on a phone: how high the text stands; and how much of the lower part of the map is covered, by the text or else by the card */
let rdH = 0; const lap = () => wide.matches ? 0 : rdOn ? rdH : sheet.hidden ? 0 : sheet.offsetHeight;
ML.setWorkerUrl(new URL('./vendor/maplibre-gl-worker.mjs', import.meta.url).href);

const fail = t => { const l = $('#load'); if (l) l.innerHTML = `<p class="fail">${t}</p>`; };
const slow = setTimeout(() => fail('地圖還沒有準備好。<br>請再等一下，或重新打開一次。<br>還是不行的話，換新版的 Safari 或 Chrome。'), 30000);

/* ------------------------------------------------------------------ data */
const grab = (f, as = 'json') => fetch(`${f}?v=${V}`).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r[as](); });
const [base, db, py] = await Promise.all([grab('data/base.json'), grab('data/db.json'), grab('data/py.json')]).catch(e => {
  clearTimeout(slow); fail('地圖沒有下載完成。<br>請檢查網路，再重新打開一次。'); throw e;
});
const line = (r, close) => { const o = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push([x / 1e4, y / 1e4]); } if (close) o.push(o[0]); return o; };
const cache = new Map();
/** outline by name, e.g. "nt:asia" or "countries:Greece" */
function shape(ref) {
  if (!ref) return null;
  if (!cache.has(ref)) { const i = ref.indexOf(':'), p = base[ref.slice(0, i)]?.[ref.slice(i + 1)]; cache.set(ref, p ? { type: 'MultiPolygon', coordinates: p.map(q => q.map(r => line(r, true))) } : null); }
  return cache.get(ref);
}
const MX = lo => (lo + 180) / 360, MY = la => .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI);
const dist = (a, b, c, d) => { const r = Math.PI / 180, h = Math.sin((d - b) * r / 2) ** 2 + Math.cos(b * r) * Math.cos(d * r) * Math.sin((c - a) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const verses = a => { let x = 0; return a.map(d => x += d); };
const books = db.books.map(([ab, full, usfm, ch, en], i) => ({ i, ab, full, usfm, ch, en }));

const E = new Map();           // every thing that can be chosen, by "type=id"
const put = e => (E.set(e.key, e), e);
const places = db.p.map((r, i) => put({ key: 'p=' + r[0], t: 'p', id: r[0], n: r[1], v: r[2] ? r[2].split('|') : [], k: r[3], lo: r[4], la: r[5], c: r[6], te: r[7], z: r[8], sign: r[9] === '同名' ? '' : r[9], same: r[9] === '同名', today: r[10], lat: r[11], co: r[12], ev: r[13], vs: verses(r[14]), city: r[15], rank: i }));
const areas = db.a.map(r => put({ key: 'a=' + r[0], t: 'a', id: r[0], n: r[1], v: r[2] ? r[2].split('|') : [], today: r[3], note: r[4], ev: r[5], lo: r[6], la: r[7], sz: r[8], z0: r[9], z1: r[10], te: { N: 1, O: 2, B: 3 }[r[11]], poly: r[12], vs: verses(r[13]), ins: r[14], short: r[15] || r[3], en: r[16] }));
const lands = db.c.map(r => put({ key: 'c=' + r[0], t: 'c', id: r[0], n: r[1], v: [], col: r[2], reg: r[3], ev: r[4], lo: r[5], la: r[6], sz: r[7], z0: r[8], poly: r[9] ? 'countries:' + r[9] : '', ins: r[10], vs: [] }));
const towns = db.t.filter(t => !places.some(p => p.lo != null && p.n === t[0] && dist(p.lo, p.la, t[3], t[4]) < 15)).map(r => put({ key: 't=' + r[1].toLowerCase().replace(/[^a-z]+/g, '-'), t: 't', id: r[1].toLowerCase().replace(/[^a-z]+/g, '-'), n: r[0], v: [], lat: r[1], sz: r[2], lo: r[3], la: r[4], co: r[5] }));
const waters = db.w.map(r => { const p = r[3] && E.get('p=' + r[3]); return p ? Object.assign(p, { wkey: r[0], sea: r[4], sg: r[2] }) : put({ key: 'w=' + r[0], t: 'w', id: r[0], n: r[1], v: [], sg: r[2], sea: r[4], lo: r[4][0][0], la: r[4][0][1], vs: [] }); });
const routes = db.r.map(([k, n, ref, col, about, stops, legs, g]) => ({ k, n, ref, col, about, g, stops: stops.map(([id, nm, v, tx, lo, la, note, h, td = ''], i) => { const p = id && E.get(id.includes('=') ? id : 'p=' + id); return { i, no: i + 1, p, n: nm || p.n, v, tx, note, h, td, own: lo != null, lo: lo ?? p.lo, la: la ?? p.la }; }), legs: legs.map(L => L.map(([t, c]) => ({ t, c: line(c) }))) }));
/** kilometres of a journey: measured along a line that is itself only roughly right, so never to the last kilometre */
const farText = d => d < .95 ? `${Math.max(1, Math.round(d * 10)) * 100} 公尺` : `${(d < 20 ? Math.round(d) : d < 100 ? Math.round(d / 5) * 5 : d < 1000 ? Math.round(d / 10) * 10 : Math.round(d / 100) * 100).toLocaleString('en')} 公里`;
for (const r of routes) r.km = r.legs.map((L, n) => {
  if (!L.length) return null; const c = L.flatMap(p => p.c), ts = new Set(L.map(p => p.t)), a = c[0], z = c[c.length - 1], un = ts.has('u'); let d = 0; if (un) d = dist(...a, ...z); else for (const p of L) for (let i = 1; i < p.c.length; i++) d += dist(...p.c[i - 1], ...p.c[i]);
  // once the line sets out from somewhere else than the stop before
  const q = r.stops[n], from = t => dist(t.lo, t.la, ...a), beg = from(q) > 1.5 ? r.stops.filter(t => from(t) < 1).sort((t, u) => from(t) - from(u))[0] : null;
  return { d, un, beg, sea: ts.size === 1 && ts.has('s'), some: ts.size > 1 && ts.has('s'), say: (un ? '直線約 ' : '約 ') + farText(d) };
});
/** whose ways are drawn, in the order of the Bible. All of them work in just the same way: whoever is added here gets the same buttons, cards, numbers and pictures as the others.
    ic = the sign in the search results, tone = the colours and the names of the lands behind the way, d = said above the whole way, sh = short names of the parts, for the buttons */
const TRIP = {
  AB: { who: '亞伯拉罕', also: '亞伯蘭', ic: '亞', tone: 'A', ref: '創 11–25', d: '照創世記的順序排。', sh: { ab2: '希伯崙', ab3: '獻以撒' } },
  JC: { who: '雅各', ic: '雅', tone: 'C', ref: '創 27–50', d: '照創世記的順序排。', sh: {} },
  JO: { who: '約瑟', ic: '約', tone: 'C', ref: '創 37–50；書 24', d: '照創世記的順序排。', sh: { jo2: '安葬' } },
  MS: { who: '摩西', ic: '摩', tone: 'C', ref: '出 2–申 34', d: '在埃及四十年，在米甸四十年，又帶以色列人走了四十年（徒 7:23、30、36）。過紅海的地方、西奈山在哪裡，學者有好幾種說法；這裡畫的是比較多人接受的走法。', sh: {} },
  JS: { who: '約書亞', ic: '書', tone: 'C', ref: '書 1–24', d: '照約書亞記的順序排；跟著摩西的時候，請看摩西的路線。', sh: { js2: '南方', js3: '北方', js4: '分地' } },
  SM: { who: '撒母耳', ic: '撒', tone: 'W', ref: '撒上 1–25', d: '照撒母耳記的順序排。', sh: {} },
  SA: { who: '掃羅', ic: '掃', tone: 'W', ref: '撒上 9–31', d: '照撒母耳記的順序排。', sh: { sa2: '失去王位' } },
  DA: { who: '大衛', ic: '大', tone: 'W', ref: '撒上 16–王上 2', d: '照撒母耳記的順序排。', sh: { da5: '押沙龍造反' } },
  SO: { who: '所羅門', ic: '所', tone: 'W', ref: '王上 1–11', d: '所羅門很少出遠門，所以也畫了蓋聖殿的木料、到俄斐的船隊，和示巴女王來的路。', sh: { so2: '木料', so3: '船隊', so4: '示巴女王' } },
  EL: { who: '以利亞', ic: '利', tone: 'K', ref: '王上 17–王下 2', d: '照列王紀的順序排。', sh: { el1: '迦密山', el3: '升天' } },
  ES: { who: '以利沙', ic: '沙', tone: 'K', ref: '王上 19–王下 8', d: '照列王紀的順序排。', sh: {} },
  DN: { who: '但以理', ic: '但', tone: 'W', ref: '但 1–12', d: '照時間先後排。', sh: { dn1: '巴比倫', dn2: '瑪代、波斯' } },
  J: { who: '耶穌', ic: '耶', tone: 'J', ref: '福音書、徒 1', d: '四本福音書寫的事和先後不完全一樣，這裡把四本合起來排；地點或先後不確定的，卡片上會寫。', sh: { j1: '出生', j3: '加利利' } },
  PE: { who: '彼得', also: '磯法', ic: '彼', tone: 'P', ref: '福音書、使徒行傳', d: '', sh: {} },
  P: { who: '保羅', ic: '保', tone: 'N', ref: '徒 13–28', d: '照使徒行傳的順序排，從第一次出去傳福音開始。', sh: {} }
};
const WAYS = Object.keys(TRIP), ofGroup = g => routes.filter(r => r.g === g), partsOf = g => ofGroup(g).map(r => r.k); for (const g of WAYS) TRIP[g].n = TRIP[g].who + '的路線';
const shortOf = r => TRIP[r.g].sh[r.k] || r.n;
/** the way that leads to a stop: where it comes from, its line and its length */
function wayTo(r, i) { const k = i ? r.km[i - 1] : null; return k ? { ...k, r, i, from: k.beg || r.stops[i - 1], L: r.legs[i - 1] } : null; }
/** how long a whole part is */
const gaps = r => r.legs.filter((L, i) => !L.length && dist(r.stops[i].lo, r.stops[i].la, r.stops[i + 1].lo, r.stops[i + 1].la) > 1.5).length; // from one place to another, and nothing drawn
const sumText = r => { if (r.k === 'ms5') return '聖經沒有寫在曠野一共走了多少公里'; if (gaps(r) > 1) return ''; const d = r.km.reduce((a, k) => a + (k ? k.d : 0), 0); return d ? `${gaps(r) ? '畫線的路一共' : '這一段一共'}約 <b>${farText(d)}</b>` : ''; };
/** what somebody did at this place: a stop that only says where a part sets out from has no title, and is left out */
const wasAt = (g, e) => ofGroup(g).flatMap(r => r.stops.filter(t => t.h && t.p && (t.p === e || t.p === e.a || t.p === e.c)).map(t => [r, t]));
/** the places to name first when there is little room */
const IMP = {
  'ur-1': 9, haran: 9, shechem: 8, 'bethel-1': 8, 'beersheba-1': 8, 'mount-moriah': 9, mamre: 7, gerar: 5, dan: 7, hobah: 4, 'valley-of-shaveh': 4, machpelah: 7, 'mizpah-4': 4, penuel: 7, 'succoth-1': 4, ephrath: 6, dothan: 6, atad: 4, gos: 8,
  egy: 7, mid: 8, 'mount-horeb': 9, rameses: 7, 'succoth-2': 3, etham: 2, 'pi-hahiroth': 3, 'red-sea-1': 8, marah: 5, elim: 5, sin: 4, dophkah: 1, rephidim: 6, 'mount-sinai': 9, 'kibroth-hattaavah': 3, hazeroth: 3, 'kadesh-barnea': 9, paran: 6, 'ezion-geber': 7, 'mount-hor-1': 5, punon: 4, elath: 4, 'iye-abarim': 3, arnon: 4, jahaz: 4, 'edrei-1': 5, 'moab-2': 7, 'mount-nebo': 8,
  shittim: 5, jordan: 6, 'jericho-1': 9, 'ai-1': 6, 'mount-ebal': 5, 'beth-horon': 5, makkedah: 5, 'libnah-1': 3, lachish: 5, eglon: 3, 'debir-1': 3, 'waters-of-merom': 5, 'hazor-1': 6, shiloh: 7, 'timnath-heres': 5, 'ramah-1': 7, zuph: 2, 'ebenezer-2': 4, tishbe: 5, cherith: 6, zarephath: 7, 'mount-carmel': 9, 'jezreel-2': 6, 'abel-meholah': 5, 'samaria-1': 8, 'gilgal-2': 5, shunem: 6, damascus: 7,
  jerusalem: 9, 'babylon-1': 9, 'bethlehem-1': 8, hebron: 8, 'mount-gilboa': 8, 'gibeah-1': 7, 'valley-of-elah': 7, engedi: 7, susa: 7, 'mount-lebanon': 7, 'gath-1': 6, ziklag: 6, adullam: 6, mahanaim: 6, gibeon: 6, joppa: 6, 'hamath-zobah': 6, 'gilgal-1': 5, 'jabesh-gilead': 5, 'en-dor': 5, 'rabbah-1': 5, michmash: 5, 'mizpeh-3': 5, 'aphek-2': 5, 'kiriath-jearim': 4, keilah: 4, 'carmel-1': 4, 'mizpah-3': 4, 'aijalon-1': 4, 'mount-of-olives': 3,
  capernaum: 8, nazareth: 7, golgotha: 6, egypt: 6, cana: 5, 'caesarea-philippi': 6, sychar: 4, 'bethany-2': 5, 'bethany-1': 3, 'bethsaida-1': 4, nain: 3, gergesa: 3, 'sea-of-galilee': 7, lod: 6, caesarea: 8,
  'antioch-1': 9, rome: 9, ephesus: 9, corinth: 8, philippi: 8, athens: 8, thessalonica: 7, malta: 7, troas: 7, 'antioch-2': 6, lystra: 5, iconium: 5, derbe: 4, perga: 4, paphos: 5, salamis: 4, attalia: 3, seleucia: 2, berea: 5, miletus: 6, tyre: 4, sidon: 4, 'rhodes-1': 4, 'fair-havens': 5, myra: 4, patara: 3, ptolemais: 3, syracuse: 4, puteoli: 4, rhegium: 3, mac: 5, gre: 4, gal: 4, phr: 3, cil: 4, mys: 3, neapolis: 3, assos: 2, cauda: 2, antipatris: 2
};
const camps = db.camps.map(([id, n]) => { const p = E.get('p=' + id); return { p, n: n || p.n }; });
// a land that is the same as one of today's countries shares one card with it
for (const a of areas) if (a.poly.startsWith('countries:')) { const c = lands.find(c => c.poly === a.poly); if (c) { c.a = a; a.c = c; } }
/** people: who they were, and the places that belong to them. They only come onto the map when somebody asks for one */
const KINDP = { 家: '家鄉', 住: '住過', 事: '大事', 終: '過世', 葬: '安葬' }, KORD = '家住終葬事';
const people = (() => {
  const n = new Map(), P = db.m.map(([id, show, v, who, ref, rows, , way], i) => {
    const c = (n.get(id) || 0) + 1; n.set(id, c); const alt = v ? v.split('|') : [];
    return put({ key: `m=${id}${c > 1 ? '.' + c : ''}`, t: 'm', id, n: show || id, v: alt.filter(x => x[0] !== '~'), alt: alt.map(x => x.replace('~', '')), who, ref, way, i, rows: rows.map(([k, p, r, tx, lo, la], j) => { const e = p ? E.get(p) : null; return { j, k: k[0], w: k.split(':')[1] || KINDP[k[0]], e: e?.c?.t === 'c' ? e.c : e, ref: r, tx, lo, la }; }) });
  });
  P.forEach((p, i) => p.rel = db.m[i][6].map(([j, w]) => [P[j], w])); return P;
})();
/** one spot of a sea or a river in somebody's story: only on the map while that person is on the card */
const spots = new Map(); for (const p of people) for (const r of p.rows) if (r.lo != null) { const k = `x=${r.lo},${r.la}`; if (!spots.has(k)) spots.set(k, { key: k, t: 'p', k: 'c', id: '', n: r.e.n, v: [], lo: r.lo, la: r.la, c: 3, te: 3, rank: 300, z: 99, sign: '', today: '', co: '', ev: [], vs: [], of: r.e }); r.at = spots.get(k); }
const peopleAt = new Map(); for (const p of people) for (const r of p.rows) if (r.e) { if (!peopleAt.has(r.e)) peopleAt.set(r.e, new Map()); const m = peopleAt.get(r.e); m.has(p) ? m.get(p).push(r) : m.set(p, [r]); }
const ONLY_OLD = new Set(['isr', 'jda', 'can', 'riv', 'shi', 'chal', 'mes', ...areas.filter(a => /^t\d/.test(a.id)).map(a => a.id)]);
const JER = E.get('p=jerusalem');

// chapter -> [[verse, thing], ...]
const byChapter = new Map();
for (const e of [...places, ...areas]) if (e.key !== 'p=gerasa') /* the text says: the land of the Gerasenes, and that has a place of its own */ for (const v of e.vs || []) { const c = Math.floor(v / 1000); if (!byChapter.has(c)) byChapter.set(c, []); byChapter.get(c).push([v % 1000, e.c?.t === 'c' ? e.c : e]); }
const weight = e => e.t === 'c' ? 0 : e.t === 'a' ? 20 - e.sz : 30 + e.rank;
for (const l of byChapter.values()) l.sort((a, b) => a[0] - b[0] || weight(a[1]) - weight(b[1]));
/** every place of a whole book, the ones named most often first: {e, n: how many verses, ch: in which chapters} */
const whole = new Map(); function inBook(b) {
  if (whole.has(b)) return whole.get(b); const m = new Map(); for (let c = 1; c <= books[b].ch; c++) { const seen = new Set(); for (const [v, e] of byChapter.get(b * 1000 + c) || []) { if (!m.has(e)) m.set(e, { e, n: 0, ch: [] }); const x = m.get(e), k = v + e.key; if (!seen.has(k)) { seen.add(k); x.n++; } if (x.ch[x.ch.length - 1] !== c) x.ch.push(c); } }
  const l = [...m.values()].sort((a, b) => b.n - a.n || weight(a.e) - weight(b.e)); whole.set(b, l); return l;
}
/** the books in the order of the Bible, in their kinds: [name, first, last] */
const KINDS = { O: [['律法書', 0, 4], ['歷史書', 5, 16], ['詩歌、智慧書', 17, 21], ['大先知書', 22, 26], ['小先知書', 27, 38]], N: [['福音書、使徒行傳', 39, 43], ['保羅書信', 44, 56], ['其他書信、啟示錄', 57, 65]] };
const half = b => b < 39 ? 'O' : 'N', HALF = { O: '舊約', N: '新約' }, unit = b => b === 18 ? '篇' : '章';

/* ------------------------------------------------------------------ the map */
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const feat = (geometry, properties = {}) => ({ type: 'Feature', geometry, properties });
const fc = features => ({ type: 'FeatureCollection', features });
/** the same colour, but quiet: less strong, then mixed with the colour of the land */
const soft = (c, t = .3) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), y = .3 * r + .59 * g + .11 * b, q = v => Math.round(Math.min(255, (v * .74 + y * .26) * .55 + 255 * .45 - 14)).toString(16).padStart(2, '0');
  return mix('#' + q(r) + q(g) + q(b), DAY.land, Math.min(.8, t + .12));
};
/** and the same colour at night: a little of it on dark land */
const dusk = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), y = .3 * v[0] + .59 * v[1] + .11 * v[2]; return mix(NIGHT.land, '#' + v.map(a => Math.round(Math.max(0, Math.min(255, y + (a - y) * 3.6 - 10))).toString(16).padStart(2, '0')).join(''), .24); };
const NTC = { asia: '#f2b183', gal: '#c9d67f', bith: '#b9b5e3', pont: '#d9b6dc', capp: '#ecd37a', lyc: '#f1c4b4', pam: '#f0a9b0', cil: '#a5d6ae', syr: '#f3c46f', jud: '#dcd98c', cyp: '#eab38f', cre: '#d9c06a', mac: '#a9d08d', ach: '#f6dc86' };
const DIC = { gal: '#bcd98c', sam: '#f6d784', jud: '#f2ab86', dec: '#c7bbe6', per: '#9fd3b8', phi: '#ecc3dc', pho: '#dccf98', idu: '#e3c39c' };
const OTC = { egy: '#f3d06a', cus: '#d9b27a', mid: '#e6bd95', arm: '#f0b98f', pad: '#d8c4e6', ass: '#ee9a7c', bab: '#a9b0e4', ela: '#f3b6c2', med: '#8fd0b4', per: '#a9d57f', arr: '#c9c2a0' };
const TRC = { 猶大: '#dd9468', 便雅憫: '#a68bc9', 但: '#8ccbd0', 以法蓮: '#78a85c', 瑪拿西: '#c6d684', 以薩迦: '#ecc458', 西布倫: '#df7f73', 亞設: '#cf9cc2', 拿弗他利: '#93b7e0', 流便: '#aebccb', 迦得: '#e6b893', 瑪拿西東: '#c6d684', 西緬: '#f2cf8f' };
const tint = (ref, c, f = 0) => feat(shape(ref), { c, n: dusk(c), f });
const src = data => ({ type: 'geojson', data, maxzoom: 10, tolerance: .3, buffer: 128 });
/** the lands of the Old Testament behind somebody's way: those that were there already in his time; home = Canaan, one kingdom or two */
const old_ = (more, home) => { const m = new Set(('egy arm pad ass bab ela arr ' + more).split(' ')); return src(fc([...Object.entries(OTC).filter(([k]) => m.has(k)).map(([k, c]) => tint('ot:' + k, soft(c, .12))), ...(home === 'can' ? [tint('kn:can', soft('#cfdc7c', .1))] : [tint('kn:one', soft('#cfdc7c', .1)), home === 'two' && tint('kn:jda', soft('#e9a97d', .12))]), m.has('pho') && tint('dist:pho', soft(DIC.pho, .12)), m.has('amm') && tint('g:Ammon', soft('#cdb7dc', .15)), m.has('moa') && tint('g:Moab 1', soft('#e6cf7f', .15)), m.has('edo') && tint('g:Edom', soft('#dba886', .15)), tint('t:PHI', soft('#d9a3a0', .15)), m.has('she') && tint('g:Sheba 1', soft('#cdb7dc', .15))].filter(f => f?.geometry))); };
const TINTS = ['all', 'N', 'O', 'J', 'W', 'A', 'C', 'K', 'P'];
const ew = (w, k = 1) => ['interpolate', ['exponential', 1.25], ['zoom'], 3, w * .3 * k, 5, w * .55 * k, 7, w * .95 * k, 10, w * 1.5 * k];
const RIVER = { nile: ['Nile', 'El Bahr el Abyad', 'Damietta Branch', 'Rosetta Branch'], euph: ['Euphrates', 'Firat', 'Al Furat', 'Shatt al Arab', 'Shatt al Hillah'], tigr: ['Tigris', 'Dicle', 'Shatt al Arab'], jord: ['jordan'], jabb: ['jabbok'], arno: ['arnon'], kish: ['kishon'] };
const LAKE = { salt: 'salt', galil: 'galilee' };
const rows = [[34, 26], [13, 9]]; // the sea gets a little lighter towards the coast
const cross = (a, b) => ['interpolate', ['linear'], ['zoom'], 7, ['case', ['==', ['get', 'f'], 1], a, 1], 7.5, ['case', ['==', ['get', 'f'], 1], b, 1]];
const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; }, near0 = k => ['interpolate', ['linear'], ['zoom'], 11.9, 0, 12.6, k];
const style = {
  version: 8,
  sources: {
    land: src(feat({ type: 'MultiPolygon', coordinates: base.land.map(p => p.map(r => line(r, true))) })),
    all: src(fc(lands.filter(c => c.poly && c.col).map(c => tint(c.poly, soft(c.col, .34))))),
    N: src(fc([...Object.entries(NTC).map(([k, c]) => tint('nt:' + k, soft(c, .12), k === 'jud' ? 1 : 0)), ...Object.entries(DIC).map(([k, c]) => tint('dist:' + k, soft(c, .12), 2))])),
    O: src(fc([...Object.entries(OTC).map(([k, c]) => tint('ot:' + k, soft(c, .12))), tint('kn:isr', soft('#cfdc7c', .1), 1), tint('kn:jda', soft('#e9a97d', .12), 1), ...Object.entries(TRC).map(([k, c]) => tint('tr:' + k, soft(c, .2), 2)), tint('g:Ammon', soft('#e8c08f', .15)), tint('g:Moab 1', soft('#e6cf7f', .15)), tint('g:Edom', soft('#dba886', .15)), tint('t:PHI', soft('#d9a3a0', .15)), tint('g:Sheba 1', soft('#cdb7dc', .15))].filter(f => f.geometry))),
    W: old_('mid cus edo moa amm pho she med per', 'one'), // one colour for the whole people: most of this was before the kingdom broke in two
    A: old_('', 'can'), C: old_('mid edo moa amm', 'can'), K: old_('mid cus edo moa amm pho she med per', 'two'), // Abraham; from Jacob to Joshua, Moses too; Elijah and Elisha
    P: src(fc([tint('nt:syr', soft(NTC.syr, .12)), ...Object.entries(DIC).map(([k, c]) => tint('dist:' + k, soft(c, .12)))])), // Peter
    J: src(fc([tint('ot:egy', soft(OTC.egy, .12)), ...Object.entries(DIC).map(([k, c]) => tint('dist:' + k, soft(c, .12)))])),
    lakes: src(fc(base.lakes.map(([n, p]) => feat({ type: 'MultiPolygon', coordinates: p.map(q => q.map(r => line(r, true))) }, { n })))),
    rivers: src(fc(base.rivers.map(([n, s, l]) => feat({ type: 'MultiLineString', coordinates: l.map(r => line(r)) }, { n, s })))),
    borders: src(feat({ type: 'MultiLineString', coordinates: base.borders.map(r => line(r)) })),
    soft: src(feat({ type: 'MultiLineString', coordinates: base.soft.map(r => line(r)) })),
    sel: { type: 'geojson', data: fc([]), maxzoom: 10, tolerance: .3 },
    jer: { type: 'geojson', maxzoom: 15, tolerance: .1, data: fc([...['city', 'temple'].map(k => feat({ type: 'Polygon', coordinates: [pairs(db.city[k])] }, { k })), ...['temple', 'old', 'wall1', 'wall2', 'kidron'].map(k => feat({ type: 'LineString', coordinates: pairs(db.city[k]) }, { k }))]) },
    glow: { type: 'geojson', data: fc([]), maxzoom: 10, tolerance: .3 }, hov: { type: 'geojson', data: fc([]), maxzoom: 10, tolerance: .3 },
    way: { type: 'geojson', data: fc([]), maxzoom: 14, tolerance: .2 }
  }
};
/** everything that is drawn, from the bottom to the top, in the colours in use */
const layers = () => [
  { id: 'sea', type: 'background', paint: { 'background-color': SEA } },
  ...rows.map(([w, z], i) => ({ id: 'row' + i, type: 'line', source: 'land', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': C.shoal[i], 'line-width': ew(w), 'line-blur': ew(z) } })),
  { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': LAND, 'fill-antialias': false } },
  ...TINTS.map(m => ({ id: 'tint-' + m, type: 'fill', source: m, filter: ['!=', ['get', 'f'], 2], layout: { visibility: m === 'all' ? 'visible' : 'none' }, paint: { 'fill-color': ['get', C.c], 'fill-opacity': cross(1, m === 'N' || m === 'O' ? 0 : 1), 'fill-antialias': true } })),
  ...['N', 'O'].map(m => ({ id: 'tint2-' + m, type: 'fill', source: m, minzoom: 7, filter: ['==', ['get', 'f'], 2], layout: { visibility: 'none' }, paint: { 'fill-color': ['get', C.c], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 7.5, 1] } })),
  { id: 'rivers', type: 'line', source: 'rivers', filter: ['<=', ['get', 's'], ['step', ['zoom'], 3, 5, 5, 6.5, 9]], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': C.river, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, ['case', ['<=', ['get', 's'], 3], .8, .3], 7, ['case', ['<=', ['get', 's'], 3], 2, 1], 11, ['case', ['<=', ['get', 's'], 3], 4, 2.4]] } },
  { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': SEA } },
  { id: 'lakeline', type: 'line', source: 'lakes', paint: { 'line-color': C.shore, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, .4, 8, .9, 11, 1.3] } },
  { id: 'sel-fill', type: 'fill', source: 'sel', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': RED, 'fill-opacity': ['case', ['has', 'many'], .11, ['has', 'small'], .24, .12] } },
  { id: 'border', type: 'line', source: 'borders', layout: { 'line-join': 'round' }, paint: { 'line-color': C.border, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10.2, 1, 11.4, 0], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, .7, 6, 1.2, 10, 1.9], 'line-dasharray': [4, 2.6] } }, // drawn for a map of countries: too rough for a city
  { id: 'soft', type: 'line', source: 'soft', minzoom: 7, paint: { 'line-color': C.border, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10.2, .8, 11.4, 0], 'line-width': 1.1, 'line-dasharray': [1.5, 2.4] } },
  { id: 'coast', type: 'line', source: 'land', layout: { 'line-join': 'round' }, paint: { 'line-color': C.coast, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, .45, 6, .85, 9, 1.3, 12, 1.8] } },
  { id: 'jer-city', type: 'fill', source: 'jer', minzoom: 11.9, filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'k'], 'city']], layout: { visibility: 'none' }, paint: { 'fill-color': C.city, 'fill-opacity': near0(.95) } },
  { id: 'jer-temple', type: 'fill', source: 'jer', minzoom: 11.9, filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'k'], 'temple']], paint: { 'fill-color': C.temple, 'fill-opacity': near0(.9) } },
  { id: 'jer-kidron', type: 'line', source: 'jer', minzoom: 11.9, filter: ['==', ['get', 'k'], 'kidron'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': C.brook, 'line-opacity': near0(1), 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.6, 14.5, 4] } },
  { id: 'jer-old', type: 'line', source: 'jer', minzoom: 11.9, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'k'], 'old']], layout: { 'line-join': 'round' }, paint: { 'line-color': C.old, 'line-opacity': near0(.9), 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1, 14.5, 2], 'line-dasharray': [3, 2] } },
  { id: 'jer-wall', type: 'line', source: 'jer', minzoom: 11.9, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'k'], ['literal', ['wall1', 'temple']]]], layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': C.wall, 'line-opacity': near0(1), 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.4, 14.5, 3.6] } },
  { id: 'jer-wall2', type: 'line', source: 'jer', minzoom: 11.9, filter: ['==', ['get', 'k'], 'wall2'], layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': C.wall, 'line-opacity': near0(1), 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.4, 14.5, 3.6], 'line-dasharray': [.01, 2] } },
  { id: 'veil', type: 'background', paint: { 'background-color': PAPER, 'background-opacity': 0, 'background-opacity-transition': { duration: 260 } } },
  { id: 'glow-fill', type: 'fill', source: 'glow', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['case', ['has', 'soft'], 'rgba(245,138,42,.3)', '#f58a2a'], 'fill-opacity': 0, 'fill-opacity-transition': { duration: 0 } } },
  { id: 'glow-line', type: 'line', source: 'glow', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['case', ['has', 'soft'], 'rgba(223,79,34,.6)', '#df4f22'], 'line-width': ['case', ['!=', ['geometry-type'], 'Polygon'], 5, ['has', 'soft'], 1.5, 2.4], 'line-opacity': 0, 'line-opacity-transition': { duration: 0 } } },
  { id: 'hov-fill', type: 'fill', source: 'hov', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['case', ['has', 'soft'], 'rgba(245,138,42,.3)', '#f58a2a'], 'fill-opacity': .45, 'fill-opacity-transition': { duration: 0 } } },
  { id: 'hov-line', type: 'line', source: 'hov', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['case', ['has', 'soft'], 'rgba(223,79,34,.6)', '#df4f22'], 'line-width': ['case', ['!=', ['geometry-type'], 'Polygon'], 5, ['has', 'soft'], 1.5, 2.4], 'line-opacity': .95, 'line-opacity-transition': { duration: 0 } } },
  { id: 'sel-line', type: 'line', source: 'sel', filter: ['!', ['has', 'small']], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': RED, 'line-width': ['case', ['!=', ['geometry-type'], 'Polygon'], 3.4, ['has', 'many'], 1, 1.5], 'line-opacity': ['case', ['has', 'many'], .6, .85] } },
  { id: 'way0', type: 'line', source: 'way', filter: ['!=', ['get', 't'], 'u'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': PAPER, 'line-opacity': ['case', ['has', 'f'], .3, .9], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 3.6, 7, ['*', 6, ['get', 'w']]], 'line-offset': ['get', 'o'] } },
  { id: 'way', type: 'line', source: 'way', filter: ['==', ['get', 't'], 'l'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-opacity': ['case', ['has', 'f'], .2, 1], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, ['*', 1.7, ['get', 'w']], 7, ['*', 3, ['get', 'w']]], 'line-offset': ['get', 'o'] } },
  { id: 'waysea', type: 'line', source: 'way', filter: ['==', ['get', 't'], 's'], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-opacity': ['case', ['has', 'f'], .22, 1], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, ['*', 1.7, ['get', 'w']], 7, ['*', 2.8, ['get', 'w']]], 'line-dasharray': [2.6, 1.7], 'line-offset': ['get', 'o'] } }
  ,{ id: 'waydot', type: 'line', source: 'way', filter: ['==', ['get', 't'], 'u'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-opacity': ['case', ['has', 'f'], .25, 1], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, ['*', 2.2, ['get', 'w']], 7, ['*', 3.8, ['get', 'w']]], 'line-dasharray': [.01, 2], 'line-offset': ['get', 'o'] } }
];
style.layers = layers();
const HOME = wide.matches ? [[17.5, 26.6], [48.8, 42.4]] : [[21.6, 25.5], [46.2, 42.5]];
let VW = innerWidth, VH = innerHeight, cover = 0; // the size of the map, and how much of its lower part lies under the card
/** how far the map may be moved: to the edge of what is drawn, counted in the part that is not under the card */
function within(c, zoom) {
  const lim = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)), x0 = MX(-25.8), x1 = MX(87.9), y0 = MY(63.8), y1 = MY(-7.9);
  const k = Math.max(512 * 2 ** lim(+zoom || 0, 2.3, 15), VW / (x1 - x0), (VH - cover) / (y1 - y0)), x = lim(MX(c.lng), x0 + VW / 2 / k, x1 - VW / 2 / k), y = lim(MY(c.lat), y0 + VH / 2 / k, y1 - (VH / 2 - cover) / k);
  return { center: new ML.LngLat(x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI), zoom: Math.log2(k / 512) };
}
let map;
try { map = new ML.Map({ container: 'map', style, bounds: HOME, fitBoundsOptions: { padding: wide.matches ? { left: 420, top: 20, right: 20, bottom: 20 } : { top: 112, left: 4, right: 4, bottom: 10 } }, minZoom: 2.3, maxZoom: 15, transformConstrain: within, renderWorldCopies: false, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, fadeDuration: 0, canvasContextAttributes: { antialias: true } }); }
catch (e) { clearTimeout(slow); fail('這個瀏覽器畫不出地圖。<br>請換新版的 Safari 或 Chrome 再打開一次。'); throw e; }
map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation?.();
window.__map = map;
// soft mountains: a grey picture turned into light and shade
async function mountains() {
  try {
    const [b, box] = await Promise.all([grab('data/relief.webp', 'blob'), grab('data/relief.json')]), im = await createImageBitmap(b), c = document.createElement('canvas');
    c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const v = p[i] - 128, a = Math.abs(v); if (v < 0) { p[i] = 92; p[i + 1] = 78; p[i + 2] = 62; p[i + 3] = a < 7 ? 0 : a * 1.25; } else { p[i] = 255; p[i + 1] = 255; p[i + 2] = 252; p[i + 3] = a < 7 ? 0 : a * 1.1; } }
    g.putImageData(d, 0, 0); const [w, e, s, n] = box;
    map.addSource('relief', { type: 'canvas', canvas: c, animate: false, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
    map.addLayer({ id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 3, .3, 5.6, .34, 6.8, .24, 7.8, .12, 9, .05, 10, 0], 'raster-brightness-max': C.relief, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, 'rivers');
  } catch (e) { console.warn('relief', e); }
}

/* ------------------------------------------------------------------ names on the map */
const over = document.createElement('canvas'); over.className = 'names'; const cx = over.getContext('2d');
const meas = document.createElement('canvas').getContext('2d');
const onWay = () => mode === 'W'; // somebody's way is on the map
/** behind a way, by its tone: the names of the lands of that time (for Paul those of the New Testament), and in grey a few well-known towns, to see where one is */
const AREAS = { W: new Set(['phl', 'moa', 'amm', 'edo', 'gil', 'bas', 'neg', 'arm', 'pho', 'isr', 'jda', 'egy', 'bab', 'ela', 'med', 'ass', 'pers', 'mes', 'she', 'leb', 'mid', 'ara']), A: new Set(['can', 'egy', 'phl', 'neg', 'arm', 'pad', 'chal', 'shi', 'ela', 'ass', 'leb']), C: new Set(['can', 'egy', 'gos', 'phl', 'neg', 'edo', 'moa', 'amm', 'gil', 'bas', 'arm', 'pad', 'ass', 'leb', 'mid']), J: new Set(['galilee', 'sam', 'jud', 'dec', 'pere', 'pho']), P: new Set(['galilee', 'sam', 'jud', 'dec', 'pere', 'pho', 'itu', 'syr']) };
const NEAR = { W: new Set(['jerusalem', 'bethlehem-1', 'hebron', 'jericho-1', 'shechem', 'shiloh', 'beersheba-1', 'gaza', 'joppa', 'damascus', 'tyre', 'sidon', 'nineveh', 'haran', 'ur-1', 'memphis', 'zoan']), P: new Set(['jerusalem', 'bethlehem-1', 'jericho-1', 'nazareth', 'damascus', 'tyre', 'sidon', 'gaza']), N: new Set(['jerusalem', 'damascus', 'tarsus', 'alexandria', 'cyrene', 'smyrna', 'colossae', 'rome', 'athens', 'ephesus', 'antioch-1', 'tyre']) }; NEAR.J = NEAR.P;
const DESERT = new Set(['shur', 'paran', 'zin-1']); // from Egypt to Canaan
let whole_ = false; // a whole book: many places at once
let R = 1, mode = 'all', tone = '', /* whose time the colours behind a way belong to */ sel = null, focus = null, onRoutes = new Set() /* the parts that are drawn */, cur = null;
const items = [];
for (const e of places) if (e.lo != null && !e.sea) items.push({ k: 'dot', e, x: MX(e.lo), y: MY(e.la) });
for (const e of spots.values()) items.push({ k: 'dot', e, x: MX(e.lo), y: MY(e.la) });
for (const e of areas) items.push({ k: 'area', e, x: MX(e.lo), y: MY(e.la) });
for (const e of lands) items.push({ k: 'sign', e, x: MX(e.lo), y: MY(e.la) });
for (const e of waters) e.sea.forEach(([lo, la, a, b], i) => items.push({ k: 'sea', e, i, z0: a, z1: b, x: MX(lo), y: MY(la) }));
for (const e of towns) items.push({ k: 'town', e, x: MX(e.lo), y: MY(e.la) });
// what the lines round Jerusalem are: [words, hand, size, where, modes]
for (const [n, hand, fs, lo, la, ms] of [['那時候的城牆', 'area', 12.5, 35.23285, 31.76875, 'NJP'], ['現在的舊城牆', 'sign', 11.5, 35.2352, 31.78445, ''], ['汲淪溪', 'sea', 12.5, 35.24125, 31.7846, 'way']]) items.push({ k: 'note', e: { key: 'note=' + n, n }, hand, fs, ms, x: MX(lo), y: MY(la) });
for (const it of items) { it.a = 0; it.on = null; }
const itemOf = new Map(); for (const it of items) if (!itemOf.has(it.e)) itemOf.set(it.e, it);

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const sprites = new Map();
/** how each kind of name is written: weight, serif or not, colour, colour behind it, its width, space between the characters, height of the line */
let HAND; const hands = () => { const h = a => `rgba(${C.haze},${a})`; HAND = {
  name: [700, 1, INK, h(.94), 3.2, .01, 1.26], area: [500, 1, BROWN, h(.85), 3, .15, 1.26], water: [500, 1, WATER, h(.9), 3, .03, 1.26], sea: [500, 1, WATER, C.wet, 2.4, .2, 1.26],
  near: [500, 1, C.near, h(.9), 3, .01, 1.26], sign: [600, 0, TODAY, h(.94), 3, .01, 1.3], asked: [700, 1, C.asked, h(.92), 3.2, .12, 1.26], big: [600, 0, C.big, h(.8), 2.8, .1, 1.3], hot: [700, 0, TODAY, h(.94), 3.4, .06, 1.3]
}; }; hands();
/** lines of text drawn once and kept: [text, kind, size]; al = l | c | r */
function sprite(key, lines, al) {
  let s = sprites.get(key); if (s) { sprites.delete(key); sprites.set(key, s); return s; }
  let w = 0, h = 0; const L = lines.map(([t, k, fs]) => {
    const [wt, se, , , , ls, lh] = HAND[k], sp = fs * ls; meas.font = `${wt} ${fs}px ${se ? SERIF : SANS}`;
    const tw = meas.measureText(t).width + sp * ([...t].length - 1), o = { t, k, fs, sp, tw, w: tw + 6, h: fs * lh, font: meas.font, y: h }; h += o.h; w = Math.max(w, o.w); return o;
  });
  const c = document.createElement('canvas'), P = 2; c.width = Math.ceil((w + P * 2) * R); c.height = Math.ceil((h + P * 2) * R); const g = c.getContext('2d'); g.scale(R, R); g.translate(P, P); g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const o of L) {
    const [, , col, back, bw] = HAND[o.k], x = (al === 'l' ? 0 : al === 'r' ? w - o.w : (w - o.w) / 2) + 3, my = o.y + o.h / 2; g.font = o.font; g.strokeStyle = back; g.lineWidth = bw; g.fillStyle = col;
    const put = f => { if (o.sp < .4) return f.call(g, o.t, x, my); let q = x; for (const ch of o.t) { f.call(g, ch, q, my); q += g.measureText(ch).width + o.sp; } }; put(g.strokeText); put(g.fillText);
  }
  s = { c, w, h, P }; sprites.set(key, s); if (sprites.size > 420) sprites.delete(sprites.keys().next().value); return s;
}
/** in a whole book: the more often a place is named, the larger its dot */
const rad = it => Math.min(wide.matches ? 11 : 8.5, (wide.matches ? 2.9 : 2.5) + (wide.matches ? 1.6 : 1.25) * Math.log2(1 + (it.many || 1)));
const topEnd = () => $('#top').getBoundingClientRect().bottom;
const big = () => wide.matches ? 1.06 : 1;
function art(it, v, al) {
  const e = it.e, S = big(), up = ZM >= 7.5 ? 1.07 : 1;
  if (it.k === 'area') { const q = Math.round(Math.max(.86, Math.min(1, .86 + (ZM - 3.6) * .1)) * 16) / 16, n = e.n.replace(/（.*/, ''), k = sel === e || focus?.has(e) ? 'asked' : 'area', fs = [0, 13.5, 15.5, 18.5][e.sz] * S * (v === 'h' ? 1.12 : q); return sprite(`${e.key}|${v}|${k}|${S}|${q}`, v === 'n' || !e.short || e.short === n ? [[n, k, fs]] : [[n, k, fs], [e.short, 'sign', 11 * S]], 'c'); }
  if (it.k === 'sign') return sprite(`${e.key}|${v}|${S}`, [[e.n, v === 'h' ? 'hot' : 'big', [0, 11, 12, 13.5][e.sz] * S * (v === 'h' ? 1.4 : 1)]], 'c');
  if (it.k === 'sea') { const fs = (e.wkey === 'great' ? 17 : e.wkey && RIVER[e.wkey] ? 12 : 13.5) * S * (v === 'h' ? 1.15 : 1); return sprite(`${e.key}|${it.i}|${v}|${S}`, e.sg ? [[e.n, 'sea', fs], [e.sg, 'sign', 10.5 * S]] : [[e.n, 'sea', fs]], 'c'); }
  if (it.k === 'note') return sprite(`${e.key}|${S}`, [[e.n, it.hand, it.fs * S]], 'c');
  if (it.k === 'town') return sprite(`${e.key}|${al}|${S}`, [[e.n.replace(/（.*/, ''), 'sign', (e.sz === 1 ? 11.5 : 11) * S]], al);
  if (onWay() && e.k !== 'r' && !focus && sel !== e) return sprite(`near|${e.key}|${al}|${S}`, [[e.n, 'near', 13.5 * S]], al); // beside a journey: a town that only helps to see where one is
  const reg = e.k === 'v' || e.k === 'r', ask = v[0] !== 'h' && focus?.has(e) ? (wide.matches ? 1.16 : 1.05) : 1, fs = (v[0] === 'h' ? 19 : reg ? 13 : e.rank < 40 ? 15.5 : e.rank < 220 ? 14.2 : 13.2) * S * (v[0] === 'h' ? 1 : up) * ask, L = [[it.say || e.n, reg ? 'area' : e.k === 'w' ? 'water' : 'name', fs]], sg = v[0] === 'h' ? (e.sign || (e.same ? '' : e.co)) : e.sign;
  if (v !== 'n' && sg) L.push([sg, 'sign', (v[0] === 'h' ? 12.5 : 11) * S]); return sprite(`${it.say || ''}${e.key}|${v}|${al}|${S}|${up}|${ask}`, L, al);
}
const SIDES = ['R', 'L', 'B', 'T', 'BR', 'TR', 'BL', 'TL'], AL = { R: 'l', BR: 'l', TR: 'l', L: 'r', BL: 'r', TL: 'r', T: 'c', B: 'c' };
function spot(side, x, y, w, h, r) {
  const g = r + 4; switch (side) {
    case 'R': return [x + g, y - h / 2]; case 'L': return [x - g - w, y - h / 2]; case 'B': return [x - w / 2, y + g - 1]; case 'T': return [x - w / 2, y - g - h + 1];
    case 'BR': return [x + r, y + r - 1]; case 'TR': return [x + r, y - r - h + 1]; case 'BL': return [x - r - w, y + r - 1]; default: return [x - r - w, y - r - h + 1];
  }
}
const NUDGE = [...SIDES.map(d => [d, 0]), ['L', -8], ['R', -8], ['L', 8], ['R', 8]];
const SHIFT0 = [[0, 0]], SHIFT1 = [[0, 0], [0, .52], [0, -.52], [0, .9]], SHIFT = [[0, 0], [0, -.55], [0, .55], [-.3, 0], [.3, 0], [0, -1.05], [0, 1.05], [-.3, -.8], [.3, -.8], [-.3, .8], [.3, .8], [-.62, 0], [.62, 0]];
let ZM = 4, K = null; // from the world to the screen
function lens() { const a = map.project([0, 20]), b = map.project([40, 50]), kx = (b.x - a.x) / (MX(40) - MX(0)), ky = (b.y - a.y) / (MY(50) - MY(20)); K = { kx, ky, x: a.x - MX(0) * kx, y: a.y - MY(20) * ky }; }
function allowed(it, z) {
  const e = it.e; if (e.of) return !!focus?.has(e); if (sel && sel === e) return it.k !== 'sea' || (z >= it.z0 && z <= it.z1 + 2) || it.i === 0;
  if (it.k === 'sea') return z >= it.z0 && z <= it.z1;
  if (it.k === 'note') return z > 12.5 && mode !== 'O' && (!it.ms || (it.ms === 'way' ? onWay() : it.ms.includes(tone || mode)));
  // far away only the countries where something of the Bible happened; a land with the same name takes over from closer by
  if (it.k === 'sign') return e.a ? mode === 'all' && z < 4.6 && z >= Math.min(e.z0, 3.6) && sel !== e.a && !focus?.has(e.a) : z >= (e.reg || e.ev.length || e.ins.length ? e.z0 : Math.max(5, e.z0 + .8));
  if (focus) return focus.has(e);
  if (onWay()) {
    if (it.k === 'area') return tone === 'N' ? e.te !== 2 && z >= e.z0 && z <= e.z1 && !ONLY_OLD.has(e.id) : (AREAS[tone] || AREAS.W).has(e.id) && z >= e.z0 - .9 && z <= 10.6;
    return it.k === 'dot' && (tone === 'C' && DESERT.has(e.id) ? z >= 6 && z < 9 : (NEAR[tone] || NEAR.W).has(e.id) && z >= e.z + .1) && !marks().some(s => s.p === e || (s.lo === e.lo && s.la === e.la));
  }
  if (it.k === 'town') return mode === 'all' && z >= [0, 5.4, 6.6, 7.8, 9][e.sz];
  const te = mode === 'N' ? 1 : mode === 'O' ? 2 : 3; if (!(e.te & te)) return false;
  if (it.k === 'area') return z >= (mode === 'all' ? Math.max(4.6, e.z0) : e.z0) && z <= e.z1 && (mode === 'O' || !ONLY_OLD.has(e.id));
  return z >= e.z + (wide.matches ? .1 : .4);
}
function worth(it, z) {
  const e = it.e; if (sel === e) return 1e6; if (focus?.has(e)) return (it.k === 'area' && !whole_ ? 9.5e4 : 9e4) - (it.ord || 0) * 10;
  const b = it.on ? 130 : 0;
  if (it.k === 'sign') return (z > 7.6 ? 3300 : 5150) + e.sz * 110 + b; if (it.k === 'area') return (mode === 'all' ? 5060 : z < 5.4 ? 5480 : 5330) + (mode === 'N' && e.id === 'gre' ? -300 : e.sz * 130) + b; if (it.k === 'sea') return 4760 + b;
  if (it.k === 'town') return 2900 - e.sz * 220 + b; if (it.k === 'note') return 2500; return 5640 - e.rank * 7.5 + b;
}
function arrange() {
  if (!K) return; const z = ZM = map.getZoom(), pad = 120, C = []; lens();
  for (const it of items) {
    const x = it.x * K.kx + K.x, y = it.y * K.ky + K.y;
    if (x < -pad || x > VW + pad || y < -pad || y > VH + pad || !allowed(it, z)) { it.on = null; continue; } it.w = worth(it, z); C.push([it, x, y]);
  }
  C.sort((a, b) => b[0].w - a[0].w); const box = []; let dots = 0;
  const free = (x, y, w, h, own, dot) => { for (const b of box) if ((!own || b[4] !== own) && !(dot && b[5]) && x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]) return false; return true; };
  // the part of the map that is not covered; once the map is still, names turn to the side where they are not cut off
  const still = !map.isMoving(), vx0 = wide.matches ? 402 : 0, vx1 = VW - side(), vy0 = wide.matches ? 0 : topEnd(), vy1 = VH - lap();
  const cr = still && $('#ctl').getBoundingClientRect(), wr = still && win(), sr = still && sheet.hidden && $('#sup').getBoundingClientRect() /* names keep away from the button in the corner */, out = (X, Y, w, h) => X + w <= vx0 || X >= vx1 || Y + h <= vy0 || Y >= vy1,
    inside = (X, Y, w, h, x = -1e4, y = 0) => !still || (!(sr && X < sr.right + 4 && X + w > sr.left - 4 && Y < sr.bottom + 4 && Y + h > sr.top - 4) && !(X < cr.right + 4 && X + w > cr.left - 4 && Y < cr.bottom + 4 && Y + h > cr.top - 4) && !(wr && X < wr.r + 3 && X + w > wr.l - 3 && Y < wr.b + 3 && Y + h > wr.t - 3 && !(x > wr.l && x < wr.r && y > wr.t && y < wr.b)) && ((out(X, Y, w, h) && (x < vx0 - 4 || x > vx1 + 4 || y < vy0 - 4 || y > vy1 + 4)) || (X >= vx0 + 3 && X + w <= vx1 - 3 && Y >= vy0 + 2 && Y + h <= vy1 - 2)));
  // well-known towns keep their dot free, so that the name of a neighbour does not hide them
  for (const [it, x, y] of C) if (it.k === 'dot') { if (focus?.has(it.e)) { if (!whole_ || (focus.size < 16 && free(x - 2, y - 2, 4, 4, it.e))) box.push([x - 7, y - 7, x + 7, y + 7, it.e]); /* in a book with many places the names come first */ } else if (it.e.rank < 70) box.push([x - 4, y - 4, x + 4, y + 4, it.e, 1]); }
  // journeys: the numbers are always there, so names make room for them
  const stops = []; if (onWay()) { const q = [], at = marks().map(s => [MX(s.lo) * K.kx, MY(s.la) * K.ky]), speck = at.length > 3 && Math.hypot(...[0, 1].map(i => Math.max(...at.map(a => a[i])) - Math.min(...at.map(a => a[i])))) < 150; for (const s of [...marks()].sort((a, b) => !!b.now - !!a.now || !!b.end - !!a.end || (b.imp || 0) - (a.imp || 0) || a.ix - b.ix)) { s.dx = s.dy = 0; const [x, y] = spotOf(s); s.tiny = !s.now && q.some(o => s.t ? Math.abs(o[0] - x) < o[2] + s.r + 1 && Math.abs(o[1] - y) < 19 : Math.hypot(o[0] - x, o[1] - y) < 9.5);
    // no room for the number: push it aside, with a thin line to its place; not when all of it is only a speck in this picture
    if (s.tiny && s.t && !speck && x > vx0 && x < vx1 && y > vy0 && y < vy1) {
      const o = q.reduce((a, b) => Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a), w = Math.atan2(y - o[1] + .01, x - o[0]), ok = ([a, b]) => { const X = x + a, Y = y + b; return X - s.r > vx0 + 2 && X + s.r < vx1 - 2 && Y - 10 > vy0 + 2 && Y + 10 < vy1 - 2 && !q.some(o => Math.abs(o[0] - X) < o[2] + s.r + 3 && Math.abs(o[1] - Y) < 22); };
      const t = [s.push, ...[24, 34, 46].flatMap(d => [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.1].map(a => [Math.cos(w + a) * (d + s.r - 9.5), Math.sin(w + a) * d]))].find(a => a && ok(a)); if (t) { s.push = t; [s.dx, s.dy] = t; s.tiny = false; }
    }
    if (!s.tiny) { const X = x + s.dx, Y = y + s.dy; q.push([X, Y, s.r]); box.push(s.t ? [X - s.r - 1, Y - 10.5, X + s.r + 1, Y + 10.5, s] : [X - s.r - 1, Y - s.r - 1, X + s.r + 1, Y + s.r + 1, s]); stops.push(s); } } }
  // how far it is to this stop: written on the line, where there is room
  tag = null; const w = onWay() && cur && lengths ? wayTo(cur.r, cur.i) : null; if (w) {
    const c = w.L.flatMap(p => p.c).map(([lo, la]) => [MX(lo) * K.kx + K.x, MY(la) * K.ky + K.y]), at = [0]; for (let i = 1; i < c.length; i++) at.push(at[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); const T = at[at.length - 1]; meas.font = `700 13px ${SANS}`; const hw = meas.measureText(w.say).width / 2 + 10;
    const on = f => { const d = T * f, i = Math.max(1, at.findIndex(a => a >= d)), q = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), [x0, y0] = c[i - 1], [x1, y1] = c[i]; return [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, Math.atan2(y1 - y0, x1 - x0)]; };
    const room = ([x, y]) => x - hw > vx0 + 4 && x + hw < vx1 - 4 && y - 14 > vy0 + 4 && y + 14 < vy1 - 4 && free(x - hw - 2, y - 14, hw * 2 + 4, 28) && (!still || x + hw < cr.left - 4 || y + 14 < cr.top - 4);
    // on the line itself, or else beside it; where it stood last comes first, so that it does not jump about
    const C = [...[.5, .42, .58, .34, .66, .26, .74].map(f => [f, 0]), ...[1, -1].flatMap(v => [.5, .35, .65].map(f => [f, v]))], put = ([f, v]) => { const [x, y, a] = on(f), d = v * (Math.abs(Math.sin(a)) * hw + 24); return [x - Math.sin(a) * d, y + Math.cos(a) * d]; }, id = w.r.k + w.i, order = tagAt?.id === id ? [tagAt.q, ...C] : C;
    const q = T > 4 && order.find(q => room(put(q))); if (q) { const [x, y] = put(q); tag = { x: (x - K.x) / K.kx, y: (y - K.y) / K.ky, hw, t: w.say, c: hueOf(w.r.col) }; tagAt = { id, q }; box.push([x - hw - 2, y - 14, x + hw + 2, y + 14]); }
  }
  // names beside the stops of a journey: before the names of the regions
  named.length = 0; {
    for (const s of stops.sort((a, b) => b.w - a.w)) {
      const [x, y] = spotOf(s), e = s.p, S = big(), v = s.now ? 'h' : 'f'; let ok = null;
      const mk = (al, full) => sprite(`r|${s.n}|${e?.key || ''}|${v}|${al}|${full}|${S}`, full && e && e.sign ? [[s.n, 'name', (s.now ? 18 : 14.5) * S], [e.sign, 'sign', 11 * S]] : [[s.n, 'name', (s.now ? 18 : 14.5) * S]], al);
      o2: for (const whole of !still ? [0] : s.now ? [1, 0] : [1]) for (const full of z > 6 || s.now ? [true, false] : [false]) for (const [sd, up] of NUDGE) { const a = mk(AL[sd], full), q = spot(sd, x, y, a.w, a.h, sd === 'B' || sd === 'T' ? Math.min(s.r, 9.5) : s.r), X = q[0], Y = q[1] + up; if (free(X - 3, Y - 1, a.w + 6, a.h + 2, s) && (!whole || inside(X, Y, a.w, a.h, x, y))) { ok = { X: X - x, Y: Y - y, a }; break o2; } }
      if (!ok && s.now) { const a = mk('l', true); ok = { X: s.r + 3, Y: -a.h / 2, a }; } if (ok) { box.push([x + ok.X - 2, y + ok.Y, x + ok.X + ok.a.w + 2, y + ok.Y + ok.a.h]); named.push([s, ok]); }
    }
  }
  pill = null; const pillAt = (it, x, y) => {
    const o = it.on, w = 44, h = 22, r = it.k === 'dot' || it.k === 'town' ? (sel === it.e ? 13 : 10) : 0, L = o.a && [x + o.X, y + o.Y, o.a.w, o.a.h], c = r ? [[x - r - 3 - w, y - h / 2], [x + r + 3, y - h / 2], [x - w / 2, y - r - 2 - h], [x - w / 2, y + r + 2]] : []; if (L) c.push([L[0] + L[2] + 6, L[1] + (L[3] - h) / 2], [L[0] - 6 - w, L[1] + (L[3] - h) / 2], [L[0] + (L[2] - w) / 2, L[1] - h - 2], [L[0] + (L[2] - w) / 2, L[1] + L[3] + 2]);
    const q = c.find(([X, Y]) => free(X - 1, Y - 1, w + 2, h + 2, it.e) && inside(X, Y, w, h, x, y)); if (q) { pill = { x: it.x, y: it.y, dx: q[0] - x, dy: q[1] - y, w, h }; box.push([q[0] - 2, q[1] - 2, q[0] + w + 2, q[1] + h + 2]); }
  };
  for (const [it, x, y] of C) {
    const e = it.e, hi = sel === e, fo = focus?.has(e);
    if (it.k === 'dot' || it.k === 'town') {
      const all = whole_ && fo && !hi; if (all && !free(x - 2, y - 2, 4, 4, e)) { it.on = null; continue; } // a place named more often stands here: this one shows from closer by
      const r = it.k === 'town' ? 3.5 : hi ? 9 : all ? rad(it) + 2 : fo ? 6.5 : 5, gx = all ? 6 : 5, gy = all ? 3 : 2, kinds = it.k === 'town' ? ['n'] : hi ? ['h', 'hn'] : fo ? ['f', 'n'] : e.sign && z >= (/^近|旁邊$|^湖|附近$/.test(e.sign) ? 8.7 : 6.1) ? ['f', 'n'] : ['n']; let ok = null;
      if (!hi && !fo && !free(x - r, y - r, r * 2, r * 2, e, 1)) { it.on = null; continue; }
      const order = it.side ? [it.side, ...SIDES.filter(s => s !== it.side)] : SIDES;
      outer: for (const [whole, tight] of !still ? [[0, 0]] : hi || (fo && !all) ? [[1, 0], [1, 1], [0, 0]] : [[1, 0]]) for (const v of kinds) for (const s of order) { const a = art(it, v, AL[s]), [X, Y] = spot(s, x, y, a.w, a.h, e.k === 'v' || e.k === 'r' ? 0 : r), mx = tight ? -2 : gx, my = tight ? -2 : gy; if (free(X - mx, Y - my, a.w + mx * 2, a.h + my * 2, e) && (!whole || inside(X, Y, a.w, a.h, x, y))) { ok = { v, s, X: X - x, Y: Y - y, a }; break outer; } }
      if (!ok && hi) { const a = art(it, 'h', 'l'); ok = { v: 'h', s: 'R', X: 13, Y: -a.h / 2, a }; }
      if (ok) { it.side = ok.s; it.on = ok; box.push([x + ok.X - 2, y + ok.Y, x + ok.X + ok.a.w + 2, y + ok.Y + ok.a.h]); box.push([x - r - 1, y - r - 1, x + r + 1, y + r + 1]); }
      else if (fo) { dots++; it.on = { dot: 1 }; box.push([x - 3, y - 3, x + 3, y + 3]); } else it.on = null;
    } else {
      if (it.k === 'area' && named.some(([s]) => s.n === e.n)) { it.on = null; continue; } // the same name already stands beside a number
      let ok = null; const kinds = it.k !== 'area' ? ['f'] : hi ? ['h', 'f', 'n'] : z < (whole_ ? 7.2 : 5.6) ? ['n'] : ['f', 'n'];
      // a land that was asked for may move its name a little to find room
      o3: for (const v of kinds) { const a = art(it, v, 'c'); for (const [dx, dy] of it.k !== 'area' ? SHIFT0 : fo || onWay() ? SHIFT : z < 4.9 && !hi ? (it.on?.sh ? [it.on.sh, ...SHIFT1] : SHIFT1) : SHIFT0) { const X = x - a.w / 2 + dx * a.w, Y = y - a.h / 2 + dy * a.h; if (free(X - 7, Y - 4, a.w + 14, a.h + 8) && (hi || inside(X, Y, a.w, a.h))) { ok = { v, X: X - x, Y: Y - y, a, sh: dx || dy ? [dx, dy] : null }; break o3; } } }
      if (!ok && hi) { const a = art(it, it.k === 'area' ? 'h' : 'f', 'c'); ok = { v: 'h', X: -a.w / 2, Y: -a.h / 2, a }; }
      it.on = ok; if (ok) box.push([x + ok.X - 3, y + ok.Y - 2, x + ok.X + ok.a.w + 3, y + ok.Y + ok.a.h + 2]);
    }
    if (e === home_ && it.on && !pill) pillAt(it, x, y);
  }
  map.triggerRepaint();
}
let lengths = true, pill = null;
let tag = null, tagAt = null; // the length written on the line, and the place on the line where it stood last
const named = [], spotOf = s => [MX(s.lo) * K.kx + K.x + (s.dx || 0), MY(s.la) * K.ky + K.y + (s.dy || 0)];
/** the stops to draw: one mark for each spot, with all its numbers */
let markCache = null;
function marks() {
  const key = [...onRoutes].join() + '|' + (cur ? cur.r.k + cur.i : ''); if (markCache?.key === key) return markCache.l;
  const m = new Map(); for (const r of routes) if (onRoutes.has(r.k)) for (const s of r.stops) {
    const k = s.lo.toFixed(3) + s.la.toFixed(3); if (!m.has(k)) m.set(k, { lo: s.lo, la: s.la, p: s.p, n: s.n.replace(/的對面$/, ''), no: [], cols: [], w: 0, r: 9.5, ix: s.no, imp: 0, at: [] });
    const q = m.get(k); q.at.push([r, s.i]); if (!q.no.includes(s.no)) q.no.push(s.no); q.imp = Math.max(q.imp, IMP[s.p?.id] || 0); if (!q.cols.includes(hueOf(r.col))) q.cols.push(hueOf(r.col));
    if (cur && cur.r.stops[cur.i].lo === s.lo && cur.r.stops[cur.i].la === s.la) { q.now = true; q.n = cur.r.stops[cur.i].n.replace(/的對面$/, ''); }
  }
  const from = cur && wayTo(cur.r, cur.i)?.from; if (from) for (const q of m.values()) if (q.lo === from.lo && q.la === from.la) q.end = true;
  const one = onRoutes.size === 1, l = [...m.values()]; /* one part: its numbers; several: only dots in their colours */ if (!one) for (const q of l) if (q.cols.length > 3) q.cols = [hueOf('#1c5563')]; meas.font = `700 11.5px ${SANS}`;
  for (const q of l) { q.t = one ? runs(q.no, '·') : ''; q.r = one ? Math.max(9.5, meas.measureText(q.t).width / 2 + 5) : 5; q.w = (q.now ? 1e5 : q.end ? 5e4 : 0) + q.imp * 1e3 + (q.p ? 1000 - (q.p.rank ?? 500) : 0); }
  markCache = { key, l }; return l;
}
let last = 0;
function draw() {
  const now = performance.now(), dt = Math.min(60, now - last); last = now; lens(); cx.setTransform(R, 0, 0, R, 0, 0); cx.clearRect(0, 0, VW, VH); let busy = false; const step = calm.matches ? 1 : dt / 150, top = [];
  if (onWay()) arrows();
  for (const it of items) {
    if (it.on) { if (it.a < 1) { it.a = Math.min(1, it.a + step); busy = true; } it.old = it.on; } else if (it.a > 0) { it.a = Math.max(0, it.a - step); if (it.a) busy = true; } if (!it.a || !it.old) continue;
    if (sel === it.e || focus?.has(it.e)) top.push(it); else one(it);
  }
  top.sort((a, b) => (sel === a.e) - (sel === b.e) || b.w - a.w); if (flashing) { const t = now - flashAt; if (t > FLASH) dark(); else { busy = true; if (t > 0) pulse(top, t); } }
  for (const it of top.slice().reverse()) one(it, 1); for (const it of top) one(it, 2); // all dots first, so that none of them covers a name
  if (onWay()) {
    const one = stretch(), al = s => one && !s.now && !s.end ? .36 : 1, l = [...marks()]; for (const s of l) if (s.dx || s.dy) leader(s, al(s));
    for (const s of l.sort((a, b) => (one ? al(a) - al(b) : 0) || !!b.tiny - !!a.tiny)) { const [x, y] = spotOf(s); if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) continue; badge(s, x, y, al(s)); }
    if (tag) { const x = tag.x * K.kx + K.x, y = tag.y * K.ky + K.y; cx.globalAlpha = 1; rr(cx, x - tag.hw - 1.6, y - 13.6, tag.hw * 2 + 3.2, 27.2, 13.6); cx.fillStyle = PAPER; cx.fill(); rr(cx, x - tag.hw, y - 12, tag.hw * 2, 24, 12); cx.fillStyle = C.tag; cx.fill(); cx.strokeStyle = tag.c; cx.lineWidth = 1.5; cx.stroke(); cx.fillStyle = tag.c; cx.font = `700 13px ${SANS}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(tag.t, x, y + .8); cx.textAlign = 'left'; }
    for (const [s, o] of named) { if (hov?.s === s) continue; const [x, y] = spotOf(s); cx.globalAlpha = al(s) < 1 ? .42 : 1; cx.drawImage(o.a.c, x + o.X - o.a.P, y + o.Y - o.a.P, o.a.c.width / R, o.a.c.height / R); }
  }
  if (pill) { const x = pill.x * K.kx + K.x + pill.dx, y = pill.y * K.ky + K.y + pill.dy; cx.globalAlpha = 1; rr(cx, x - 2, y - 2, pill.w + 4, pill.h + 4, 12); cx.fillStyle = PAPER; cx.fill(); rr(cx, x, y, pill.w, pill.h, 10); cx.fillStyle = RED; cx.fill(); cx.fillStyle = C.on; cx.font = `700 13px ${SANS}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('家鄉', x + pill.w / 2, y + pill.h / 2 + .8); cx.textAlign = 'left'; }
  if (sel?.t === 'at') pin(MX(sel.lo) * K.kx + K.x, MY(sel.la) * K.ky + K.y);
  if (hov) { const t = now - hovAt; spotlight(calm.matches || t > 4400 ? 0 : t, hov); if (t < 4400 && !calm.matches) busy = true; }
  cx.globalAlpha = 1; if (busy) map.triggerRepaint();
}
/** three waves of light round everything that was asked for */
function pulse(top, t) {
  const v = calm.matches ? .85 : Math.sin(t / 1000 * Math.PI) ** 2, p = calm.matches ? .35 : t / 1000 % 1; light(v);
  for (const it of top) {
    const o = it.on; if (!o || (sel && sel !== it.e)) continue; const x = it.x * K.kx + K.x, y = it.y * K.ky + K.y; if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) continue;
    if (it.k === 'dot' || it.k === 'town') { const r = whole_ ? rad(it) : 5, R0 = r * 2.6 + 9 + 9 * v; cx.globalAlpha = .35 + .65 * v; cx.drawImage(shine, x - R0, y - R0, R0 * 2, R0 * 2); cx.globalAlpha = (1 - p) * .95; cx.beginPath(); cx.arc(x, y, r + 3 + 17 * p, 0, 7); cx.strokeStyle = '#e2491f'; cx.lineWidth = 2.6 * (1 - p) + .6; cx.stroke(); }
    else if (o.a) { const w = o.a.w * .62 + 16, h = o.a.h * .9 + 12; cx.globalAlpha = .9 * v; cx.drawImage(shine, x + o.X + o.a.w / 2 - w, y + o.Y + o.a.h / 2 - h, w * 2, h * 2); }
  }
  cx.globalAlpha = 1;
}
/** the place the mouse points at in the card: light, a ring and its name; outside the picture, an arrow at the edge */
function spotlight(ms, h, lit = true) {
  const x = MX(h.lo) * K.kx + K.x, y = MY(h.la) * K.ky + K.y, x0 = wide.matches ? 402 : 0, W = VW - side(), x1 = W - 68, y0 = wide.matches ? 0 : topEnd(), y1 = VH - cover, v = .78 + .22 * Math.cos(ms / 1100 * 6.283), S = big();
  const a = sprite(`hov|${h.n}|${h.sg}|${h.land ? 1 : 0}|${S}`, [[h.n, h.land ? 'asked' : 'name', 20 * S], ...(h.sg ? [[h.sg, 'sign', 12.5 * S]] : [])], 'l');
  if (x > x0 + 6 && x < W - 6 && y > y0 + 6 && y < y1 - 6) {
    const q = h.land ? 62 : 40; if (lit) { cx.globalAlpha = v; cx.drawImage(shine, x - q, y - q, q * 2, q * 2); cx.globalAlpha = 1; }
    if (!h.land) { cx.beginPath(); cx.arc(x, y, 12.5, 0, 7); cx.strokeStyle = PAPER; cx.lineWidth = 6; cx.stroke(); cx.strokeStyle = '#e2491f'; cx.lineWidth = 3; cx.stroke(); cx.beginPath(); cx.arc(x, y, 6, 0, 7); cx.strokeStyle = PAPER; cx.lineWidth = 3; cx.stroke(); cx.fillStyle = RED; cx.fill(); }
    const X = h.land ? Math.max(x0 + 4, Math.min(W - a.w - 4, x - a.w / 2)) : x + 20 + a.w < W - 4 ? x + 20 : x - 20 - a.w, Y = Math.max(y0 + 2, Math.min(y1 - a.h - 2, y - a.h / 2)); rr(cx, X - 6, Y - 3, a.w + 12, a.h + 6, 9); cx.fillStyle = `rgba(${C.haze},.9)`; cx.fill(); word({ a, X: 0, Y: 0 }, X, Y); return;
  }
  const cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2, t = Math.atan2(y - cym, x - cxm), w = a.w + 40, H = a.h + 8, hx = (x1 - x0) / 2 - w / 2 - 6, hy = (y1 - y0) / 2 - H / 2 - 10, f = Math.min(hx / Math.max(1e-6, Math.abs(Math.cos(t))), hy / Math.max(1e-6, Math.abs(Math.sin(t)))), X = cxm + Math.cos(t) * f, Y = cym + Math.sin(t) * f;
  cx.globalAlpha = 1; rr(cx, X - w / 2, Y - H / 2, w, H, 12); cx.fillStyle = PAPER; cx.fill(); cx.strokeStyle = '#e2491f'; cx.lineWidth = 2.2; cx.stroke(); const R_ = Math.cos(t) > 0; word({ a, X: 0, Y: 0 }, X - w / 2 + (R_ ? 10 : 30), Y - a.h / 2);
  cx.save(); cx.translate(R_ ? X + w / 2 - 17 : X - w / 2 + 17, Y); cx.rotate(t); cx.beginPath(); cx.moveTo(-6, -7); cx.lineTo(8, 0); cx.lineTo(-6, 7); cx.closePath(); cx.fillStyle = '#e2491f'; cx.fill(); cx.restore();
}
/** draw one name with its dot; part 1: only the dot, part 2: only the name */
function one(it, part = 0) {
  const x = it.x * K.kx + K.x, y = it.y * K.ky + K.y, e = it.e, o = it.old; if (x < -160 || x > VW + 160 || y < -120 || y > VH + 120) return; cx.globalAlpha = it.a; if (hov && hov.src === e) { if (part === 2 || it.k === 'name') return; } else if (part === 2) return word(o, x, y);
  if (it.k === 'dot') mark(e, x, y, sel === e ? 2 : focus?.has(e) ? 1 : o.dot ? -1 : 0, whole_ ? rad(it) : 0);
  else if (it.k === 'town') { cx.beginPath(); cx.arc(x, y, 3.4, 0, 7); cx.fillStyle = PAPER; cx.fill(); cx.beginPath(); cx.arc(x, y, 2.1, 0, 7); cx.fillStyle = TODAY; cx.fill(); }
  if (!part) word(o, x, y);
}
const word = (o, x, y) => { if (o.a) cx.drawImage(o.a.c, x + o.X - o.a.P, y + o.Y - o.a.P, o.a.c.width / R, o.a.c.height / R); };
function mark(e, x, y, lv, big = 0) {
  if (lv === 2) { cx.beginPath(); cx.arc(x, y, 11.5, 0, 7); cx.strokeStyle = PAPER; cx.lineWidth = 5; cx.stroke(); cx.strokeStyle = RED; cx.lineWidth = 2; cx.stroke(); }
  if (lv < 1 && (e.k === 'v' || e.k === 'r')) return; const r = lv === 2 ? 5.4 : lv === 1 ? big || 4.6 : 3.2, col = lv > 0 ? RED : e.k === 'w' ? WATER : e.k === 'm' ? C.hill : C.dot;
  cx.beginPath(); if (e.k === 'm') { const s = r * (big ? 1.3 : 1.5); cx.moveTo(x, y - s); cx.lineTo(x + s, y + s * .72); cx.lineTo(x - s, y + s * .72); cx.closePath(); cx.lineJoin = 'round'; } else cx.arc(x, y, r, 0, 7);
  cx.strokeStyle = PAPER; cx.lineWidth = 3.2; cx.stroke(); cx.fillStyle = col; cx.fill();
  if (lv === 1 && unsure(e)) { const h = (r - 1.9) / r; cx.save(); cx.translate(x, y); cx.scale(h, h); cx.translate(-x, -y); cx.beginPath(); if (e.k === 'm') { const s = r * 1.15; cx.moveTo(x, y - s); cx.lineTo(x + s, y + s * .72); cx.lineTo(x - s, y + s * .72); cx.closePath(); } else cx.arc(x, y, r, 0, 7); cx.fillStyle = PAPER; cx.fill(); cx.restore(); }
}
function pin(x, y) { cx.globalAlpha = 1; cx.beginPath(); cx.arc(x, y, 8, 0, 7); cx.strokeStyle = PAPER; cx.lineWidth = 5; cx.stroke(); cx.strokeStyle = RED; cx.lineWidth = 2; cx.stroke(); cx.beginPath(); cx.arc(x, y, 2.4, 0, 7); cx.fillStyle = RED; cx.fill(); }
function leader(s, al = 1) {
  const [x, y] = spotOf(s), a = x - s.dx, b = y - s.dy; cx.globalAlpha = al; for (const [w, c] of [[3.4, PAPER], [1.4, s.cols[0]]]) { cx.beginPath(); cx.moveTo(a, b); cx.lineTo(x, y); cx.strokeStyle = c; cx.lineWidth = w; cx.stroke(); }
  cx.beginPath(); cx.arc(a, b, 3, 0, 7); cx.strokeStyle = PAPER; cx.lineWidth = 2.4; cx.stroke(); cx.fillStyle = s.cols[0]; cx.fill();
}
function badge(s, x, y, al = 1) {
  cx.globalAlpha = al; if (s.tiny) { cx.beginPath(); cx.arc(x, y, 2.7, 0, 7); cx.strokeStyle = PAPER; cx.lineWidth = 2.6; cx.stroke(); cx.fillStyle = s.cols[0]; cx.fill(); return; }
  const h = s.t ? 9.5 : 5, r = s.t ? s.r : 5;
  if (s.now) { rr(cx, x - r - 5, y - h - 5, (r + 5) * 2, (h + 5) * 2, h + 5); cx.fillStyle = s.cols[0]; cx.fill(); }
  rr(cx, x - r - (s.now ? 2.8 : 1.6), y - h - (s.now ? 2.8 : 1.6), (r + (s.now ? 2.8 : 1.6)) * 2, (h + (s.now ? 2.8 : 1.6)) * 2, h + (s.now ? 2.8 : 1.6)); cx.fillStyle = PAPER; cx.fill();
  rr(cx, x - r, y - h, r * 2, h * 2, h); cx.fillStyle = s.cols[0]; cx.fill();
  if (!s.t && s.cols.length > 1) s.cols.forEach((c, i) => { const a = i / s.cols.length * 6.283 - 1.571; cx.beginPath(); cx.moveTo(x, y); cx.arc(x, y, h, a, a + 6.283 / s.cols.length); cx.fillStyle = c; cx.fill(); });
  if (s.t) { cx.fillStyle = C.on; cx.font = `700 11.5px ${SANS}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(s.t, x, y + .6); cx.textAlign = 'left'; }
}
function arrows() {
  const one = stretch(); for (const r of routes) if (onRoutes.has(r.k)) for (const L of r.legs) for (const p of L) {
    cx.globalAlpha = one && one.L !== L ? .25 : 1;
    if (!p.mid) { let s = 0; const d = p.c.slice(1).map((q, i) => { const l = Math.hypot(MX(q[0]) - MX(p.c[i][0]), MY(q[1]) - MY(p.c[i][1])); s += l; return s; }), i = d.findIndex(v => v >= s * .52); p.len = s; p.mid = [p.c[i], p.c[i + 1]]; }
    if (p.len * K.kx < 64) continue; const [a, b] = p.mid, x0 = MX(a[0]) * K.kx + K.x, y0 = MY(a[1]) * K.ky + K.y, x = MX(b[0]) * K.kx + K.x, y = MY(b[1]) * K.ky + K.y; if (x < 0 || x > VW || y < 0 || y > VH) continue;
    const o = offs(r.k), t = Math.atan2(y - y0, x - x0); cx.save(); cx.translate(x - Math.sin(t) * o, y + Math.cos(t) * o); cx.rotate(t); cx.beginPath(); cx.moveTo(-5, -5); cx.lineTo(5.6, 0); cx.lineTo(-5, 5); cx.closePath(); cx.lineJoin = 'round'; cx.strokeStyle = PAPER; cx.lineWidth = 3; cx.stroke(); cx.fillStyle = hueOf(r.col); cx.fill(); cx.restore();
  }
}
/** Paul went along the same roads again and again: only his lines need to stand side by side */
const offs = k => { if (groupOf(k) !== 'P') return 0; const l = routes.filter(r => onRoutes.has(r.k)).map(r => r.k), n = l.length; return n < 2 ? 0 : (l.indexOf(k) - (n - 1) / 2) * 5; };
function size() { const b = map.getContainer(); VW = b.clientWidth; VH = b.clientHeight; const r = Math.min(devicePixelRatio || 1, 3); if (r !== R) sprites.clear(); R = r; over.width = Math.round(VW * R); over.height = Math.round(VH * R); over.style.width = VW + 'px'; over.style.height = VH + 'px'; }
let tick = 0, timer = 0;
const later = () => { const n = performance.now(); if (n - tick > 90) { tick = n; arrange(); } else if (!timer) timer = setTimeout(() => { timer = 0; tick = performance.now(); arrange(); }, 95); };
/** the parts of a journey whose line passes here, the nearest first */
function linesAt(p, t) {
  const o = []; for (const r of routes) if (onRoutes.has(r.k)) r.legs.forEach((L, i) => {
    let d = 1e9; for (const q of L) { let x0, y0; for (const [lo, la] of q.c) { const x = MX(lo) * K.kx + K.x, y = MY(la) * K.ky + K.y; if (x0 != null && !(Math.max(x0, x) < p.x - t || Math.min(x0, x) > p.x + t || Math.max(y0, y) < p.y - t || Math.min(y0, y) > p.y + t)) { const u = x - x0, v = y - y0, f = Math.max(0, Math.min(1, ((p.x - x0) * u + (p.y - y0) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(p.x - x0 - u * f, p.y - y0 - v * f)); } x0 = x; y0 = y; } } if (d <= t) o.push({ r, i: i + 1, d });
  }); return o.sort((a, b) => a.d - b.d);
}
/** what is under the finger */
function under(p) {
  let best = null, bd = 1e9; const t = wide.matches ? 4 : 9;
  if (tag && Math.abs(p.x - tag.x * K.kx - K.x) < tag.hw + 2 && Math.abs(p.y - tag.y * K.ky - K.y) < 15) return { tag: 1 }; // before the numbers beside it
  if (onWay()) { for (const s of marks()) { const [x, y] = spotOf(s), d = Math.hypot(p.x - x, p.y - y); if (d < s.r + t + 4 && d < bd) { bd = d; best = { stop: s }; } } for (const [s, o] of named) { const q = spotOf(s), x = q[0] + o.X, y = q[1] + o.Y; if (!best && p.x > x - 3 && p.x < x + o.a.w + 3 && p.y > y - 3 && p.y < y + o.a.h + 3) best = { stop: s }; } if (best) return best; const l = linesAt(p, t + 4); if (l.length) return { legs: l }; }
  for (const it of items) {
    if (!it.on || it.a < .3) continue; const x = it.x * K.kx + K.x, y = it.y * K.ky + K.y, o = it.on; let d = 1e9;
    if (it.k === 'dot' || it.k === 'town') { d = Math.hypot(p.x - x, p.y - y); if (d > 13 + t) d = 1e9; }
    if (o.a) { const X = x + o.X, Y = y + o.Y, m = t * .6; if (p.x > X - m && p.x < X + o.a.w + m && p.y > Y - m && p.y < Y + o.a.h + m) d = Math.min(d, 4 + Math.abs(p.y - Y - o.a.h / 2) * .2); }
    if (it.k === 'note') continue; if (it.k === 'sign' || it.k === 'area' || it.k === 'sea') d += 2; if (d < bd) { bd = d; best = it; }
  }
  return best && { e: best.e };
}

/* ------------------------------------------------------------------ searching */
const s2t = {}; { const a = [...py.s]; for (let i = 0; i < a.length; i += 2) s2t[a[i]] = a[i + 1]; }
const syl = {}; for (const g of py.y.split('|')) { const i = g.indexOf(':'), p = g.slice(0, i); for (const c of g.slice(i + 1)) syl[c] = p; }
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/臺/g, '台').replace(/[‧·．・.\s'’`‘"「」『』()（）的]/g, '').replace(/[\u3400-\u9fff]/g, c => s2t[c] || c);
const han = s => /[\u3400-\u9fff]/.test(s), sound = s => [...s].map(c => syl[c] || c);
const INI = { b: 'b', p: 'b', m: 'm', f: 'f', h: 'f', d: 'd', t: 'd', n: 'l', l: 'l', r: 'l', g: 'g', k: 'g', j: 'j', q: 'j', x: 'x', zh: 'z', z: 'z', ch: 'z', c: 'z', sh: 's', s: 's', w: 'w', y: 'y' };
const cut = p => { const m = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.*)$/.exec(p); return [m[1] || '', m[2]]; };
const near = new Map();
/** how unlike two syllables sound, 0 to 1 */
function unlike(a, b) {
  if (a === b) return 0; const k = a + '/' + b; if (near.has(k)) return near.get(k); const [i, f] = cut(a), [j, g] = cut(b); let d = 0;
  d += i === j ? 0 : INI[i] && INI[i] === INI[j] ? .28 : .62; const nf = s => s.replace(/ng$/, 'n').replace(/^u(?=[aeio])/, '').replace(/^i(?=[aeou])/, '').replace('v', 'u');
  d += f === g ? 0 : nf(f) === nf(g) ? .16 : /^(o|uo|u|e|ou)$/.test(f) && /^(o|uo|u|e|ou)$/.test(g) ? .24 : f[0] === g[0] ? .36 : .58; d = Math.min(1, d); near.set(k, d); return d;
}
function soundGap(a, b) {
  const n = a.length, m = b.length; if (Math.abs(n - m) > 1) return 9; let p = Array.from({ length: m + 1 }, (_, j) => j * .8);
  for (let i = 1; i <= n; i++) { const c = [i * .8]; for (let j = 1; j <= m; j++) c[j] = Math.min(p[j - 1] + unlike(a[i - 1], b[j - 1]), p[j] + .8, c[j - 1] + .8); p = c; } return p[m];
}
const flatE = s => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
const index = []; // {e, k: key, s: sounds, w: kind of name, raw}
{
  const add = (e, raw, w) => { const k = w === 2 ? flatE(raw) : flat(raw); if (k) index.push({ e, k, raw, w, s: han(k) ? sound(k) : null }); };
  const strip = s => s.replace(/^近/, '').replace(/（.*?）/g, '').replace(/(的)?(東|西|南|北|東北|東南|西北|西南)(邊|岸|部|角)(的?海岸)?$|附近$|旁邊$|一帶$|交界$|遺址$|的海岸$/g, '');
  for (const e of places) {
    add(e, e.n, 0); e.v.forEach(v => add(e, v, 1)); if (e.lat) add(e, e.lat, 2);
    if (e.sign || (e.lat && e.today && e.t === 'p' && !/邊約|就在|城裡/.test(e.today))) for (const o of new Set([e.sign || '', e.today || ''])) { const t = strip(o), all = strip(e.today || t) === t; if (t.length > 1 && flat(t) !== flat(e.n) && !/湖|河東|耶路撒冷|同名|^(以色列|約旦|土耳其|希臘|埃及)/.test(t)) add(e, t, t === o && all ? 3 : 4); }
    add(e, e.id.replace(/-\d+$/, ''), 2);
  }
  for (const e of areas) { const t = e.c || e; add(t, e.n.replace(/（.*/, ''), 0); e.v.forEach(v => add(t, v, 1)); if (e.en) add(t, e.en, 2); }
  for (const e of lands) { add(e, e.n, 0); add(e, e.id, 2); }
  const more = { turkey: ['土耳其'], palestine: ['巴勒斯坦', '西岸'], 'gaza-strip': ['加沙', '迦薩走廊', '加薩', '巴勒斯坦'], italy: ['意大利'], cyprus: ['塞浦路斯'], 'saudi-arabia': ['沙特阿拉伯', '沙烏地', '沙特'], yemen: ['也門'], georgia: ['格魯吉亞'], croatia: ['克羅地亞'] }; for (const [k, l] of Object.entries(more)) { const e = E.get('c=' + k); if (e) l.forEach(x => flat(x) !== flat(e.n) && add(e, x, 1)); }
  for (const [k, l] of Object.entries({ 'a=can': ['迦南地', '應許之地'], 'p=sea-of-galilee': ['加利利湖'], 'p=golgotha': ['聖墓教堂'], 'p=mount-sinai': ['摩西山'] })) { const e = E.get(k); if (e) l.forEach(x => add(e, x, 5)); }
  for (const e of waters) if (e.t === 'w') add(e, e.n, 0); else if (e.sg) add(e, e.sg, 1);
  for (const e of towns) { add(e, e.n.replace(/（.*/, ''), 0); add(e, e.lat, 2); }
  for (const e of people) { add(e, e.id, 0); e.alt.forEach(v => flat(v) !== flat(e.id) && add(e, v, 1)); }
}
const fame = e => e.t === 'm' ? 4.6 - e.i * .002 : e.t === 'c' ? 9 : e.t === 'a' ? 5 + e.sz : e.t === 'w' ? 4 : e.t === 't' ? 2 - e.sz * .4 : Math.max(0, 8 - e.rank / 55);
function lookup(q, max = 14) {
  const k = flat(q); if (!k) return []; const zh = han(k), ks = zh ? sound(k) : null, best = new Map();
  for (const x of index) {
    let s = 0, how = '';
    if (x.k === k) s = 100; else if (x.k.startsWith(k)) s = 82 - Math.min(20, (x.k.length - k.length) * 2); else if (k.length > 1 && x.k.includes(k)) s = 64 - Math.min(14, x.k.length - k.length); else if (x.k.length > (zh ? 1 : 4) && k.includes(x.k) && zh === han(x.k)) s = 52 + x.k.length * 4;
    else if (zh && x.s && ks.length > 1) {
      if (x.s.length === ks.length) { const d = soundGap(ks, x.s); if (d < .02) { s = 78; how = '同'; } else if (d <= .17 * ks.length + .12) { s = 62 - d * 22; how = '音'; } }
      else if (ks.length > 2 && Math.abs(x.s.length - ks.length) === 1) { const d = soundGap(ks, x.s); if (d <= .17 * ks.length + .5) { s = 52 - d * 20; how = '音'; } }
    } else if (!zh && k.length > 3 && !x.s) { const a = k, b = x.k; if (Math.abs(a.length - b.length) < 3) { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j - 1] + (a[i - 1] !== b[j - 1]), p[j] + 1, c[j - 1] + 1); p = c; } if (p[b.length] <= (a.length > 6 ? 2 : 1)) s = 60 - p[b.length] * 8; } }
    if (!s) continue; s += fame(x.e) - [0, 1.5, 1, 2.5, 9, 1.5][x.w]; const o = best.get(x.e.key); if (!o || s > o.s) best.set(x.e.key, { e: x.e, s, how, via: x.w ? x.raw : '', w: x.w });
  }
  const l = [...best.values()].sort((a, b) => b.s - a.s); return l.filter(r => r.s > 40 && r.s > l[0].s - 52 && !(l[0].s >= 98 && r.how && (r.how === '音' || !l[0].w))).slice(0, max);
}
// books of the Bible in every way people write them
const bookKeys = []; {
  const ex = { 徒: ['行傳', '宗徒大事錄', '使徒行転'], 林前: ['哥前', '哥林多前'], 林後: ['哥後', '哥林多後'], 詩: ['詩'], 啟: ['启示录', '默示錄'], 太: ['馬太'], 可: ['馬可'], 路: ['路加'], 約: ['約翰'], 羅: ['羅馬'], 帖前: ['撒前'], 帖後: ['撒後'], 約一: ['約壹', '約翰壹書'], 約二: ['約貳', '約翰貳書'], 約三: ['約參', '約翰參書'], 賽: ['以賽亞'], 結: ['以西結'], 但: ['但以理'], 創: ['創世紀'], 出: ['出埃及'], 民: ['民數'], 書: ['約書亞'], 士: ['士師'], 得: ['路得'], 斯: ['以斯帖'], 尼: ['尼希米'], 拉: ['以斯拉'], 伯: ['約伯'], 拿: ['約拿'], 耶: ['耶利米'], 哀: ['哀歌'] };
  const en = 'genesis gen|exodus exod ex|leviticus lev|numbers num|deuteronomy deut|joshua josh|judges judg|ruth|1samuel 1sam|2samuel 2sam|1kings 1kgs|2kings 2kgs|1chronicles 1chr|2chronicles 2chr|ezra|nehemiah neh|esther esth|job|psalms psalm ps|proverbs prov|ecclesiastes eccl|songofsongs song|isaiah isa|jeremiah jer|lamentations lam|ezekiel ezek|daniel dan|hosea hos|joel|amos|obadiah obad|jonah|micah mic|nahum nah|habakkuk hab|zephaniah zeph|haggai hag|zechariah zech|malachi mal|matthew matt mt|mark mk|luke lk|john jn|acts act|romans rom|1corinthians 1cor|2corinthians 2cor|galatians gal|ephesians eph|philippians phil|colossians col|1thessalonians 1thess|2thessalonians 2thess|1timothy 1tim|2timothy 2tim|titus|philemon phlm|hebrews heb|james jas|1peter 1pet|2peter 2pet|1john 1jn|2john 2jn|3john 3jn|jude|revelation rev'.split('|');
  for (const b of books) for (const n of new Set([b.ab, b.full, b.full.replace(/書$|記$|福音$/, ''), ...(ex[b.ab] || []), ...en[b.i].split(' ')])) { const k = flat(n); if (k.length > 1 || n === b.ab) bookKeys.push([k, b, n === b.ab || k.length === 1]); }
  bookKeys.sort((a, b) => b[0].length - a[0].length);
}
const NUM = '〇零一二三四五六七八九'; const num = s => { if (/^\d+$/.test(s)) return +s; s = s.replace(/[０-９]/g, c => c.charCodeAt(0) - 65296).replace('廿', '二十').replace('兩', '二').replace('两', '二'); if (/^\d+$/.test(s)) return +s; let t = 0, d = 0; for (const c of s) { const i = NUM.indexOf(c); if (i >= 0) d = Math.max(0, i - 1); else if (c === '十') { t += (d || 1) * 10; d = 0; } else if (c === '百') { t += (d || 1) * 100; d = 0; } else return NaN; } return t + d; };
/** "徒 16:6-10", "使徒行傳十六章", "Acts 16" -> where */
function readRef(raw) {
  const q = raw.normalize('NFKC').toLowerCase().replace(/[《》〈〉「」\s]/g, '').replace(/[\u3400-\u9fff]/g, c => s2t[c] || c).replace(/臺/g, '台'); if (!q) return null;
  for (const [k, b, short] of bookKeys) {
    if (!q.startsWith(k)) continue; const r = q.slice(k.length); if (!r) return k === flat(b.full) || (/^[0-9a-z]+$/.test(k) && k.length > 3) ? { b: b.i } : null; if (r === '書' || r === '記') return { b: b.i };
    const N = '(\\d+|[〇零一二三四五六七八九十百廿兩]+)', m = new RegExp(`^(?:書|記)?第?${N}(?:章|篇|:|︰|\\.|,|，|$)(?:第?${N}(?:節)?(?:(?:-|–|~|至|到)(?:第?${N}(?:節)?)?)?)?$`).exec(r); if (!m) continue;
    const c = num(m[1]), v1 = m[2] ? num(m[2]) : 0, v2 = m[3] ? num(m[3]) : v1; if (!c) continue; return c > b.ch ? { b: b.i, bad: c } : { b: b.i, c, v1, v2: Math.max(v1, v2) };
  }
  return null;
}
/** every place name inside a longer text */
const names1 = (() => { const m = new Map(); for (const x of index) if (x.w < 2 && han(x.k) && x.k.length > 1 && x.e.t !== 't' && x.e.t !== 'm') { const o = m.get(x.k); if (!o || fame(x.e) + (x.w ? 0 : 3) > fame(o.e) + (o.w ? 0 : 3)) m.set(x.k, x); } for (const k of ['曠野', '西岸', '猶大', '以色列', '東海', '大河', '西海', '北國', '南國']) m.delete(k); const jo = E.get('p=jordan'); if (jo) m.set('約旦', { e: jo, k: '約旦', w: 0 }); return m; })();
const longest = Math.max(...[...names1.keys()].map(k => k.length));
function scan(txt) {
  const t = flat(txt).replace(/[^\u3400-\u9fffa-z0-9]/g, '|'), out = []; for (let i = 0; i < t.length;) { let n = Math.min(longest, t.length - i), hit = null; for (; n > 1; n--) { hit = names1.get(t.slice(i, i + n)); if (hit) break; } if (hit) { let e = hit.e; if (hit.k === '安提阿' && /彼西底的?$/.test(t.slice(0, i))) e = E.get('p=antioch-2') || e; if (!out.includes(e)) out.push(e); i += n; } else i++; } return out;
}

/* ------------------------------------------------------------------ cards */
/** "徒 16:8–10", "撒上 17:2、19、40–50", "創 12:4–13:1", "徒 13–14" -> the book, the chapter to open, and which verses are meant: [[from, to], ...], each as chapter * 1000 + verse */
function toRef(t) {
  const m = /^([^\d\s]+)\s*(\d+)(?::(.+))?/.exec(t || ''), b = m && books.find(x => x.ab === m[1]); if (!b || +m[2] > b.ch || +m[2] < 1) return null; const c = +m[2], l = [];
  if (m[3]) for (const x of m[3].split('、')) { const q = /^(\d+)(?:[–-](?:(\d+):)?(\d+))?$/.exec(x); if (q) l.push([c * 1000 + +q[1], (+q[2] || c) * 1000 + +(q[3] || q[1])]); }
  return { b: b.i, c, l, t };
}
/** a reference in a card: a tap opens the text */
const rlink = t => toRef(t) ? `<button type="button" class="ref" data-rd="${esc(t)}">${esc(t)}</button>` : esc(t);
/** several references; the name of the book is only written once */
const rlinks = t => { let b = ''; return t.split('；').map((x, i) => { const m = /^([^\d\s]+)\s/.exec(x); if (m) { b = m[1]; return (i ? ' ' : '') + rlink(x); } return '；' + rlink(`${b} ${x}`).replace(`>${esc(b)} `, '>'); }).join(''); };
const evs = l => l.length ? `<ul class="ev">${l.map(([t, r]) => `<li>${esc(t)} ${r.split('；').map(rlink).join(' ')}</li>`).join('')}</ul>` : '';
const dotcls = e => e.t === 'c' || e.t === 't' ? 's' : e.t === 'a' ? 'a' : e.t === 'w' || e.k === 'w' ? 'w' : e.k === 'm' ? 'm' : e.te === 3 ? 'b' : e.te === 2 ? 'o' : 'n';
const chip = (e, x = '') => `<button type="button" class="chip" data-go="${esc(e.key)}">${esc(e.n)}${x ? `<small>${esc(x)}</small>` : ''}</button>`;
const kmt = d => d < 10 ? `${Math.max(1, Math.round(d))} 公里` : d < 100 ? `${Math.round(d)} 公里` : `${Math.round(d / 10) * 10} 公里`;
const TE = { 1: '新約', 2: '舊約', 3: '舊約、新約' }, inTE = e => TE[((e.vs || []).some(v => v >= 39e6) ? 1 : 0) + ((e.vs || []).some(v => v < 39e6) ? 2 : 0) || e.te];
function verseList(vs, title) {
  if (!vs.length) return ''; const g = new Map(); for (const v of vs) { const b = Math.floor(v / 1e6); if (!g.has(b)) g.set(b, []); g.get(b).push(v); }
  let h = ''; for (const [b, l] of g) { const B = books[b]; if (l.length > 24) { const c = new Map(); for (const v of l) { const k = Math.floor(v / 1000) % 1000; c.set(k, (c.get(k) || 0) + 1); } h += `<div><b>${B.full}</b>${[...c].map(([k, n]) => `<button type="button" data-rd="${B.ab} ${k}">${k}${unit(b)}</button>`).join('')}</div>`; } else h += `<div><b>${B.full}</b>${l.map(v => (r => `<button type="button" data-rd="${B.ab} ${r}">${r}</button>`)(`${Math.floor(v / 1000) % 1000}:${v % 1000}`)).join('')}</div>`; }
  return `<details${vs.length < 7 ? ' open' : ''}><summary>${title}（${vs.length} 節）</summary><div class="vs">${h}</div></details>`;
}
const close = (e, n = 5, max = 160) => places.filter(p => p !== e && p.lo != null && !p.city && p.k !== 'x' && p.k !== 'r').map(p => [dist(e.lo, e.la, p.lo, p.la), p]).filter(([d]) => d > .9 && d < max).sort((a, b) => a[0] + a[1].rank * .012 - b[0] - b[1].rank * .012).slice(0, n);
/** everybody whose way leads through this place: one row for each, with what happened here. The same for all of them */
const waysHere = e => {
  const l = WAYS.map(g => [g, wasAt(g, e)]).filter(([, x]) => x.length); return l.length ? `<div class="sec"><h3>走過這裡的人</h3><ul class="was">${l.map(([g, x]) => `<li><b>${TRIP[g].who}</b><div>${chipsMore(x, x.length < 7 ? 6 : 4, chipStop, '站')}</div></li>`).join('')}</ul></div>` : '';
};
const chipStop = ([r, t]) => `<button type="button" class="chip" data-go="r=${r.k}.${t.no}">${esc(t.h)}</button>`;
/** who lived here, or what happened to whom */
const peopleHere = e => {
  const m = peopleAt.get(e); if (!m) return ''; const o = r => KORD.indexOf(r.k), l = [...m].map(([p, rs]) => [p, rs.reduce((a, r) => o(r) < o(a) ? r : a)]).sort((a, b) => o(a[1]) - o(b[1]) || a[0].i - b[0].i);
  return `<div class="sec"><h3>跟這裡有關的人</h3>${chipsMore(l, 8, ([p, r]) => chip(p, r.k === '事' ? '' : r.w), '位')}</div>`;
};
const CHEV = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const WAYIC = '<svg class="wi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="18.5" r="2.6"/><circle cx="18.5" cy="5.5" r="2.6"/><path d="M8.3 18.5H14a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7"/></svg>';
/** everybody, in the order of the Bible; first those whose way is drawn */
const ERAS = db.era.map(([n, i], j) => [n, people.slice(i, db.era[j + 1]?.[1])]);
function cardPeople() {
  return `<div class="ttl"><h2>人物</h2><span class="ex">${people.length} 位</span></div><p class="sub">選一個人，看他的家鄉、住過的地方和大事</p><div class="sec"><h3>有路線圖的</h3><div class="chips">${WAYS.map(g => chipWay(partsOf(g)[0], TRIP[g].who)).join('')}</div></div>${ERAS.map(([n, l]) => `<div class="sec"><h3>${n}</h3>${chipsMore(l, 14, p => chip(p), '位')}</div>`).join('')}`;
}
/** somebody with a card and a way of his own: two sides, and the switch between them stands at the same place on both */
const ownG = p => p?.way && TRIP[p.way]?.who === p.id ? p.way : '', personOf = g => people.find(p => ownG(p) === g);
const twoSides = (n, r) => `<div class="ttl"><h2>${esc(n)}</h2><div class="sw" role="group" aria-label="看人物卡，或看路線圖"><button type="button" data-side="m" aria-pressed="${!r}">人物卡</button><button type="button" data-side="r" aria-pressed="${!!r}">路線圖</button></div></div>`;
const chipWay = (k, n) => `<button type="button" class="chip way" data-go="r=${k}">${WAYIC}${n}</button>`;
function cardPerson(s) {
  const p = s.p, sg = e => `<small${unsure(e) || e.c === 0 ? ' class="q"' : ''}>${esc(nowIn(e))}</small>`;
  const row = r => `<li class="pl"${s.i === r.j ? ' aria-current="true"' : ''}>${r.e?.lo != null ? `<button type="button" class="cover" data-pl="${r.j}" aria-label="${esc(nameOf(r.e))}，在地圖上看"></button>` : ''}<span class="kd k${KORD.indexOf(r.k)}">${r.w}</span><div class="tx">${r.e ? `<b>${esc(nameOf(r.e))}</b>${sg(r.e)}` : ''}<p>${esc(r.tx)} ${rlinks(r.ref)}</p></div>${r.e ? `<button type="button" class="to" data-go="${esc(r.e.key)}" aria-label="看${esc(nameOf(r.e))}的介紹">介紹${CHEV}</button>` : ''}</li>`;
  // his own way: one button for each part; somebody who only belongs to it: the part, or the whole way of the other one
  const g = p.way && groupOf(p.way), way = !g ? '' : p.way !== g ? chipWay(p.way, routeOf(p.way).n) : ownG(p) ? ofGroup(g).map(r => chipWay(r.k, r.n)).join('') : chipWay(g, TRIP[g].n);
  return `${ownG(p) ? twoSides(p.n) : `<div class="ttl"><h2>${esc(p.n)}</h2><span class="ex">人物</span></div>`}<p class="sub who">${esc(p.who)} ${rlinks(p.ref)}</p>${p.v.length ? `<p class="note">也叫：${p.v.map(esc).join('、')}</p>` : ''}<ol class="pls">${p.rows.map(row).join('')}</ol>${p.rel.length ? `<div class="sec"><h3>有關的人</h3><div class="chips">${p.rel.map(([q, w]) => chip(q, w)).join('')}</div></div>` : ''}${way ? `<div class="sec"><h3>走過的路</h3><div class="chips">${way}</div></div>` : ''}`;
}
/** people whose story is told in this book */
const peopleIn = b => { const ab = books[b].ab + ' ', l = people.filter(p => p.ref.startsWith(ab) || p.rows.some(r => r.ref.startsWith(ab))); return l.length ? `<div class="sec"><h3>常讀到的人物</h3>${chipsMore(l, 10, p => chip(p), '位')}</div>` : ''; };
const same2 = l => { const m = new Map(); for (const e of l) m.set(e.n, (m.get(e.n) || 0) + 1); return e => m.get(e.n) > 1 ? chip(e, e.sign || e.today) : chip(e); };
const chipsMore = (l, n = 10, c = same2(l), u = '個') => `<div class="chips">${l.slice(0, n).map(c).join('')}${l.length > n ? `<button type="button" class="more" data-more>還有 ${l.length - n} ${u}</button>` : ''}</div>${l.length > n ? `<div class="chips" hidden style="margin-top:8px">${l.slice(n).map(c).join('')}</div>` : ''}`;
function cardPlace(e) {
  const al = e.v.filter(v => v.length > 1 && !/死海|地中海|湖$/.test(v)).slice(0, 5); let now = '';
  if (e.sea) now = e.sg ? `<div class="now">現在叫<span class="sign">${esc(e.sg)}</span></div>` : '';
  else if (e.lo == null) now = e.today ? `<p class="note">${esc(e.today)}</p>` : '';
  else if (e.same) now = `<div class="now">現在也叫<span class="sign">${esc(e.n)}</span>${e.co ? esc(e.co) : ''}${e.lat ? `<span class="lat">${esc(e.lat)}</span>` : ''}</div>`;
  else if (e.sign || (e.lat && e.today && !/邊約|就在|城裡/.test(e.today))) now = `<div class="now">現在<span class="sign">${esc(e.today || e.sign)}</span>${e.co ? esc(e.co) : ''}${e.lat ? `<span class="lat">${esc(e.lat)}</span>` : ''}</div>`;
  else if (/不確定|不知道/.test(e.today)) now = `<div class="now">${esc(e.today)}</div>`;
  else now = !e.co && e.today.length > 7 ? `<div class="now">現在：${esc(e.today)}</div>` : `<div class="now">現在<span class="sign">${esc(e.co || e.today)}</span>${e.co ? esc(e.today.replace(/^就在/, '')) : ''}</div>`;
  const d = e.lo != null && e !== JER && !e.sea ? dist(e.lo, e.la, JER.lo, JER.la) : 0, c = e.sea ? '' : e.c === 2 ? '位置大概在這裡，學者還有別的看法。' : e.c === 1 ? (/不知道/.test(e.today) ? '地圖上標的只是大概的地方。' : /不確定/.test(e.today) ? '地圖上標的只是其中一種說法。' : '位置不確定，這裡標的只是其中一種說法。') : e.c === 0 ? '地點不知道，所以地圖上沒有標。' : '';
  const spotOf = p => p.lo != null && !p.sea && p.c > 1 && !['r', 'v'].includes(p.k), by = spotOf(e) ? places.filter(p => p !== e && spotOf(p) && !p.city).map(p => [dist(e.lo, e.la, p.lo, p.la), p]).filter(([d]) => d < .9) : [], twin = by.filter(([d]) => d < .2).map(x => x[1]).slice(0, 8), beside = by.filter(([d]) => d >= .2).map(x => x[1]).slice(0, 6), inside = e === JER ? places.filter(p => p.city) : [];
  const nb = e.lo == null || e.sea ? [] : close(e);
  return `<div class="ttl"><h2>${esc(e.n)}</h2><span class="ex">${inTE(e)}</span></div>${now}${evs(e.ev)}${al.length ? `<p class="note">也寫作：${al.map(esc).join('、')}</p>` : ''}${c ? `<p class="note">${c}</p>` : ''}${d > 9 && e.c > 1 ? `<p class="note">離耶路撒冷直線約 ${kmt(d)}</p>` : ''}${peopleHere(e)}${waysHere(e)}${twin.length ? `<div class="sec"><h3>同一個地點</h3><div class="chips">${twin.map(p => chip(p)).join('')}</div></div>` : ''}${beside.length ? `<div class="sec"><h3>就在旁邊</h3><div class="chips">${beside.map(p => chip(p)).join('')}</div></div>` : ''}${inside.length ? `<div class="sec"><h3>耶路撒冷城裡和城邊</h3>${chipsMore(inside, 9)}</div>` : ''}${nb.length ? `<div class="sec"><h3>附近的聖經地點</h3><div class="chips">${nb.map(([d, p]) => chip(p, kmt(d))).join('')}</div></div>` : ''}${verseList(e.vs, '聖經裡提到它')}`;
}
const find1 = n => areas.find(a => a.n === n) || areas.find(a => a.v.includes(n));
const insList = (e, l) => l.map(id => E.get('p=' + id)).filter(Boolean);
function cardArea(e) {
  const al = e.v.filter(v => !v.startsWith(e.n.slice(0, 2)) || v.length < e.n.length).filter(v => v !== e.n).slice(0, 4), l = insList(e, e.ins);
  return `<div class="ttl"><h2>${esc(e.n)}</h2><span class="ex">${inTE(e)}</span></div>${e.today ? `<div class="now">現在<span class="sign">${esc(e.today)}</span></div>` : ''}${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}${evs(e.ev)}${al.length ? `<p class="note">也寫作：${al.map(esc).join('、')}</p>` : ''}${peopleHere(e)}${waysHere(e)}${l.length ? `<div class="sec"><h3>這裡面的聖經地點</h3>${chipsMore(l, 12)}</div>` : ''}${verseList(e.vs, '聖經裡提到它')}`;
}
function cardLand(c) {
  const a = c.a, own = a && flat(a.n) !== flat(c.n), reg = (c.reg || '').split(/[、；]/).filter(Boolean).filter(n => !(a && (n === a.n || n === c.n))), l = insList(c, c.ins), seen = new Set(c.ev.map(e => e[0])), ev = [...c.ev, ...(a ? a.ev.filter(e => !seen.has(e[0])) : [])];
  return `<div class="ttl"><h2 class="td">${esc(c.n)}</h2><span class="ex">${['palestine', 'gaza-strip', 'golan'].includes(c.id) ? '現在的地方' : '現在的國家'}</span></div>${own ? `<p class="note" style="margin-top:2px">聖經裡寫「${esc(a.n)}」${a.v.filter(v => flat(v) !== flat(c.n)).length ? `，舊版寫「${a.v.filter(v => flat(v) !== flat(c.n)).slice(0, 2).join('」「')}」` : ''}</p>` : ''}${a?.note && !own ? `<p class="note">${esc(a.note)}</p>` : ''}${reg.length ? `<div class="sec"><h3>聖經裡，這裡叫</h3><div class="chips">${reg.map(n => { const r = find1(n) || places.find(p => p.n === n) || places.find(p => p.v.includes(n)); return r ? chip(r.c?.t === 'c' ? r.c : r) : `<span class="chip" style="background:none">${esc(n)}</span>`; }).join('')}</div></div>` : ''}${evs(ev)}${peopleHere(c)}${waysHere(c)}${l.length ? `<div class="sec"><h3>這裡的聖經地點</h3>${chipsMore(l, 14)}</div>` : reg.length || ev.length ? '' : '<p class="note">這張地圖上，沒有聖經地點在這個國家。</p>'}${a ? verseList(a.vs, `聖經裡提到${esc(a.n)}`) : ''}`;
}
function cardTown(e) { const nb = close(e, 6, 220); return `<div class="ttl"><h2 class="td">${esc(e.n)}</h2><span class="ex">現在的城市，${esc(e.co)}　${esc(e.lat)}</span></div>${nb.length ? `<div class="sec"><h3>附近的聖經地點</h3><div class="chips">${nb.map(([d, p]) => chip(p, kmt(d))).join('')}</div></div>` : ''}`; }
const cardWater = e => `<div class="ttl"><h2>${esc(e.n)}</h2><span class="ex">現在的名字</span></div><p class="note">畫在地圖上幫你認位置。</p>`;
const inPoly = (g, lo, la) => { for (const p of g.coordinates) { let c = false; for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x, y] = r[i], [u, v] = r[j]; if (y > la !== v > la && lo < (u - x) * (la - y) / (v - y) + x) c = !c; } if (c) return true; } return false; };
function cardAt(s) {
  const c = lands.find(c => c.poly && inPoly(shape(c.poly), s.lo, s.la)), h = a => inPoly(shape(a.poly), s.lo, s.la), N = areas.filter(a => (a.te & 1) && !a.c && a.id !== 'ara' && h(a)), O = areas.filter(a => a.te === 2 && !['can', 'riv', 'isr', 'jda'].includes(a.id) && !a.c && h(a)), nb = close({ lo: s.lo, la: s.la }, 5, 320);
  if (!c && !N.length && !O.length) return null;
  return `<div class="ttl"><h2>這裡是</h2>${c ? `<button type="button" class="sign" data-go="${c.key}">${esc(c.n)}</button>` : ''}</div>${N.length ? `<div class="sec"><h3>新約時候叫</h3><div class="chips">${N.map(a => chip(a)).join('')}</div></div>` : ''}${O.length ? `<div class="sec"><h3>舊約時候叫</h3><div class="chips">${O.map(a => chip(a)).join('')}</div></div>` : ''}${nb.length ? `<div class="sec"><h3>最近的聖經地點</h3><div class="chips">${nb.map(([d, p]) => chip(p, kmt(d))).join('')}</div></div>` : ''}`;
}
const routeOf = k => routes.find(r => r.k === k), groupOf = k => k in TRIP ? k : routeOf(k)?.g || 'P';
/** where it is today, in small letters beside the name; never empty */
const todayOf = t => t.td || (!t.p ? '' : t.p.city ? '耶路撒冷' : t.p.t === 'c' || nowIn(t.p) === t.p.n || t.p === JER ? '現在也叫這個名字' : nowIn(t.p));
const stopNow = t => `<small${t.p && !t.td && unsure(t.p) ? ' class="q"' : ''}>${esc(todayOf(t))}</small>`;
const BOAT = r => r.g === 'SO' ? '，有一段走海路' : '，有一段坐船';
const stopRow = (r, t) => `<li><button type="button" data-st="${r.k}.${t.i}" style="${two(r.col)}" aria-current="${!!cur && cur.r === r && cur.i === t.i}"><span class="k">${t.no}</span><span><b>${esc(t.n)}</b>${stopNow(t)}<span>${esc(t.tx)} ${t.v.split('；').map(x => `<em>${esc(x)}</em>`).join('；')}</span></span></button></li>`;
const gapRow = (r, t) => { const k = t.i ? r.km[t.i - 1] : null; return k ? `<li class="gap">${k.beg ? `從${esc(k.beg.n)}` : ''}${k.sea ? '坐船' : ''}${k.say}${k.some ? BOAT(r) : ''}</li>` : ''; };
const stopList = r => `<ol class="stops">${r.stops.map(t => gapRow(r, t) + stopRow(r, t)).join('')}</ol>`;
const refs = t => t.split('；').map(x => `<span class="nb">${esc(x)}</span>`).join('；');
/** what the lines on the map are worth; l = the parts on the card */
const lineNote = l => {
  if (!l.some(r => r.legs.some(L => L.length))) return ''; const inCity = l.length === 1 && l[0].k === 'j6' ? '咖啡色的線是那時候的城牆，藍色虛線是現在的舊城牆，都只是大概。' : '';
  if (l.length === 1 && gaps(l[0]) > 2) return inCity + '聖經只寫他在哪裡，多半沒有寫怎麼走，所以大多沒有畫線。';
  return inCity + (l.some(dotted) ? `點點的線，是不知道走哪裡的路，只算直線。${l.some(r => r.km.some(k => k && !k.un)) ? '其他的線也只是大概，公里數照線量，實際會再長一點。' : ''}` : '線只是大概的路；公里數照線量，實際會再長一點。');
};
const chap = (b, c) => byChapter.get(b * 1000 + c) || [];
function nextChap(b, c, d) { for (let i = 0; i < 1300; i++) { c += d; if (c < 1) { b--; if (b < 0) return null; c = books[b].ch; } else if (c > books[b].ch) { b++; if (b > 65) return null; c = 1; } if (chap(b, c).length) return [b, c]; } return null; }
/** name of the book and its chapters in one row: the whole book, or only one chapter */
const headBook = (b, t, x, c) => { const B = books[b]; return `<div class="bkh"><div class="ttl"><h2>${t}</h2>${x ? `<span class="ex">${x}</span>` : ''}</div><div class="chs" role="group" aria-label="看整卷，或選一${unit(b)}"><button type="button" data-ch="0" aria-pressed="${!c}">整卷</button>${Array.from({ length: B.ch }, (_, i) => `<button type="button" data-ch="${i + 1}" aria-pressed="${c === i + 1}" ${chap(b, i + 1).length ? '' : 'class="no"'}>${i + 1}</button>`).join('')}</div></div>`; };
/** where a place is today, in one or two words: the town, or else the country */
const signOf = e => e.t === 'p' ? (e.sign && !e.sign.startsWith('湖') ? e.sign : e.co || '') : e.t === 'a' ? (e.today.length < 12 ? e.today : '') : '';
/** the same in full, and never empty: the town and the country, or at least the country */
const nowIn = e => {
  if (e.t === 'c') return e.a && flat(e.a.n) !== flat(e.n) ? `現在叫${e.n}` : '現在的國家'; if (e.t === 'a') return e.short || e.today; if (e.t !== 'p') return e.co || '現在的名字';
  if (e.c === 0) return '地點不知道'; if (e.sea) return e.sg ? `現在叫${e.sg}` : '現在也叫這個名字'; if (e.id === 'mount-hor-1') return '位置不確定，在以色列或約旦';
  const m = /^(?:確切|確實)?位置(?:不知道|不確定)[，；](.+)$/.exec(e.today), h = (m ? m[1] : '').replace(/（.*?）/g, ''), hint = h.length > 16 && e.co ? '' : h, co = e.co && !hint.includes(e.co) ? e.co : '';
  if (e.c === 1) return '位置不確定，' + (hint ? hint + (co ? '，' + co : '') : co ? '大概在' + co : e.today || '只是大概'); if (hint) return hint + (co ? '，' + co : '');
  if (e.same) return e.co || '現在也叫這個名字'; const s = e.sign && !e.sign.startsWith('湖') ? e.sign : ''; return s ? s + (e.co && !s.includes(e.co) ? '，' + e.co : '') : e.co || e.today;
};
const nameOf = e => e.t === 'c' && e.a ? e.a.n : e.n; // the name in the Bible
function cardVerses(s) {
  const B = books[s.b], l = chap(s.b, s.c).filter(([v]) => !s.v1 || (v >= s.v1 && v <= s.v2)), g = new Map(); for (const [v, e] of l) { if (!g.has(v)) g.set(v, []); if (!g.get(v).includes(e)) g.get(v).push(e); }
  const n = new Set(l.map(x => x[1])).size, u = unit(s.b), p = nextChap(s.b, s.c, -1), q = nextChap(s.b, s.c, 1), t = (r, w) => r ? `<button type="button" class="chip" data-vs="${books[r[0]].ab}${r[1]}">${w} ${books[r[0]].ab} ${r[1]}</button>` : '';
  return `${headBook(s.b, `${B.full} ${s.c}${s.v1 ? `:${s.v1}${s.v2 > s.v1 ? '–' + s.v2 : ''}` : ' ' + u}`, '', s.c)}<p class="sub">${n ? `提到 ${n} 個地方，地圖上都亮起來了` : '這裡沒有提到地圖上的地名'}</p>${n ? '' : `<p class="sub side">${readBtn(s)}</p>`}${n ? `<ul class="ch">${[...g].map(([v, x]) => `<li><span class="n">${v}</span><div class="chips">${x.map(e => chip(e, signOf(e))).join('')}</div></li>`).join('')}</ul>` : ''}${s.v1 ? `<div class="pg"><button type="button" class="chip" data-ch="${s.c}">看整${u}</button></div>` : ''}<div class="pg">${t(p, '‹')}${t(q, '›').replace(/^(<button[^>]*>)› (.*)<\/button>$/, '$1$2 ›</button>')}</div>`;
}
/** 1, 2, 3, 5 -> 1–3、5 */
const runs = (l, sep = '、') => { const o = []; for (const c of l) { const r = o[o.length - 1]; if (r && r[1] === c - 1) r[1] = c; else o.push([c, c]); } return o.map(([a, b]) => a === b ? a : b === a + 1 ? a + sep + b : `${a}–${b}`).join(sep); };
/** names that stand in a book but are not meant as a place on the map */
const ASIDE = { 59: '5:13 的「巴比倫」，多半認為是指羅馬，所以沒有標。', 65: '「巴比倫大城」多半認為是比喻，所以沒有標。' };
function cardBook(b) {
  const B = books[b], l = inBook(b), u = unit(b), row = x => `<li><button type="button" data-go="${esc(x.e.key)}"><span class="mk"><i class="${dotcls(x.e)}"></i></span><span><b>${esc(nameOf(x.e))}</b><small${unsure(x.e) || x.e.c === 0 ? ' class="q"' : ''}>${esc(nowIn(x.e))}</small><span>第 ${runs(x.ch)}\u00a0${u}</span></span></button></li>`, N = 12;
  return `${headBook(b, B.full, `${B.ch} ${u}`, 0)}<p class="sub">${l.length ? `整卷提到 ${l.length} 個地方　${l.length > 4 ? key_('d', '越大，提到越多次') : ''}` : '這卷書沒有提到地圖上的地名'}</p>${l.length ? '' : `<p class="sub side">${readBtn({ t: 'b', b })}</p>`}${l.length ? `<ul class="stops bk">${l.slice(0, N).map(row).join('')}</ul>${l.length > N ? `<div class="pg"><button type="button" class="more" data-more>還有 ${l.length - N} 個</button></div><ul class="stops bk" hidden>${l.slice(N).map(row).join('')}</ul>` : ''}` : ''}${ASIDE[b] ? `<p class="note">${ASIDE[b]}</p>` : ''}${peopleIn(b)}`;
}
/** the books to choose from */
const cardList = k => `<div class="ttl"><h2>${HALF[k]}</h2><span class="ex">${k === 'O' ? 39 : 27} 卷</span></div><p class="sub">選一卷書，看它提到哪些地方</p>${KINDS[k].map(([n, x, y]) => `<div class="sec"><h3>${n}</h3><div class="chips">${books.slice(x, y + 1).map(B => `<button type="button" class="chip" data-go="b=${B.ab}" ${inBook(B.i).length ? '' : 'disabled'}>${B.full}</button>`).join('')}</div></div>`).join('')}<p class="note">${k === 'N' ? '灰色的沒有提到地名。地圖的顏色是羅馬的省；放大以色列，看得到加利利、撒瑪利亞、猶太。' : '地圖的顏色是舊約時候的國；放大以色列，看得到各支派的地。'}</p>`;
const cardScan = s => { const l = s.list; return `<div class="ttl"><h2>這段話裡的地名</h2></div><p class="sub">找到 ${l.length} 個，地圖上都亮起來了</p><ul class="stops">${l.map(e => { const m = nowIn(e), x = e.ev?.[0] || e.a?.ev?.[0]; return `<li><button type="button" data-go="${esc(e.key)}"><span class="mk"><i class="${dotcls(e)}"></i></span><span><b>${esc(nameOf(e))}</b><small>${esc(m)}</small>${x ? `<span>${esc(x[0])}</span>` : ''}</span></button></li>`; }).join('')}</ul>`; };
const dotted = r => r.legs.some(L => L.some(p => p.t === 'u'));
/** "27 km from the stop before" */
const wayLine = (r, i) => { const w = wayTo(r, i); return w ? `<p class="leg">${w.beg ? `從${esc(w.from.n)}${w.sea ? '坐船' : ''}` : w.sea ? `從上一站（${esc(w.from.n)}）坐船` : `離上一站（${esc(w.from.n)}）`}${w.say.replace(/約 (.+)$/, '約 <b>$1</b>')}${w.some ? BOAT(r) : ''}</p>` : ''; };
/** one stop of somebody's way: where that is today, what happened there, and what else he did at this place */
function cardStop(r, t) {
  const p = t.p, T = TRIP[r.g], doubt = p && /不確定|不知道/.test(p.today), today = (s, x = '') => `<div class="now">現在<span class="sign">${esc(s)}</span>${esc(x)}</div>`;
  const where = t.td ? today(t.td) : !p ? '' : p.t === 'c' || (p.t === 'a' && p.today === p.n) ? `<div class="now">現在也叫<span class="sign">${esc(p.n)}</span></div>` : p.t === 'a' ? today(p.today) : p.city ? today('耶路撒冷', '城裡') : p.sea ? (p.sg ? `<div class="now">現在叫<span class="sign">${esc(p.sg)}</span></div>` : '<div class="now">現在也叫這個名字</div>') : doubt ? `<div class="now">${esc(p.today)}</div>` : p.same || p.sign ? today(p.same ? p.n : p.today || p.sign, p.co) : p.co || p.today ? today(p.co || p.today, p.co ? p.today.replace(/^就在/, '') : '') : '';
  const note = t.note || (p && p.t === 'p' && !t.own && p.c < 2 && !doubt ? '位置不確定，這裡標的只是其中一種說法。' : ''), also = p ? wasAt(r.g, p).filter(([q, u]) => q !== r || u !== t) : [];
  return `<div class="ttl"><h2>${esc(t.n)}</h2><span class="ex">${T.who}：${r.n}，第 ${t.no} 站</span></div>${where}${wayLine(r, t.i)}<ul class="ev" style="${two(r.col, 'mark')}"><li>${esc(t.tx)} ${t.v.split('；').map(rlink).join(' ')}</li></ul>${note ? `<p class="note">${esc(note)}</p>` : ''}<div class="pg">${p ? `<button type="button" class="chip" data-go="${esc(p.key)}">看${esc(p.n)}</button>` : ''}<button type="button" class="chip" data-go="r=${r.k}">看這一段</button></div>${also.length ? `<div class="sec"><h3>${T.who}在這裡，還有</h3>${chipsMore(also, 8, chipStop, '站')}</div>` : ''}<details><summary>這一段全部 ${r.stops.length} 站</summary>${stopList(r)}</details>`;
}
/** the 42 camps of Numbers 33, under the whole way of Moses */
const campList = () => `<details><summary>民數記 33 章記的 42 個地方</summary><p class="note" style="margin-top:0">從蘭塞到摩押平原，一站一站都有名字。淺色的，位置不確定，或是根本不知道在哪裡。</p><div class="camps">${camps.map((c, i) => `<button type="button" class="chip${c.p.c < 2 ? ' dim' : ''}" data-go="${esc(c.p.key)}"><small>${i + 1}</small>${esc(c.n)}</button>`).join('')}</div></details>`;
/** somebody's way: his name on top, then the buttons (one part, or all of them), then what belongs to it: one part with all its stops, or one row for each part, which opens its stops */
const unfolded = new Set();
function cardWay(s) {
  const r0 = routeOf(s.k); if (r0 && s.i != null) return cardStop(r0, r0.stops[s.i]);
  const T = TRIP[s.g], on = ofGroup(s.g).filter(r => s.on.includes(r.k)), b = (k, n, c, p) => `<button type="button" data-rt="${k}" aria-pressed="${!!p}" style="${two(c)}"><i></i>${n}</button>`;
  const head = `${twoSides(T.who, 1)}<div class="rts" role="group" aria-label="看其中一段，或全選">${b(s.g, '全選', '#1c5563', s.all)}${ofGroup(s.g).map(r => b(r.k, shortOf(r), r.col, s.on.includes(r.k))).join('')}</div>`;
  if (!on.length) return `${head}<p class="note" style="margin-top:14px">點一段，就看那一段；點「全選」，整條路一起看。</p>`;
  const note = r => `<p class="note">${esc(r.about)}。${lineNote([r])}</p>`;
  if (on.length === 1) { const r = on[0]; return `${head}<h3 class="part" style="${two(r.col)}"><b>${r.n}</b><small>${refs(r.ref)}</small></h3><p class="side">${SEE}<span class="leg">${sumText(r)}</span></p>${note(r)}${stopList(r)}`; }
  const row = r => `<details class="pt" data-p="${r.k}" style="${two(r.col)}"${unfolded.has(r.k) ? ' open' : ''}><summary><i></i><span><b>${r.n}</b><small>${refs(r.ref)}</small></span><span class="n">${r.stops.length} 站</span></summary>${sumText(r) ? `<p class="leg">${sumText(r)}</p>` : ''}<p class="note">${esc(r.about)}。${gaps(r) > 2 ? lineNote([r]) : ''}</p>${stopList(r)}</details>`;
  return `${head}<p class="side" style="margin-top:12px">${SEE}</p>${s.all ? `<p class="note">${T.ref}。${T.d}</p>` : ''}<div class="pts">${on.map(row).join('')}</div>${s.all && s.g === 'MS' ? campList() : ''}<p class="note">${lineNote(on)}</p>`;
}

/* ------------------------------------------------------------------ moving between cards */
const sheet = $('#sheet'), body = $('#body'), foot = $('#foot'), q = $('#q'), sug = $('#sug');
let now = null, depth = 0, level = 0, mute = null /* what to do after a step back that only tidies up */, snap = 'half'; // level: how many steps the browser's own back key has to go to reach the empty map
const bare = !location.hash && !location.search.includes('q='); try { history.replaceState({ d: 0, l: 0 }, ''); } catch { }
/** a way on the card: g = whose, on = the parts that are drawn (one of them, all of them, or nothing), all = the whole way, k and i = the part and the stop on the card.
    from: the way that is on the card now; when the whole way is open there, it stays open */
const way = (k, i = null, from = null) => {
  const r = routeOf(k), g = groupOf(k), all = !r || (from?.t === 'r' && from.g === g && from.all) ? 1 : 0; return { t: 'r', g, k: r ? k : g, i: r ? i : null, all, on: all ? partsOf(g) : [k] };
}, noWay = g => ({ t: 'r', g, k: g, i: null, all: 0, on: [] });
/** a button above a way: only this part, or all of them; once more on the same button: nothing */
function press(k) { unfolded.clear(); return (k === now.g ? now.all : !now.all && now.on[0] === k) ? noWay(now.g) : way(k); }
/** the part after this one, or before it */
const partBy = (s, n) => { const l = partsOf(s.g); return l[l.indexOf(s.k) + n] || ''; };
/** the next stop, or the last one; where a part ends, the next part goes on */
function stepTo(n) {
  const i = now.i + n; if (routeOf(now.k).stops[i]) return way(now.k, i, now); const k = partBy(now, n); return k ? way(k, n > 0 ? 0 : routeOf(k).stops.length - 1, now) : null;
}
/** in the address: r=da2 one part, r=da2.5 a stop of it, r=DA the whole way, r=DA+da2.5 a stop while the whole way is open, r=DA.0 nothing chosen */
const wayKey = s => 'r=' + (s.i != null ? `${s.all ? s.g + '+' : ''}${s.k}.${s.i + 1}` : s.on.length ? s.k : s.g + '.0');
/** the Exodus had a tab and keys of its own before it went to Moses */
const OLDKEY = { E: 'MS', a: 'ms2', b: 'ms4', c: 'ms5', d: 'ms6' };
function readWay(v) {
  const [a, n] = v.split('.'), l = a.split(/[+ ]/).map(k => OLDKEY[k] || k), k = l[l.length - 1], r = routeOf(k); if (!r) return n === '0' && k in TRIP ? noWay(k) : way(k);
  return way(k, n && !(a in OLDKEY) ? Math.min(r.stops.length, Math.max(1, +n || 1)) - 1 : null, l.includes(r.g) ? way(r.g) : null);
}
const keyOf = s => !s ? '' : s.t === 'M' ? 'm=人物' : s.t === 'm' ? s.p.key + (s.i != null ? `/${s.i + 1}` : '') : s.t === 'e' ? s.e.key : s.t === 'v' ? `v=${books[s.b].ab}${s.c}${s.v1 ? ':' + s.v1 + (s.v2 > s.v1 ? '-' + s.v2 : '') : ''}` : s.t === 'b' ? `b=${books[s.b].ab}` : s.t === 'B' ? `b=${HALF[s.k]}` : s.t === 'r' ? wayKey(s) : s.t === 's' ? `q=${s.txt.slice(0, 400)}` : s.t === 'at' ? `at=${s.lo.toFixed(3)},${s.la.toFixed(3)}` : '';
function parse(h) {
  h = decodeURIComponent(h.replace(/^#/, '')); if (!h) return null; if (h === 'm=人物') return { t: 'M' }; if (h.startsWith('m=')) { const [a, n] = h.split('/'), p = E.get(a); return p ? { t: 'm', p, i: n && p.rows[n - 1]?.e?.lo != null ? n - 1 : null } : null; } if (E.has(h)) return { t: 'e', e: E.get(h) }; const i = h.indexOf('='), k = h.slice(0, i), v = h.slice(i + 1);
  if (k === 'b' && (v === HALF.O || v === HALF.N)) return { t: 'B', k: v === HALF.O ? 'O' : 'N' };
  if (k === 'v' || k === 'b') { const r = readRef(v) || books.filter(b => b.ab === v).map(b => ({ b: b.i }))[0]; return r && !r.bad ? r.c ? { t: 'v', ...r } : { t: 'b', b: r.b } : null; }
  if (k === 'r') return readWay(v);
  if (k === 'at') { const [lo, la] = v.split(',').map(Number); return isFinite(lo + la) ? { t: 'at', lo, la } : null; }
  if (k === 'q') return ask(v); return null;
}
/** what people remember: [words, the stop or the part where it happened] */
const WORDS = [[/降生|出生|馬槽|博士|博學之士/, 'j1.1'], [/西面|亞拿|獻給主|獻嬰/, 'j1.2'], [/逃.*埃及|逃難/, 'j1.3'], [/十二歲/, 'j1.5'], [/受洗|施洗/, 'j2.2'], [/試探/, 'j2.3'], [/水變酒|變水為酒|婚宴|娶親/, 'j2.4'], [/潔淨聖殿/, 'j2.6'], [/尼哥德慕/, 'j2.6'], [/撒瑪利亞(的)?婦人|撒馬利亞(的)?婦人|活水/, 'j2.7'], [/大臣/, 'j2.8'], [/三十八年/, 'j2.9'], [/呼召/, 'j3.2'], [/登山寶訓|八福|主禱文/, 'j3.3'], [/^(?!.*(撒勒法|[麵面油])).*寡婦/, 'j3.4'], [/風浪|暴風/, 'j3.5'], [/豬群|群鬼/, 'j3.6'], [/葉魯|睚魯/, 'j3.7'], [/五餅|二魚|五千人/, 'j3.8'], [/海面上走|水面上走|走在?水面|履海/, 'j3.9'], [/生命的?糧/, 'j3.11'], [/迦南婦人/, 'j4.2'], [/四千人|七個?餅/, 'j4.4'], [/永生(神|上帝)的?兒子/, 'j4.7'], [/變像|改變形像|登山變/, 'j4.8'], [/誰(為|最)大|丁稅|聖殿的?稅/, 'j4.9'], [/住棚節/, 'j5.3'], [/馬大/, 'j5.4'], [/獻殿節|修殿節/, 'j5.5'], [/拉撒路/, 'j5.7'], [/痲瘋/, 'j5.9'], [/小孩子/, 'j5.10'], [/撒該|巴底買/, 'j5.11'], [/香膏/, 'j5.12'], [/和散那|騎驢|驢駒|棕(樹|枝)/, 'j6.2'], [/潔淨聖殿/, 'j6.3'], [/末後|末世/, 'j6.4'], [/最後的?晚餐|馬可樓|洗腳|聖餐|樓上/, 'j6.5'], [/被捉|被捕|猶大賣/, 'j6.6'], [/該亞法|大祭司的?家|不認主|雞叫|三次不認/, 'j6.7'], [/彼拉多|總督府/, 'j6.8'], [/十字架|受難|受死/, 'j6.9'], [/復活(?!節)|空墳墓|埋葬|園子裡?的?墳墓/, 'j6.10'], [/兩個門徒/, 'j7.1'], [/多馬/, 'j7.2'], [/你愛我|一百五十三/, 'j7.3'], [/大使命|萬民/, 'j7.4'], [/升天/, 'j7.5'],
  [/離開(吾珥|本地|家鄉)/, 'ab1.1'], [/羅得.*分開|分開.*羅得/, 'ab1.6'], [/救(回|出)?羅得|三百一十八/, 'ab2.4'], [/麥基洗德|撒冷王/, 'ab2.5'], [/三個?(客人|天使)|接待(客人|客旅|天使)/, 'ab2.6'], [/亞比米勒/, 'ab3.2'], [/獻(上)?以撒|公羊代替|耶和華以勒/, 'ab3.4'], [/天梯|梯子/, 'jc1.2'], [/拉班/, 'jc1.3'], [/摔跤|改名(叫)?以色列/, 'jc2.4'], [/以掃.*(和好|見面)|和好.*以掃/, 'jc2.5'], [/拉結(的)?(墓|過世|難產|死)/, 'jc2.8'],
  [/彩衣/, 'jo1.1'], [/賣(掉)?約瑟|約瑟被賣|丟(在|進)坑/, 'jo1.3'], [/法老的?夢|解夢|宰相|七個?(豐|荒)年|波提乏/, 'jo1.4'], [/骸骨/, 'jo2.5'],
  [/蒲草箱|法老女兒|放在?(尼羅)?河邊/, 'ms1.1'], [/打死埃及人/, 'ms1.2'], [/荊棘/, 'ms1.3'], [/十(樣)?災|逾越節|蝗蟲|擊殺長子/, 'ms2.1'], [/雲柱|火柱/, 'ms2.4'], [/過紅海|紅海分開|分開紅海/, 'ms2.6'], [/苦水/, 'ms3.2'], [/嗎哪|鵪鶉/, 'ms3.5'], [/磐石|亞瑪力人?打仗/, 'ms3.7'], [/十誡/, 'ms3.9'], [/金牛/, 'ms3.10'], [/臉上?發光/, 'ms3.11'], [/會幕/, 'ms3.12'], [/數點百姓/, 'ms3.13'], [/七十個?長老/, 'ms4.2'], [/十二個?探子|窺探|^探子$/, 'ms4.4'], [/可拉(反對|黨|叛)?$/, 'ms5.3'], [/亞倫杖|杖發芽/, 'ms5.4'], [/磐石/, 'ms5.6'], [/銅蛇|火蛇/, 'ms6.3'], [/西宏/, 'ms6.7'], [/^噩$|巴珊王/, 'ms6.8'], [/巴蘭(祝福|驢|詛咒)/, 'ms6.9'], [/重講律法/, 'ms6.11'], [/立約書亞|接續摩西/, 'ms6.12'], [/看見應許|摩西(過世|死|去世)/, 'ms6.13'], [/^曠野$|曠野四十年|[飄漂]流/, 'ms5'], [/四十二(站|個(地方|營))|以色列人(路線|走)/, 'MS'], [/出埃及(?!記)/, 'ms2'],
  [/喇合|探子/, 'js1.1'], [/過約旦河/, 'js1.2'], [/十二塊石頭/, 'js1.3'], [/城牆(倒|塌)|繞城/, 'js1.4'], [/亞干/, 'js1.5'], [/基遍人/, 'js2.1'], [/(太陽|日頭)(停|不動)|月亮停/, 'js2.2'], [/冰雹/, 'js2.3'], [/五個?王/, 'js2.4'], [/分地|拈鬮|抽籤/, 'js4.2'], [/我和我家|至於我/, 'js4.3'],
  [/叫撒母耳|呼喚撒母耳|僕人敬聽/, 'sm1.2'], [/到如今/, 'sm2.2'], [/要(一個)?王|立王/, 'sm3.1'], [/膏掃羅/, 'sa1.3'], [/膏掃羅/, 'sm3.2'], [/膏大衛/, 'da1.1'], [/膏大衛/, 'sm3.8'], [/聽命/, 'sm3.6'], [/烏鴉/, 'el1.3'], [/寡婦的?[麵面油]|撒勒法的?寡婦/, 'el1.4'], [/巴力的?先知|四百五十|降(下)?火|火從天/, 'el1.5'], [/羅騰樹/, 'el2.2'], [/(微小|細小|輕微|細微).*聲音/, 'el2.3'], [/拿伯|葡萄園/, 'el3.1'], [/旋風|^(以利亞)?升天$/, 'el3.6'], [/^外衣$/, 'es1.5'], [/鹽.*水|壞水/, 'es1.6'], [/禿頭|母熊/, 'es1.7'], [/書念的?婦人/, 'es2.2'], [/二十個?(大麥)?餅/, 'es2.3'], [/乃縵/, 'es2.4'], [/斧頭/, 'es2.5'], [/火車火馬/, 'es2.6'], [/哈薛/, 'es2.9'],
  [/彼得的?岳母/, 'pe1.4'], [/水面上?走|走在水面|海面上?走|履海/, 'pe1.5'], [/不認主|雞叫|三次不認/, 'pe1.7'], [/你愛我/, 'pe1.8'], [/五旬節/, 'pe2.1'], [/美門|瘸腿/, 'pe2.2'], [/以尼雅/, 'pe2.5'], [/大比大|多加|大布/, 'pe2.6'], [/哥尼流/, 'pe2.7'], [/天使救|出監|鐵鏈/, 'pe2.9'], [/耶路撒冷(的)?會議/, 'pe2.10'],
  [/找驢/, 'sa1.1'], [/拿轄|雅比被圍/, 'sa1.8'], [/亞甲/, 'sa2.7'], [/交鬼|招魂/, 'sa4.2'], [/掃羅(之死|死)/, 'sa4.3'], [/彈琴/, 'da1.2'], [/歌利亞|甩石|五塊石子/, 'da1.4'], [/聖餅|陳設餅/, 'da2.2'], [/裝瘋|裝瘋子/, 'da2.3'], [/衣角|衣襟|大衛.*山洞/, 'da2.10'], [/拿八|亞比該/, 'da2.11'], [/水瓶/, 'da2.12'], [/大衛城/, 'da4.3'], [/約櫃|烏撒/, 'da4.5'], [/跳舞/, 'da4.6'], [/押沙龍(造反|叛變|叛亂)?$/, 'da5.1'], [/示每/, 'da5.3'], [/巴西萊/, 'da5.6'], [/禾場|阿珥楠/, 'da5.9'], [/求智慧/, 'so1.2'], [/(蓋|建|造)(聖)?殿|所羅門聖殿/, 'so1.3'], [/香柏木|木筏/, 'so2.1'], [/俄斐|船隊|檀香木/, 'so3.1'], [/示巴女王|南方女王|難題/, 'so4.1'], [/王膳|素菜/, 'dn1.2'], [/大像|解夢/, 'dn1.3'], [/火窯|金像|沙得拉|米煞/, 'dn1.4'], [/大樹夢|大樹/, 'dn1.5'], [/公綿羊|公山羊/, 'dn1.6'], [/牆上字|寫字|彌尼|伯沙撒/, 'dn1.7'], [/獅子坑|獅子洞/, 'dn2.1'], [/細麻衣/, 'dn2.2'],
  [/士求保羅信/, '1.4'], [/被石頭打/, '1.8'], [/選立?長老/, '1.12'], [/馬其頓人?異象|過來幫助我們/, '2.7'], [/獄(卒|警)/, '2.10'], [/亞略巴古/, '2.15'], [/(製造|織|做)帳棚/, '2.16'], [/掉下樓|樓上掉/, '3.7'], [/長老道別/, '3.12'], [/囚兩年/, '4.3'], [/狂風|友拉革羅/, '4.9'], [/船難|擱淺|沉船|毒蛇/, '4.10'], [/^(宣教|傳道|佈道)?(旅行|旅程)$|宣教|佈道/, 'P'], [/往羅馬/, '4'], [/福音書|腳蹤/, 'J']];
/** a row in the search results: a stop, a part, or the whole way of somebody */
const wayRow = k => {
  const s = readWay(k), r = routeOf(s.k), T = TRIP[s.g], t = r && s.i != null ? r.stops[s.i] : null, l = ofGroup(s.g);
  return { ic: T.ic, mk: 'v', ...(t ? { n: t.h, d: `${T.who}，${t.n}，${t.v.split('；')[0]}`, s } : r ? { n: `${T.who}：${r.n}`, d: `${r.ref}，${r.stops.length} 站`, s } : { n: T.n, d: `分成 ${l.length} 段：${l.map(shortOf).join('、')}`, s: way(l[0].k) }) };
};
/** things that are not one place: an event, somebody's way or a part of it, the seven churches, the cities of refuge */
function topics(v) {
  const f = flat(v), o = [], everybody = { ic: '人', mk: 'v', n: '人物的路線', d: WAYS.map(g => TRIP[g].who).join('、'), s: { t: 'M' } };
  if (/人物/.test(f) && f.length < 9) return [/路線|行程|旅程|地圖/.test(f) ? everybody : { ...everybody, n: '人物', d: `${people.length} 位，選一個人看他的家鄉和大事` }];
  if (/七(個)?教會/.test(f)) o.push({ ic: '經', mk: 'v', n: '七個教會', d: '啟 1:11，點這裡全部亮起來', s: { t: 'v', b: 65, c: 1, v1: 11, v2: 11 } });
  if (/逃城|庇護城/.test(f)) o.push({ ic: '經', mk: 'v', n: '六座逃城', d: '書 20:7–8，點這裡全部亮起來', s: { t: 'v', b: 5, c: 20, v1: 7, v2: 8 } });
  const who = WAYS.filter(g => (f.includes(TRIP[g].who) || (TRIP[g].also && f.includes(TRIP[g].also))) && !/雅各[書井]|以利亞撒/.test(f)), ks = new Set();
  // what happened; with somebody's name only what belongs to him
  if (f.length < 12) for (const [x, k] of WORDS) if (x.test(f) && (!who.length || who.includes(groupOf(k.split('.')[0])))) ks.add(k);
  // a part by its name: 第二次旅行, 保羅第二次, 摩西出埃及
  const part = (r, x, n) => x.length > n && [r.n, shortOf(r)].some(y => flat(y).includes(x)), rest = g => [TRIP[g].who, TRIP[g].also || ''].reduce((a, n) => a.replace(n, ''), f).replace(/路線圖?|行程|旅程|地圖|走過(地方|路)?/g, '');
  for (const r of routes) if (flat(r.n) === f || (who.length ? who.includes(r.g) && part(r, rest(r.g), 1) : part(r, f, 2))) if (![...ks].some(k => k.split('.')[0] === r.k)) ks.add(r.k);
  for (const g of who) ks.add(g); for (const k of ks) o.push(wayRow(k));
  if (!ks.size && /路線|行程|旅程|地圖/.test(f)) o.push(everybody); return o;
}
/** a place, or a person */
const asked = e => e.t === 'm' ? { t: 'm', p: e, i: null } : { t: 'e', e };
const sameName = (x, f) => !!x.e && x.e.t !== 'm' && (x.sc ?? x.s) > 98 && flat(x.e.n) === f;
/** the best answer to what was typed */
function ask(txt) {
  const r = readRef(txt); if (r && !r.bad) return r.c ? { t: 'v', ...r } : { t: 'b', b: r.b };
  const l = scan(txt), f = flat(txt); if (l.length > 1 && (f.length > 8 || /[，。、；,;\s]/.test(txt.trim()))) return { t: 's', txt, list: l };
  const [a] = lookup(txt); if (a && ((a.e.t === 'm' && a.s > 98) || sameName(a, f))) return asked(a.e); const [tp] = topics(txt); if (tp) return tp.s; if (a) return asked(a.e); return l.length ? { t: 'e', e: l[0] } : null;
}
const markOf = p => [p.b, p.c, p.l, p.t];
function go(s, push = true) {
  if (!s.move && q.value) { q.value = ''; $('#clr').hidden = true; } // the box only keeps what led to this card
  // on a phone there is only room for one of them, the text or the card: the text stays when what comes next has a text of its own
  const over = rdOn && !wide.matches, stay = over && passageOf(s)[1], old = history.state || {};
  const k = '#' + encodeURI(keyOf(s)); if (push && (now || rdOn)) { const c = map.getCenter(); try { history.replaceState({ ...old, top: body.scrollTop, ...(rdOn ? { rt: rb.scrollTop } : {}), ...(now && seen_ ? { cam: [c.lng, c.lat, map.getZoom()] } : {}) }, ''); } catch { } } if (push) { if (now) depth++; level++; }
  try { history[push ? 'pushState' : 'replaceState']({ d: depth, l: level, ...(stay ? { rd: markOf(rd), ...(push ? {} : { own: old.own }) } : {}) }, '', k === '#' ? location.pathname : k); } catch { }
  if (over && !stay) textOn(false, true); show(s); tell(s);
}
addEventListener('popstate', e => {
  if (mute) { const f = mute; mute = null; return f(); } const st = e.state || {}, R = !wide.matches && st.rd, s = parse(location.hash); depth = st.d || 0; level = st.l || 0;
  if (!wide.matches && (R || rdOn)) {
    const same = keyOf(now) === keyOf(s), [t, sure] = passageOf(s); rdFor = sure ? t : ''; if (R) rd = { b: R[0], c: R[1], l: R[2], t: R[3] }; textOn(!!R, !same); if (!same) show(s, true); if (R) load(rd, st.rt ?? null); if (same) return;
  } else show(s, true);
  if (st.top) body.scrollTop = st.top; const c = st.cam; if (c && seen_) { goal = { center: { lng: c[0], lat: c[1] }, zoom: c[2] }; map.easeTo({ center: [c[0], c[1]], zoom: c[2], duration: calm.matches ? 0 : 700 }); if (!seen_.way) sideNote(seen_.l); }
});
/** the tab that belongs to what is on the card: people and their ways have one of their own */
const lightTab = () => { const g = now?.t === 'r' ? now.g : now?.t === 'm' ? ownG(now.p) || 'M' : '', m = g ? (g === 'J' || g === 'P' ? g : 'M') : now?.t === 'M' ? 'M' : mode; for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', b.dataset.m === m); };
function setMode(m, g) {
  mode = m; tone = m === 'W' ? TRIP[g].tone : ''; lightTab(); const t = tone || m, nt = ['N', 'J', 'P'].includes(t), vis = (k, on) => map.setLayoutProperty(k, 'visibility', on ? 'visible' : 'none'); if (!map.getLayer('tint-all')) return;
  for (const k of ['jer-city', 'jer-wall', 'jer-wall2']) vis(k, nt); for (const k of ['jer-old', 'jer-temple', 'jer-kidron']) vis(k, !(m === 'O' || (k === 'jer-temple' && m === 'W' && !nt))); for (const k of TINTS) vis('tint-' + k, k === t); for (const k of ['N', 'O']) vis('tint2-' + k, k === t);
}
let baseMode = 'all';
/** the shape of a land, a river or a lake, to draw it as chosen */
function outline(e) {
  const a = e.t === 'c' ? shape(e.poly) : e.t === 'a' ? shape(e.poly) : e.t === 'p' && ['r', 'v'].includes(e.k) ? shape(regionOf(e)) : null;
  if (a) { const A = a.coordinates.map(p => { let v = 0; const r = p[0]; for (let i = 1; i < r.length; i++) v += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return Math.abs(v); }), m = Math.max(...A) * .012, cut = f => ({ type: 'MultiPolygon', coordinates: a.coordinates.filter((_, i) => f(A[i])) }); return [feat(cut(v => v >= m)), feat(cut(v => v < m), { small: 1 })].filter(f => f.geometry.coordinates.length); }
  if (e.wkey && RIVER[e.wkey]) return base.rivers.filter(r => RIVER[e.wkey].includes(r[0])).map(r => feat({ type: 'MultiLineString', coordinates: r[2].map(l => line(l)) }));
  if (e.wkey && LAKE[e.wkey]) { const l = base.lakes.find(l => l[0] === LAKE[e.wkey]); return [feat({ type: 'MultiPolygon', coordinates: l[1].map(q => q.map(r => line(r, true))) })]; } return [];
}
function mark2(e) { // the outline of the chosen land, river or lake
  const s = map.getSource('sel'); if (!s) return;
  s.setData(fc(Array.isArray(e) ? e.flatMap(x => x.t === 'c' ? [] : outline(x)).map(f => (f.properties = { ...f.properties, many: 1 }, f)) : e ? outline(e) : []));
}
/* ---- light: everything that was asked for flashes for three seconds; what the mouse points at in the card shines as long as it is there */
const FLASH = 3000; let flashAt = 0, flashing = false, hov = null, hovAt = 0;
/** a land as big as Egypt, or one of many, only gets a breath of colour: otherwise the whole map would be orange */
const huge = g => { let x0 = 999, x1 = -999, y0 = 999, y1 = -999; const f = a => { if (typeof a[0] === 'number') { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); } else a.forEach(f); }; f(g.coordinates); return (x1 - x0) * (y1 - y0) > 45; };
const lit = l => { const m = l.length > 4; return fc(l.flatMap(e => { const o = outline(e), b = m || o.some(f => f.geometry.type === 'MultiPolygon' && huge(f.geometry)); return b ? o.map(f => feat(f.geometry, { ...f.properties, soft: 1 })) : o; })); };
const shine = document.createElement('canvas'); { shine.width = shine.height = 128; const g = shine.getContext('2d'), a = g.createRadialGradient(64, 64, 4, 64, 64, 64); a.addColorStop(0, 'rgba(255,150,30,.95)'); a.addColorStop(.35, 'rgba(255,140,40,.62)'); a.addColorStop(.7, 'rgba(255,150,50,.2)'); a.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); }
function light(v) { if (!map.getLayer('glow-fill')) return; map.setPaintProperty('glow-fill', 'fill-opacity', v * .5); map.setPaintProperty('glow-line', 'line-opacity', v); }
function flash(wait = 0) {
  if (!focus && !sel) return; flashAt = performance.now() + wait; flashing = true; const l = (sel && sel.t !== 'at' ? [sel] : focus ? [...new Set([...focus].map(e => e.c?.t === 'c' ? e.c : e))] : []).filter(e => e.t === 'a' || (e.t === 'p' && e.k === 'r') || e.t === 'c');
  map.getSource('glow')?.setData(lit(l.slice(0, 26))); light(0); map.triggerRepaint();
}
function dark() { flashing = false; light(0); map.getSource('glow')?.setData(fc([])); }
/** the mouse is over a name in the card */
function point(h) {
  if (hov?.k === h?.k) return; hov = h; hovAt = performance.now(); map.getSource('hov')?.setData(lit(h?.e ? [h.e] : [])); map.triggerRepaint();
}
const gKeys = new Map(Object.keys(base.g).map(k => [k.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), 'g:' + k])), regionOf = e => gKeys.get(e.id) || '';
/** the stretch that leads to the stop on the card: while it is chosen, all the others are pale */
let solo = true; const stretch = () => cur && solo && onWay() ? wayTo(cur.r, cur.i) : null;
function drawWays() {
  const f = [], w = onRoutes.size > 2 ? .68 : 1, one = stretch(); for (const r of routes) if (onRoutes.has(r.k)) for (const L of r.legs) for (const p of L) f.push(feat({ type: 'LineString', coordinates: p.c }, { c: hueOf(r.col), t: p.t, o: offs(r.k), ...(!one ? { w } : one.L === L ? { w: 1.25 } : { w, f: 1 }) })); if (one) f.sort((a, b) => !!b.properties.f - !!a.properties.f); map.getSource('way')?.setData(fc(f));
}
function bounds(ref, lim = .03) {
  const g = shape(ref); if (!g) return null; const A = g.coordinates.map(p => { let a = 0, x0 = 999, x1 = -999, y0 = 999, y1 = -999; const r = p[0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; x0 = Math.min(x0, r[i][0]); x1 = Math.max(x1, r[i][0]); y0 = Math.min(y0, r[i][1]); y1 = Math.max(y1, r[i][1]); } return [Math.abs(a), x0, y0, x1, y1]; }), m = Math.max(...A.map(a => a[0])); return A.filter(a => a[0] >= m * lim).reduce((b, a) => [[Math.min(b[0][0], a[1]), Math.min(b[0][1], a[2])], [Math.max(b[1][0], a[3]), Math.max(b[1][1], a[4])]], [[999, 999], [-999, -999]]);
}
/** stay as close as now when the place is already in the picture */
const nearer = (e, z) => { const p = map.project([e.lo, e.la]), c = map.getZoom(); return p.x > 0 && p.x < VW - side() && p.y > 0 && p.y < VH && c > z ? Math.min(c, 11.6) : z; };
/** the largest piece of the map beside the window, above or below it; a window that leaves no such piece does not count */
function beside(p, w) {
  if (!w) return p; const L = p.left, T = p.top, R = VW - p.right, B = VH - p.bottom; if (w.r < L || w.l > R || w.b < T || w.t > B) return p;
  const c = [[L, T, w.l - 16, B], [w.r + 16, T, R, B], [L, T, R, w.t - 16], [L, w.b + 16, R, B]].filter(([a, b, c, d]) => c - a > 170 && d - b > 130).sort((a, b) => Math.min((b[2] - b[0]) / 4, (b[3] - b[1]) / 3) - Math.min((a[2] - a[0]) / 4, (a[3] - a[1]) / 3))[0];
  return c ? { left: c[0], top: c[1], right: VW - c[2], bottom: VH - c[3] } : p;
}
const inset = whole => { const t = topEnd(); return wide.matches ? beside({ top: 24, bottom: 24, left: 402 + 22, right: 76 + side() }, whole ? null : win()) : { top: t + 14, bottom: (VH - t - lap() < 120 ? Math.round(innerHeight * .54) : lap()) + 14 /* no map to be seen at all: as if the text stood half as high */, left: 16, right: 16 }; };
/** under the window of the text, though in the picture */
const beneath = e => { const w = win(); if (!w || e?.lo == null) return null; const p = map.project([e.lo, e.la]); return p.x > w.l - 12 && p.x < w.r + 12 && p.y > w.t - 12 && p.y < w.b + 12 && p.x > 402 && p.x < VW && p.y > 0 && p.y < VH ? p : null; };
/** it lies under the window: the map moves just as far as it takes to see it */
function uncover(e) {
  const p = beneath(e), w = p && win(); if (!p) return false; const c = [[w.l - 74, p.y], [w.r + 74, p.y], [p.x, w.t - 46], [p.x, w.b + 46]].filter(([x, y]) => x > 402 + 60 && x < VW - 60 && y > 36 && y < VH - 30).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0];
  if (!c) return false; again = null; goal = null; map.panBy([p.x - c[0], p.y - c[1]], { duration: calm.matches ? 0 : 500 }); return true;
}
/** the last place the map went to by itself, so that it can be shown again when the card gets shorter; not after the map was moved by hand */
let again = null, moved = false, goal = null;
function fit(b, maxZoom = 9, more = 22) { atHome = false; again = () => fit(b, maxZoom, more); moved = false; const p = inset(), h = VH - p.top - p.bottom, w = VW - p.left - p.right, m = Math.min(more, h / 6, w / 6), o = { padding: { top: p.top + m, bottom: p.bottom + m, left: p.left + m, right: p.right + m }, maxZoom }; goal = map.cameraForBounds(b, o) || null; map.fitBounds(b, { ...o, duration: calm.matches ? 0 : 1100 }); }
/** the whole map, in the part that is not under the card */
function goHome() { const p = inset(); again = null; goal = map.cameraForBounds(HOME, { padding: p }) || null; atHome = true; map.fitBounds(HOME, { padding: p, duration: calm.matches ? 0 : 900 }); }
function fly(lo, la, z) { atHome = false; again = () => fly(lo, la, z); moved = false; const p = inset(); map.flyTo({ center: [lo, la], zoom: z, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: calm.matches ? 0 : 1300 }); }
/** leave one or two far places outside the picture when that makes the rest much easier to read */
function core(l) {
  const a = l.filter(e => e.lo != null); if (a.length < 5) return a; const p = inset(), W = Math.max(120, VW - p.left - p.right - 92), H = Math.max(120, VH - p.top - p.bottom - 92);
  const w = s => { const x = s.map(e => MX(e.lo)), y = s.map(e => MY(e.la)); return Math.max((Math.max(...x) - Math.min(...x)) / W, (Math.max(...y) - Math.min(...y)) / H); };
  let s = a; for (let k = 0; k < (a.length > 11 ? 2 : 1); k++) { let b = null; for (const e of s) { const t = s.filter(x => x !== e), v = w(t); if (!b || v < b[0]) b = [v, t]; } if (b[0] < w(s) * .78) s = b[1]; else break; } return s;
}
const fitList = (l, max = 8, d = .35, more = 46) => { const b = [[999, 999], [-999, -999]]; let n = 0; const ex = (x, y) => { n++; b[0][0] = Math.min(b[0][0], x); b[0][1] = Math.min(b[0][1], y); b[1][0] = Math.max(b[1][0], x); b[1][1] = Math.max(b[1][1], y); }; for (const e of l) { if (e.lo != null) ex(e.lo, e.la); } if (!n) return; fit([[b[0][0] - d, b[0][1] - d], [b[1][0] + d, b[1][1] + d]], max, more); };
/** which of these places will not be in the picture the map is going to */
const outside = l => { const c = goal || { center: map.getCenter(), zoom: map.getZoom() }; const p = inset(true), w = win(), k = 512 * 2 ** c.zoom, q = c.center.lng != null ? c.center : { lng: c.center[0], lat: c.center[1] }, x0 = VW / 2 - MX(q.lng) * k, y0 = VH / 2 - MY(q.lat) * k; const off = (lo, la) => { const x = MX(lo) * k + x0, y = MY(la) * k + y0; return x < p.left - 14 || x > VW - p.right + 14 || y < p.top - 12 || y > VH - p.bottom + 12 || !!w && x > w.l - 8 && x < w.r + 8 && y > w.t - 8 && y < w.b + 8; }; return l.filter(e => e.sea ? e.sea.every(([lo, la]) => off(lo, la)) : e.lo != null && off(e.lo, e.la)); };
const unsure = e => e.t === 'p' && e.c === 1 && !e.sea && e.lo != null;
/** one line under the title: open dots, and places too far away for this picture */
const key_ = (c, t) => `<span class="key">${c ? `<i class="${c}"></i>` : ''}${t}</span>`;
const SEE = '<button type="button" class="see" data-see title="把地圖移過去"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="2.4"/></svg>集中看</button>';
/** opens the text that belongs to this card */
const readBtn = s => `<button type="button" class="see" data-rd="${esc(passageOf(s)[0])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.6C9.8 5 6.9 4.6 3.5 5v13.3c3.4-.4 6.3 0 8.5 1.6 2.2-1.6 5.1-2 8.5-1.6V5c-3.4-.4-6.3 0-8.5 1.6zM12 6.6v13.3"/></svg>讀經文</button>`;
const sideNote = l => {
  const f = outside(l), p = body.querySelector('.sub'), t = [l.some(e => unsure(e) && !f.includes(e)) ? key_('o', '位置不確定') : '', f.length ? key_('', `${f.length < 3 ? f.map(e => esc(e.n)).join('、') : `有 ${f.length} 個`}在畫面外`) : ''].join(''); body.querySelector('.side')?.remove();
  const w = now?.t === 'm' && !ownG(now.p) && routeOf(now.p.way) ? now.p.way : ''; /* she is only found on the way of somebody else */ p?.insertAdjacentHTML('afterend', `<p class="sub side">${SEE}${now?.t === 'v' || now?.t === 'b' ? readBtn(now) : ''}${w ? `<button type="button" class="see" data-go="r=${w}">${WAYIC}路線圖</button>` : ''}${t}</p>`);
};
/** what was asked for lights up where it is. The picture stays as the reader has it; only when nothing of it would be in sight, or when it was typed in the search box, the map goes there */
let seen_ = null, atHome = true, home_ = null; // home_: where the person on the card came from
function showAll(s, l, go, back) {
  if (!map.isMoving()) goal = null; seen_ = { l, go }; const on = l.filter(e => e.lo != null || e.sea); if (on.length && (s.move || outside(on).length === on.length)) { go(); if (!back) flash(calm.matches ? 0 : 900); } else { again = null; if (!back) flash(); } sideNote(l);
}
/** a journey is drawn where it is, and the picture stays; the map only goes there when nothing of it would be in sight, or when it was typed in the search box */
function showWay(s, on, go) {
  const l = on.flatMap(r => [...r.stops, ...r.legs.flat().flatMap(p => p.c.map(([lo, la]) => ({ lo, la })))]); if (!map.isMoving()) goal = null; seen_ = { l, go, way: 1 };
  if (!s.move && atHome && !wide.matches) goHome(); /* on a phone: the same whole map, in the part above the card */ else if (s.move || outside(l).length === l.length) go(); else again = null; hint();
}
/** a way that is only a speck in this picture: the button that goes there stands out */
function hint() {
  const b = body.querySelector('.side .see'); if (!b || !seen_?.way) return; const q = seen_.l.map(e => map.project([e.lo, e.la])), x = q.map(a => a.x), y = q.map(a => a.y); b.classList.toggle('hot', Math.hypot(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)) < 130);
}
/** inside Jerusalem everything stands close together */
const inJer = t => t.p ? !!t.p.city : dist(t.lo, t.la, JER.lo, JER.la) < 1.7;
/** this stop, and the one where the line to it begins, stand clearly apart in the picture: no need to move the map */
const plainly = (r, i) => plain(r, i);
function plain(r, i) {
  const t = r.stops[i], p = wayTo(r, i)?.from; if (outside(p ? [p, t] : [t]).length) return false; if (!p || dist(p.lo, p.la, t.lo, t.la) < .3) return map.getZoom() >= (inJer(t) ? 12.4 : 6);
  const a = map.project([p.lo, p.la]), b = map.project([t.lo, t.la]); return Math.hypot(a.x - b.x, a.y - b.y) > 60;
}
/** it would be, if the window of the text did not stand on it: then the map makes way a little */
function madeWay(r, i) { const t = r.stops[i]; if (!beneath(t)) return false; const on = F.on; F.on = 0; const ok = plainly(r, i); F.on = on; return ok && uncover(t); }
/** in and round the Promised Land the map is full of names; far from there one needs to see more of the country to know where one is */
const inLand = (lo, la) => lo > 33.4 && lo < 37.4 && la > 29.4 && la < 34.2;
/** how near to look: at everything that is drawn, or at one stop and the line to it. The same for everybody */
function seeWay(r, i) {
  const box = (l, max, d, more = 46) => fitList(l.map(([lo, la]) => ({ lo, la })), max, d, more), city = l => l.every(([lo, la]) => dist(lo, la, JER.lo, JER.la) < 3.4);
  if (i == null) { const l = routes.filter(q => onRoutes.has(q.k)).flatMap(q => [...q.stops.map(t => [t.lo, t.la]), ...q.legs.flat().flatMap(p => p.c)]); return city(l) ? box(l, 14, .0004, 24) : box(l, l.some(([lo, la]) => inLand(lo, la)) ? 10.5 : 9, .012, 34); }
  const t = r.stops[i], leg = i ? r.legs[i - 1].flatMap(p => p.c) : []; if (!leg.length) return fly(t.lo, t.la, inJer(t) ? 13.1 : inLand(t.lo, t.la) ? 8.8 : 7);
  const x = leg.map(c => c[0]), y = leg.map(c => c[1]), k = dist(Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)); if (city(leg)) box([...leg, [35.2354, 31.778], [35.2335, 31.7745]], 14.2, k * .0006); else box([...leg, [t.lo, t.la]], k < 12 ? 10.8 : k < 40 ? 9.9 : 8.7, k * .0006);
}
function seeAll() {
  const c = map.getCenter(), z = map.getZoom(), { l, go } = seen_; go(); if (goal && Math.abs(goal.zoom - z) < .05 && Math.abs(goal.center.lng - c.lng) < .08 && Math.abs(goal.center.lat - c.lat) < .08 && outside(l).length) fitList(l, 8.2, .15, 44); /* there already, and something is still outside: then really all of them */ if (!seen_.way) { flash(calm.matches ? 0 : 900); sideNote(l); }
}
/** show all of these; a single land is shown as a whole */
function look(l, max, d, more) { const a = l.filter(e => e.lo != null), x = a[0], P = x && (x.t === 'a' || x.t === 'c') && x.poly; if (P && shape(P) && a.every(e => e === x || e.a === x || e.c === x)) fit(bounds(P, x.t === 'c' ? .03 : .06), 8, 30); else fitList(a, max, d, more); }
/** the part of the map where most of a book takes place: far places that are named only now and then stay outside when that makes the rest much easier to read */
function heart(l) {
  const a = l.filter(x => x.e.lo != null); if (a.length < 5) return a.map(x => x.e); const all = a.reduce((n, x) => n + x.ch.length, 0), p = inset(), W = Math.max(120, VW - p.left - p.right - 92), H = Math.max(120, VH - p.top - p.bottom - 92);
  const box = s => { const x = s.map(q => MX(q.e.lo)), y = s.map(q => MY(q.e.la)); return [(Math.max(...x) - Math.min(...x)) / W + 1e-7, (Math.max(...y) - Math.min(...y)) / H + 1e-7]; }, log = s => { const [x, y] = box(s); return Math.log2(x) + Math.log2(y); };
  let s = a, lost = 0; for (; ;) {
    let best = null; const w0 = log(s); for (const key of [q => MX(q.e.lo), q => -MX(q.e.lo), q => MY(q.e.la), q => -MY(q.e.la)]) { const o = [...s].sort((a, b) => key(a) - key(b)); let n = 0; for (let k = 1; k <= Math.min(12, o.length - 4); k++) { n += o[k - 1].ch.length; if ((lost + n) / all > .14) break; const t = o.slice(k), d = w0 - log(t), g = d / (n / all); if (d > .1 && (!best || g > best.g)) best = { g, t, n }; } }
    if (!best || best.g < 16) break; s = best.t; lost += best.n;
  }
  for (const q of a) if (!s.includes(q) && Math.max(...box([...s, q])) < Math.max(...box(s)) * 1.04) s = [...s, q]; // there is room for it after all
  return s.map(x => x.e);
}
function open(html, s) {
  const r0 = body.querySelector('.chs'), at0 = r0 && r0.dataset.b === String(s?.b) ? [r0.scrollLeft, r0.scrollTop] : null; sheet.classList.add('drag'); body.innerHTML = html; body.scrollTop = 0; sheet.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.remove('drag'))); const bk = depth > 0; $('#back').hidden = !bk; sheet.classList.toggle('hasback', bk); foot.hidden = true;
  if (s?.t === 'r' && s.i != null) { const no = s.i + 1, n = routeOf(s.k).stops.length, b = (d, end) => { const k = end && partBy(s, d), t = k ? '一段' : '一站'; return `<button type="button" class="chip" data-step="${d}" ${end && !k ? 'disabled' : ''}>${d < 0 ? `‹ 上${t}` : `下${t} ›`}</button>`; }; foot.hidden = false; foot.innerHTML = `${b(-1, no === 1)}<output>${no}／${n}</output>${b(1, no === n)}`; }
  const r1 = body.querySelector('.chs'); if (r1) { r1.dataset.b = s.b; if (at0) [r1.scrollLeft, r1.scrollTop] = at0; const o = r1.querySelector('[aria-pressed=true]'); if (o) { const x = o.offsetLeft - r1.offsetLeft, y = o.offsetTop - r1.offsetTop; if (x < r1.scrollLeft + 50 || x + o.offsetWidth > r1.scrollLeft + r1.clientWidth - 50) r1.scrollLeft = x - (r1.clientWidth - o.offsetWidth) / 2; if (y < r1.scrollTop || y + o.offsetHeight > r1.scrollTop + r1.clientHeight) r1.scrollTop = Math.round((y - (r1.clientHeight - o.offsetHeight) / 2) / 44) * 44; /* whole rows */ } }
  snapTo(snap === 'full' ? 'half' : snap, snap === 'free' ? tall : 0); measure();
}
/** go to one place, as near as suits it */
function seek(e) {
  const g = e.t === 'a' || e.t === 'c' ? e.poly : e.t === 'p' && ['r', 'v'].includes(e.k) ? regionOf(e) : '';
  if (g && shape(g)) fit(bounds(g, e.t === 'c' ? .03 : .06), 10); else if (e.sea) { const f = map.getSource('sel') && RIVER[e.wkey] ? base.rivers.filter(r => RIVER[e.wkey].includes(r[0])).flatMap(r => r[2].flatMap(l => line(l))) : null; if (f) fit([[Math.min(...f.map(p => p[0])), Math.min(...f.map(p => p[1]))], [Math.max(...f.map(p => p[0])), Math.max(...f.map(p => p[1]))]], 9); else if (LAKE[e.wkey]) fit(e.wkey === 'salt' ? [[35.2, 30.95], [35.75, 31.85]] : [[35.4, 32.65], [35.75, 32.95]], 10); else fit({ great: [[12, 30], [36.5, 41]], red: [[32, 13], [44, 30.2]], adri: [[14.5, 33.5], [24, 40]] }[e.wkey] || [[e.sea[0][0] - 5, e.sea[0][1] - 4], [e.sea[0][0] + 5, e.sea[0][1] + 4]], 7); }
  else if (e.t === 'w') fly(e.lo, e.la, e.id === 'bit' ? 9 : e.id === 'marm' || e.id === 'suez' || e.id === 'aqa' ? 7 : 5); else if (e.lo != null) fly(e.lo, e.la, e.city ? 13.1 : nearer(e, e.t === 't' ? 6.8 : Math.min(11.6, Math.max(6.7, e.z < 90 ? e.z + .4 : 6.7)))); else if (e.id === 'eden-1') fit([[38, 29], [49, 38.5]], 6);
}
function show(s, back) {
  const was = now; now = s; hideSug(); focus = null; sel = null; cur = null; whole_ = false; seen_ = null; home_ = null; point(null); still = true; if (flashing) dark(); toast('');
  if (!s || s.t !== 'r') { if (onWay()) { setMode(baseMode); onRoutes.clear(); drawWays(); } }
  if (!s) { snap = 'half'; tall = 0; sheet.hidden = true; mark2(null); dark(); if (map.getLayer('veil')) map.setPaintProperty('veil', 'background-opacity', 0); document.title = '聖經古今地圖｜查聖經地名現在在哪裡'; measure(); if (atHome && !wide.matches) goHome(); else tidy(); lightTab(); arrange(); follow(); return; }
  if (s.t === 'M') { setMode(baseMode); open(cardPeople(), s); mark2(null); document.title = '人物，聖經古今地圖'; if (atHome && !wide.matches) goHome(); }
  else if (s.t === 'e') {
    const e = s.e.c?.t === 'c' ? s.e.c : s.e; sel = e.t === 'c' && e.a ? e.a : e; open({ p: cardPlace, a: cardArea, c: cardLand, t: cardTown, w: cardWater }[e.t](e), s); mark2(e); document.title = e.n + '，聖經古今地圖';
    if (e.t === 'p' && !e.sea && baseMode !== 'all' && !(e.te & (baseMode === 'N' ? 1 : 2))) setMode(baseMode = 'all');
    seek(e);
  } else if (s.t === 'B') { setMode(baseMode = s.k); open(cardList(s.k), s); mark2(null); document.title = HALF[s.k] + '，聖經古今地圖'; if (atHome && !wide.matches) goHome(); }
  else if (s.t === 'b') {
    setMode(baseMode = half(s.b)); const l = inBook(s.b); whole_ = true; focus = new Set(l.flatMap(x => x.e.a ? [x.e, x.e.a] : [x.e])); const jr = l.findIndex(x => x.e === JER); l.forEach((x, i) => { const it = itemOf.get(x.e.a || x.e); if (it) { it.ord = x.e.city && jr > i ? jr + .5 : i; it.many = x.n; } });
    open(cardBook(s.b), s); mark2(null); document.title = books[s.b].full + '，聖經古今地圖'; const c = heart(l); showAll(s, l.map(x => x.e), () => look(c, 8.2, c.length > 1 ? .15 : .35, 44), back);
  } else if (s.t === 'm') {
    const p = s.p, r = s.i != null ? p.rows[s.i] : null, same = was?.t === 'm' && was.p === p && !back && !sheet.hidden, h = p.rows.find(r => r.k === '家'), all = [...new Set(p.rows.map(r => r.at || r.e).filter(Boolean))], go_ = () => look(all, 8.2, .15, 44);
    if (baseMode !== 'all' && all.some(e => e.t === 'p' && !e.sea && !(e.te & (baseMode === 'N' ? 1 : 2)))) setMode(baseMode = 'all');
    // names are written in this order: where somebody came from, then as in the story; inside Jerusalem after Jerusalem itself
    focus = new Set(all.flatMap(e => e.a ? [e, e.a] : [e])); home_ = h?.e ? h.e.a || h.e : null; all.forEach((e, i) => { const it = itemOf.get(e.a || e); if (it) it.ord = e === h?.e ? -1 : e !== JER && e.lo != null && e.t === 'p' && all.includes(JER) && dist(e.lo, e.la, JER.lo, JER.la) < 4 ? i + 20 : i; });
    if (!same) open(cardPerson(s), s); else for (const li of body.querySelectorAll('.pl')) li.removeAttribute('aria-current'); document.title = p.n + '，聖經古今地圖';
    const li = r && body.querySelectorAll('.pl')[s.i]; if (li) { li.setAttribute('aria-current', 'true'); li.scrollIntoView({ block: 'nearest' }); }
    if (r) { // in the picture already: only point at it
      const e = r.at || r.e, far = outside([e]).length; sel = e.a || e; mark2(r.e); seen_ = { l: all, go: go_ }; if (!far) again = null; else if (!s.move && uncover(e)) ; else if (r.at) fly(e.lo, e.la, nearer(e, 8)); else seek(e); flash(!far || calm.matches ? 0 : 900); sideNote(all);
    } else { mark2(all.filter(e => e.t === 'a' || (e.t === 'p' && e.k === 'r')).slice(0, 14)); if (!same) showAll(s, all, go_, back); else { seen_ = { l: all, go: go_ }; again = null; sideNote(all); } }
  } else if (s.t === 'v' || s.t === 's') {
    if (s.t === 'v' && baseMode !== 'all' && baseMode !== half(s.b)) setMode(baseMode = half(s.b));
    const l = s.t === 's' ? s.list : [...new Set(chap(s.b, s.c).filter(([v]) => !s.v1 || (v >= s.v1 && v <= s.v2)).map(x => x[1]))]; focus = new Set(l.flatMap(e => e.a ? [e, e.a] : [e])); l.forEach((e, i) => { const it = itemOf.get(e.a || e); if (it) it.ord = i; }); open(s.t === 's' ? cardScan(s) : cardVerses(s), s); mark2(l.filter(e => e.t === 'a' || (e.t === 'p' && e.k === 'r')).slice(0, 14)); document.title = (s.t === 's' ? '這段話裡的地名' : `${books[s.b].full} ${s.c}`) + '，聖經古今地圖'; if (l.length) showAll(s, l, () => look(core(l), 8.2), back); else focus = null;
  }
  else if (s.t === 'at') { sel = s; const h = cardAt(s); if (!h) { now = was; return show(null); } open(h, s); mark2(null); }
  else if (s.t === 'r') {
    const r = routeOf(s.k); if (!onWay()) baseMode = mode; onRoutes = new Set(s.on); setMode('W', s.g); solo = true; if (r && s.i != null) cur = { r, i: s.i };
    open(cardWay(s), s); mark2(null); drawWays(); document.title = TRIP[s.g].n + '，聖經古今地圖';
    if (s.i == null) { const on = routes.filter(r => onRoutes.has(r.k)); if (on.length) showWay(s, on, () => seeWay()); else again = null; }
    else if (s.here || (!s.move && (plain(r, s.i) || madeWay(r, s.i)))) again = null; // tapped on the map itself, or in sight already
    else seeWay(r, s.i);
  }
  if (s.t === 'e' && (s.move || s.lit)) flash(900); if (map.getLayer('veil')) map.setPaintProperty('veil', 'background-opacity', focus && now.t !== 'r' ? .36 : 0);
  lightTab(); arrange(); follow();
}
/* the card on a phone: pull it down and it gets shorter, pull it up and it gets longer, and it stays where it is let go. Only the cross closes it. */
let tall = 0; // a height chosen by hand, in px; 0 = one of the three steps: low (only the title), half, full
const outer = e => e ? e.offsetHeight : 0, step = k => k === 'full' ? innerHeight - topEnd() - 8 : k === 'half' ? Math.max(200, Math.round(innerHeight * .44)) : lowest();
/** just enough for the buttons or the title, and for going on to the next stop */
function lowest() { const f = body.firstElementChild, n = f?.nextElementSibling; return 18 + (f?.matches('.rts') ? 46 : n?.matches('.rts') ? outer(f) + 46 : f?.matches('.bkh') ? outer(f) : outer(f) + (n?.matches('.now') ? outer(n) + 6 : 4)) + (foot.hidden ? 4 : outer(foot)) + (parseFloat(getComputedStyle(sheet).paddingBottom) || 0); }
function snapTo(k, px = 0) { snap = k; tall = px; const low = k === 'low' && !wide.matches; sheet.classList.toggle('low', low); if (low) { body.scrollTop = 0; const r = body.querySelector('.rts'), b = r?.querySelector('[aria-pressed=true]'); if (b) r.scrollLeft = b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2; /* only sideways: the row stays under the name */ } sheet.style.setProperty('--sh', Math.round(px || step(k)) + 'px'); }
{
  let on = null; // while a finger holds the card: where it began, how high the card was, the last few moves
  const hold = (y, t) => { on = { y, h: sheet.offsetHeight, far: 0, last: [[y, t]] }; sheet.classList.add('drag'); sheet.classList.remove('low'); };
  const pull = (y, t) => { const h = Math.max(56, Math.min(step('full'), on.h - (y - on.y))); on.far = Math.max(on.far, Math.abs(y - on.y)); on.last.push([y, t]); if (on.last.length > 5) on.last.shift(); sheet.style.setProperty('--sh', h + 'px'); sheet.style.height = h + 'px'; measure(); };
  const drop = () => {
    if (!on) return; const h = sheet.offsetHeight, [y0, t0] = on.last[0], [y1, t1] = on.last[on.last.length - 1], v = (y1 - y0) / Math.max(16, t1 - t0), { far, h: was } = on; on = null; sheet.style.height = ''; sheet.classList.remove('drag');
    const at = ['low', 'half', 'full'].map(k => [k, step(k)]);
    if (far < 6) snapTo(snap === 'half' || (snap === 'free' && tall < at[1][1]) ? 'full' : 'half'); // only touched
    else if (Math.abs(v) > .45) { const k = v > 0 ? at.filter(([, x]) => x < Math.min(h, was) - 8).pop() || at[0] : at.find(([, x]) => x > Math.max(h, was) + 8) || at[2]; snapTo(k[0]); } // a quick push: on to the next step
    else { const k = at.find(([, x]) => Math.abs(x - h) < 30) || (h < at[0][1] ? at[0] : null); k ? snapTo(k[0]) : snapTo('free', h); }
    settle();
  };
  const settle = () => { measure(); arrange(); setTimeout(() => { measure(); if (!wide.matches && atHome && snap !== 'full') goHome(); else if (!moved && snap !== 'full' && !wide.matches && again) again(); else tidy(); arrange(); }, 260); };
  const g = sheet.querySelector('.grip');
  g.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; hold(e.clientY, e.timeStamp); g.setPointerCapture(e.pointerId); }); g.addEventListener('pointermove', e => { if (on && e.pointerType !== 'touch') pull(e.clientY, e.timeStamp); }); for (const k of ['pointerup', 'pointercancel']) g.addEventListener(k, e => { if (e.pointerType !== 'touch') drop(); });
  // with a finger the whole card can be pulled: always by its top edge, and by the text when there is nothing above it to scroll back to
  let st = null;
  sheet.addEventListener('touchstart', e => { if (wide.matches || e.touches.length > 1) { st = null; return; } const t = e.touches[0]; st = { x: t.clientX, y: t.clientY, t: e.timeStamp, grip: !!e.target.closest('.grip'), foot: !!e.target.closest('#foot'), go: 0 }; if (st.grip) { st.go = 1; hold(st.y, st.t); } }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (!st || st.go < 0) return; const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    // decide early: once the browser has begun to scroll by itself it cannot be told to stop
    if (!st.go) { if (Math.hypot(dx, dy) < 3) return; st.go = Math.abs(dx) > Math.abs(dy) ? -1 : st.foot || snap === 'low' || (dy > 0 && body.scrollTop <= 0) ? 1 : -1; if (st.go < 0) return; hold(st.y, st.t); }
    if (e.cancelable) e.preventDefault(); pull(t.clientY, e.timeStamp);
  }, { passive: false });
  for (const k of ['touchend', 'touchcancel']) sheet.addEventListener(k, () => { if (st?.go === 1) drop(); st = null; });
}
/** after the card got smaller: nothing beyond the edge of the drawn map may stay in sight */
function tidy() { const c = map.getCenter(), z = map.getZoom(), w = within(c, z); if (Math.abs(w.zoom - z) > .01 || Math.abs(w.center.lat - c.lat) > .05) map.easeTo({ ...w, duration: calm.matches ? 0 : 300 }); }
function measure() { const t = topEnd(), r = document.documentElement.style; r.setProperty('--hh', t + 'px'); cover = lap(); r.setProperty('--sv', Math.min(cover, innerHeight * .6) + 'px'); const vv = window.visualViewport; r.setProperty('--sugh', Math.max(170, (vv ? vv.height : innerHeight) - t - 20) + 'px'); }
function leave() { if (!wide.matches) textOn(false, true); const n = level; depth = 0; now = null; try { if (bare && n > 0) { level = 0; mute = () => { }; history.go(-n); } else history.replaceState({ d: 0, l: n }, '', location.pathname); } catch { mute = null; } show(null); }
let tt = 0; function toast(m, ms = 2600) { const t = $('#toast'); clearTimeout(tt); if (!m) { t.hidden = true; return; } t.textContent = m; t.hidden = false; tt = setTimeout(() => t.hidden = true, ms); }

/* ------------------------------------------------------------------ the text of the Bible, beside the map */
const rb = $('#rb'), rtab = $('#rtab'), TEXT = '637301ad'; // the text has a version of its own: it hardly ever changes, and need not be fetched again with every small change of the map
let rdJob = 0, rdFor = ''; // the passage the card asked for last
const texts = new Map(), textOf = b => { if (!texts.has(b)) { const p = fetch(`data/t/${b}.json?v=${TEXT}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); texts.set(b, p); p.catch(() => texts.delete(b)); } return texts.get(b); };
const one1 = t => (t || '').split('；').find(toRef) || '';
/** what to read with this card, and whether an open text goes along when the card changes: with a chapter, a stop of a way, a line of somebody's story */
function passageOf(s) {
  if (!s) return ['', false]; const r = s.t === 'r' ? routeOf(s.k) : null, e = s.t === 'e' ? (s.e.c?.t === 'c' ? s.e.c : s.e) : null;
  if (s.t === 'v') return [`${books[s.b].ab} ${s.c}${s.v1 ? `:${s.v1}${s.v2 > s.v1 ? '–' + s.v2 : ''}` : ''}`, true]; if (s.t === 'b') return [`${books[s.b].ab} 1`, false];
  if (s.t === 'r') return r && s.i != null ? [one1(r.stops[s.i].v), true] : [one1(r ? r.ref : TRIP[s.g].ref) || one1(ofGroup(s.g)[0].stops[0].v), false];
  if (s.t === 'm') return s.i != null ? [one1(s.p.rows[s.i].ref), true] : [one1(s.p.ref), false];
  if (e) { const v = (e.vs?.length ? e.vs : e.a?.vs || [])[0]; return [one1((e.ev?.[0] || e.a?.ev?.[0])?.[1]) || (v ? `${books[Math.floor(v / 1e6)].ab} ${Math.floor(v / 1000) % 1000}:${v % 1000}` : ''), false]; } return ['', false];
}
/** one chapter. The places of the map and the people who have a card can be tapped, but they look like the rest of the text; only the passage that was asked for stands out */
function page({ k, c }, p) {
  const key = k.map(x => { const e = E.get(x); return e ? (e.c?.t === 'c' ? e.c : e).key : ''; }), L = [], B = books[p.b];
  const mark = t => esc(t).replace(/〔[^〕]*〕/g, '<small>$&</small>').replace(/\{(\d+)\|([^}]*)\}/g, (_, i, n) => key[i] ? `<a class="nm" role="button" tabindex="0" data-go="${key[i]}">${n}</a>` : n);
  c[p.c - 1].forEach((t, i) => t ? L.push([i + 1, i + 1, t]) : L[L.length - 1][1] = i + 1); let top = ''; // '' = printed together with the verse before
  if (p.b === 18) { const m = /^（([^）]+)）(?=.)/.exec(L[0][2]); if (m) { top = `<p class="tt">${mark(m[1])}</p>`; L[0][2] = L[0][2].slice(m[0].length); } }
  return `${top}${L.map(([a, b, t]) => `<p data-v="${a}" data-to="${b}"><i>${a}${b > a ? `<small>–${b}</small>` : ''}</i><span>${mark(t)}</span></p>`).join('')}<p class="end">想對照新的譯文：<a target="_blank" rel="noopener" href="https://www.bible.com/bible/139/${B.usfm}.${p.c}.RCUV">和合本修訂版（bible.com）</a></p>`;
}
const turned = (p, n) => { let b = p.b, c = p.c + n; if (c < 1) { if (!b) return null; c = books[--b].ch; } else if (c > books[b].ch) { if (b > 64) return null; b++; c = 1; } return { b, c, l: b === p.b ? p.l : [], t: `${books[b].ab} ${c}` }; };
/** show this passage; top: where the reader had scrolled to */
async function load(p, top = null) {
  const at = `${p.b}.${p.c}`, same = rb.dataset.at === at, job = ++rdJob; rd = p; tabOn(); if (rdOn && !wide.matches && history.state?.rd) try { history.replaceState({ ...history.state, rd: markOf(p) }, ''); } catch { } $('#rt').textContent = `${books[p.b].full} ${p.c}\u00a0${unit(p.b)}`; refsOn();
  for (const b of read.querySelectorAll('[data-turn]')) { const n = +b.dataset.turn, q = turned(p, n), t = q && (q.b === p.b ? `第 ${q.c} ${unit(q.b)}` : `${books[q.b].full.length > 5 ? books[q.b].ab : books[q.b].full} ${q.c} ${unit(q.b)}`); b.disabled = !q; b.textContent = !q ? '' : n < 0 ? `‹ ${t}` : `${t} ›`; }
  if (!same) {
    let T = null; const wait = setTimeout(() => { if (job === rdJob) { rb.dataset.at = ''; rb.innerHTML = '<p class="wait">經文載入中</p>'; } }, 120);
    try { T = await textOf(p.b); } catch { } clearTimeout(wait); if (job !== rdJob) return;
    if (!T) { rb.dataset.at = ''; rb.innerHTML = '<p class="wait">這一卷還沒有存到裝置裡。<br>連上網路，再打開一次就可以讀。</p>'; return; }
    rb.innerHTML = page(T, p); rb.dataset.at = at; rb.scrollTop = 0;
  }
  let f = null; for (const v of rb.querySelectorAll('[data-v]')) { const a = p.c * 1000 + +v.dataset.v, b = p.c * 1000 + +v.dataset.to, on = p.l.some(([x, y]) => x <= b && y >= a); v.classList.toggle('on', on); if (on && !f) f = v; }
  if (top != null) rb.scrollTop = top; else if (f?.dataset.v === '1') rb.scrollTop = 0; else if (f) { const h = parseFloat(getComputedStyle(rb).lineHeight), q = f.previousElementSibling, n = q ? Math.min(2, Math.round((q.offsetHeight - 6) / h)) : 0; /* one or two whole lines of what stands before it */ rb.scrollTo({ top: Math.max(0, f.offsetTop - rb.offsetTop - 7 - n * h), behavior: same && !calm.matches ? 'smooth' : 'auto' }); } else if (same) rb.scrollTop = 0;
}
/** the reference in the card that is open beside it */
function refsOn() { const k = rdOn ? JSON.stringify([rd.b, rd.c, rd.l]) : ''; for (const b of body.querySelectorAll('[data-rd]')) { const r = k && toRef(b.dataset.rd); b.setAttribute('aria-current', !!r && JSON.stringify([r.b, r.c, r.l]) === k); } }
/** after the text came, went or changed its height: what the card is about must not end up under it */
function shifted(before = 0) {
  measure(); const e = !now ? null : now.t === 'r' && now.i != null ? routeOf(now.k).stops[now.i] : sel, p = e?.lo != null && !map.isMoving() ? map.project([e.lo, e.la]) : null, calm_ = { duration: calm.matches ? 0 : 450 };
  if (wide.matches && F.on) { if (rdOn && e && !map.isMoving()) uncover(e); }
  else if (wide.matches) { const lim = VW - side() - 60; if (rdOn && p && p.x > lim && p.x < VW) map.panBy([p.x - lim + 40, 0], calm_); }
  else if (innerHeight - topEnd() - lap() > 120) { // there is a map to be seen
    if (atHome) goHome(); else if (!moved && again) again(); /* it went there by itself: the same again, in the room there is now */ else if (p && p.y > VH - lap() - 34 && p.y < VH - before) map.panBy([0, p.y - (VH - lap()) + 74], calm_); else tidy();
  }
  if (seen_ && !seen_.way) sideNote(seen_.l); hint(); if (calm.matches) arrange(); setTimeout(() => { measure(); arrange(); }, 320); // when it has come to rest, and the buttons of the map too
}
/** the text comes into sight, or is put away; quiet: the map is going somewhere else anyway */
function textOn(on, quiet) {
  if (on === rdOn) return; const before = lap(); if (on && !wide.matches) sizeText(rdStep); rdOn = on; read.inert = !on; document.documentElement.classList.toggle('reading', on); if (!on) point(rowOn = null); refsOn(); tabOn(); if (quiet) measure(); else shifted(before);
}
/** how high it stands on a phone: three steps, or as high as it was pulled (a part of the screen); never higher than the search box */
const textStep = k => { const max = innerHeight - topEnd() - 8; return Math.round(Math.min(max, k === 'full' ? max : k === 'half' ? innerHeight * .54 : k === 'low' ? read.querySelector('.rg').offsetHeight + read.querySelector('.rh').offsetHeight + 3 * parseFloat(getComputedStyle(rb).lineHeight) + 12 + (parseFloat(getComputedStyle(read).getPropertyValue('--sb')) || 0) : innerHeight * k)); };
let rdStep = (() => { try { const k = JSON.parse(localStorage.getItem('bible-map-text') || '""'); return ['low', 'half', 'full'].includes(k) || (k > .1 && k < 1) ? k : 'half'; } catch { return 'half'; } })();
function setTall(h) { rdH = h; read.style.setProperty('--rh', h + 'px'); read.classList.toggle('short', h < Math.min(300, innerHeight - topEnd() - 40)); }
function sizeText(k, keep) { rdStep = k; setTall(Math.max(textStep('low'), textStep(k))); if (keep) try { localStorage.setItem('bible-map-text', JSON.stringify(k)); } catch { } }
/** on a phone it is a step of its own, so that the back key puts it away; top: the line where it was */
function openText(p, top = null) {
  if (!p) return; const [t, sure] = passageOf(now); rdFor = sure ? t : ''; if (!rdOn) { rd = p; if (!wide.matches) { level++; try { history.pushState({ d: depth, l: level, rd: markOf(p), own: 1 }, ''); } catch { } } textOn(true); if (!wide.matches) read.focus({ preventScroll: true }); } load(p, top); tell('t');
}
/** put away, not thrown away: a small sign at the edge brings it back as it was */
function closeText() {
  if (!rdOn) return; textOn(false); const st = history.state; if (wide.matches && !st?.rd) return;
  if (st?.own) { level--; mute = () => { const k = keyOf(now); if (now && k !== keyOf(parse(location.hash))) try { history.replaceState(history.state, '', '#' + encodeURI(k)); } catch { } }; history.back(); } else if (st?.rd) try { const { rd: _, ...x } = st; history.replaceState(x, ''); } catch { }
}
/** the small sign: on a phone only when there is something to go on with, and it says where that was */
function tabOn() { rtab.hidden = wide.matches ? !rdOn && !passageOf(now)[0] && !rd : !rd; rtab.querySelector('.n').textContent = rd ? `${books[rd.b].ab} ${rd.c}` : ''; rtab.setAttribute('aria-label', rd ? `打開經文：${books[rd.b].full} ${rd.c} ${unit(rd.b)}` : '打開經文'); }
/** the card has changed: with a chapter, a stop or a line of somebody's story the text goes along */
function follow() { const [t, sure] = passageOf(now); if (rdOn && sure && t && t !== rdFor) { rdFor = t; load(toRef(t)); } else refsOn(); tabOn(); }
function turn(n) { const q = turned(rd, n); if (!q) return; if (now?.t === 'v' && now.b === rd.b && now.c === rd.c) { rdFor = q.t; go({ t: 'v', b: q.b, c: q.c, v1: 0, v2: 0 }, false); } load(q); }
/* how large its words are: a step smaller or larger; the verse one is reading stays where it is, and the next time they are just as large */
{
  const STEPS = [.84, .92, 1, 1.12, 1.26, 1.42, 1.6, 1.8], KEY = 'bible-map-text-size', less = $('#rless'), more = $('#rmore'); let i = 2; try { const v = +localStorage.getItem(KEY); if (v) i = STEPS.reduce((a, s, n) => Math.abs(s - v) < Math.abs(STEPS[a] - v) ? n : a, 2); } catch { }
  const box = e => e.getBoundingClientRect(), put = () => { read.style.setProperty('--fz', STEPS[i]); less.disabled = !i; more.disabled = i === STEPS.length - 1; }; put();
  const step_ = d => {
    const n = Math.max(0, Math.min(STEPS.length - 1, i + d)); if (n === i) return; const t = box(rb).top, p = rb.scrollTop > 0 ? [...rb.querySelectorAll('[data-v]')].find(p => box(p).bottom > t + 6) : null, f = p ? (t - box(p).top) / box(p).height : 0;
    i = n; put(); if (p) rb.scrollTop += box(p).top - t + f * box(p).height; try { localStorage.setItem(KEY, STEPS[i]); } catch { } if (rdOn && !wide.matches) { sizeText(rdStep); measure(); arrange(); } // three lines of it stay in sight
  };
  less.addEventListener('click', () => step_(-1)); more.addEventListener('click', () => step_(1));
}
rtab.addEventListener('click', () => { const [t, sure] = passageOf(now); if (!rd || (sure && t && t !== rdFor)) openText(toRef(t)); else openText(rd, rb.dataset.at === `${rd.b}.${rd.c}` ? rb.scrollTop : null); });
$('#rshut').addEventListener('click', closeText);
for (const b of read.querySelectorAll('[data-turn]')) b.addEventListener('click', () => turn(+b.dataset.turn));
rb.addEventListener('click', e => {
  const a = e.target.closest('.nm'), s = a && !String(getSelection()) && parse(a.dataset.go); if (!s) return; const k = (s.e || s.p).key;
  if (now && now.i == null && [now.e?.key, now.e?.c?.key, now.e?.a?.key, now.t === 'm' ? now.p.key : ''].includes(k)) { if (!wide.matches) closeText(); if (s.e) { seek(s.e); flash(calm.matches ? 0 : 900); } return; } // its card is there already
  remember(k); go({ ...s, lit: 1 });
});
rb.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('nm')) { e.preventDefault(); e.target.click(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && rdOn && !about.open && document.activeElement !== q) closeText(); });
{ // on a phone: pull the upper edge, and the text gets higher or lower; push it to the right, and only the small sign is left
  let g = null; // go: 0 = not known yet, 1 = to the right, 2 = higher or lower, -1 = the text scrolls by itself
  const begin = (x, y, t, el) => { g = { x, y, t, h: read.offsetHeight, d: 0, go: 0, head: !!el.closest('.rg,.rh'), key: !!el.closest('button'), last: [[y, t]] }; };
  const move = (x, y, t) => {
    const dx = x - g.x, dy = y - g.y; if (!g.go) { if (Math.hypot(dx, dy) < 6) return false; g.go = g.head && Math.abs(dy) >= Math.abs(dx) ? 2 : dx > Math.abs(dy) * 1.4 ? 1 : -1; if (g.go > 0) read.classList.add('drag'); } if (g.go < 0) return false;
    if (g.go === 1) { g.d = Math.max(0, dx); read.style.transform = `translateX(${g.d}px)`; } else { g.last.push([y, t]); if (g.last.length > 5) g.last.shift(); setTall(Math.max(84, Math.min(textStep('full'), g.h - dy))); measure(); } return true;
  };
  const end = (t, off) => {
    const h = g; g = null; if (!h) return; void read.offsetWidth; read.classList.remove('drag');
    if (h.go === 1) { read.style.transform = ''; if (!off && (h.d > read.offsetWidth * .3 || (h.d > 30 && h.d / Math.max(16, t - h.t) > .45))) closeText(); }
    else if (h.go === 2) {
      const at = ['low', 'half', 'full'].map(k => [k, textStep(k)]), [y0, t0] = h.last[0], [y1, t1] = h.last[h.last.length - 1], v = (y1 - y0) / Math.max(16, t1 - t0), x = rdH; let k;
      if (Math.abs(v) > .45) k = (v > 0 ? at.filter(([, a]) => a < Math.min(x, h.h) - 8).pop() || at[0] : at.find(([, a]) => a > Math.max(x, h.h) + 8) || at[2])[0]; // a quick push: on to the next step
      else k = at.find(([, a]) => Math.abs(a - x) < 24)?.[0] || (x < at[0][1] ? 'low' : Math.round(x / innerHeight * 1000) / 1000); // else it stays where it was let go
      sizeText(k, true); shifted(h.h);
    } else if (!h.go && h.head && !h.key && !off) { const b = rdH; sizeText(rdH < textStep('half') - 24 || rdH > textStep('full') - 24 ? 'half' : 'full', true); shifted(b); } // only touched
  };
  read.addEventListener('touchstart', e => { const t = e.touches[0]; if (wide.matches || e.touches.length > 1 || String(getSelection())) g = null; else begin(t.clientX, t.clientY, e.timeStamp, e.target); }, { passive: true });
  read.addEventListener('touchmove', e => { const t = e.touches[0]; if (g && move(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault(); }, { passive: false });
  read.addEventListener('touchend', e => end(e.timeStamp)); read.addEventListener('touchcancel', e => end(e.timeStamp, true));
  for (const el of read.querySelectorAll('.rg,.rh')) { // the same with a mouse, in a narrow window
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || wide.matches || e.button || e.target.closest('button')) return; begin(e.clientX, e.clientY, e.timeStamp, el); el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (g && e.pointerType !== 'touch') move(e.clientX, e.clientY, e.timeStamp); }); el.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') end(e.timeStamp); }); el.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') end(e.timeStamp, true); });
  }
  const fitAgain = () => { if (rdOn && !wide.matches) { sizeText(rdStep); measure(); } tabOn(); }; addEventListener('resize', fitAgain); wide.addEventListener('change', fitAgain);
}

{ // on a computer: pull its left edge, and it gets wider or narrower; the line one is reading stays where it is. Twice on the edge: as wide as at first
  const edge = read.querySelector('.rg'), root = document.documentElement, KEY = 'bible-map-text-wide', most = () => Math.max(300, innerWidth - 392 - 16 - 150); // the card, and a piece of the map between them
  let w = 0, g = null; try { w = +localStorage.getItem(KEY) || 0; } catch { }
  const top = el => el.getBoundingClientRect().top, line = () => { const t = top(rb), p = [...rb.querySelectorAll('[data-v]')].find(p => p.getBoundingClientRect().bottom > t + 6); return p && rb.scrollTop > 0 ? [p, top(p) - t] : null; };
  const set = (x, l) => { w = x; if (w) root.style.setProperty('--rw', Math.round(Math.max(300, Math.min(most(), w))) + 'px'); else root.style.removeProperty('--rw'); if (l) rb.scrollTop += top(l[0]) - top(rb) - l[1]; };
  const done = () => { if (w) w = Math.max(300, Math.min(most(), w)); try { w ? localStorage.setItem(KEY, Math.round(w)) : localStorage.removeItem(KEY); } catch { } shifted(); };
  edge.addEventListener('pointerdown', e => { if (!wide.matches || e.button) return; e.preventDefault(); g = { x: e.clientX, w: read.offsetWidth, l: line(), go: false }; edge.setPointerCapture(e.pointerId); root.classList.add('widen'); });
  edge.addEventListener('pointermove', e => { if (!g || (!g.go && Math.abs(e.clientX - g.x) < 3)) return; g.go = true; set(g.w + g.x - e.clientX, g.l); });
  for (const k of ['pointerup', 'pointercancel']) edge.addEventListener(k, () => { if (!g) return; const { go } = g; g = null; root.classList.remove('widen'); if (go) done(); });
  edge.addEventListener('dblclick', () => { if (wide.matches) { set(0, line()); done(); } });
  edge.addEventListener('keydown', e => { const d = { ArrowLeft: 40, ArrowRight: -40 }[e.key]; if (d && wide.matches) { e.preventDefault(); set(read.offsetWidth + d, line()); done(); } });
  // pull it out by its title: a window that can be put anywhere; near the right edge it goes back to its place
  const bar = read.querySelector('.rh'), ghost = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ghost', hidden: true })), GAP = 8, lim = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
  const keep = () => { try { localStorage.setItem('bible-map-text-window', JSON.stringify(F)); } catch { } };
  const put = l => { F.w = Math.round(lim(F.w, 300, innerWidth - 2 * GAP)); F.h = Math.round(lim(F.h, 240, innerHeight - 2 * GAP)); F.x = Math.round(lim(F.x, GAP, innerWidth - F.w - GAP)); F.y = Math.round(lim(F.y, GAP, innerHeight - F.h - GAP)); for (const k of ['x', 'y', 'w', 'h']) root.style.setProperty('--f' + k, F[k] + 'px'); if (l) rb.scrollTop += top(l[0]) - top(rb) - l[1]; };
  const dock = () => { const l = line(); F.on = 0; root.classList.remove('float'); ghost.hidden = true; if (l) rb.scrollTop += top(l[0]) - top(rb) - l[1]; keep(); measure(); arrange(); };
  const near = () => F.x + F.w > innerWidth - GAP - 14; let m = null;
  bar.addEventListener('pointerdown', e => { if (!wide.matches || e.button || e.target.closest('button')) return; m = { x: e.clientX, y: e.clientY, r: read.getBoundingClientRect(), id: e.pointerId, go: false }; bar.setPointerCapture(e.pointerId); });
  bar.addEventListener('pointermove', e => {
    if (!m || e.pointerId !== m.id) return; if (!m.go) { if (Math.hypot(e.clientX - m.x, e.clientY - m.y) < 6) return; m.go = true; root.classList.add('moving'); m.l = line(); if (!F.on) { F.on = 1; F.w = F.w || m.r.width; F.h = F.h || Math.min(innerHeight * .7, 640); root.classList.add('float'); m.dx = (m.x - m.r.left) * Math.min(1, F.w / m.r.width); } else m.dx = m.x - m.r.left; m.dy = m.y - m.r.top; F.x = e.clientX - m.dx; F.y = e.clientY - m.dy; put(m.l); return; }
    F.x = e.clientX - m.dx; F.y = e.clientY - m.dy; put(); ghost.hidden = !near();
  });
  for (const k of ['pointerup', 'pointercancel']) bar.addEventListener(k, () => { if (!m) return; const { go } = m; m = null; root.classList.remove('moving'); if (!go) return; if (near()) return dock(); keep(); measure(); arrange(); });
  bar.addEventListener('dblclick', e => { if (wide.matches && F.on && !e.target.closest('button')) dock(); }); $('#rdock').addEventListener('click', dock);
  // and its four edges and corners: bigger, smaller
  for (const d of ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se']) {
    const z = read.appendChild(Object.assign(document.createElement('div'), { className: 'rz' })); z.dataset.e = d; let r = null;
    z.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); r = { X: F.x, Y: F.y, w: F.w, h: F.h, x: e.clientX, y: e.clientY, l: line() }; z.setPointerCapture(e.pointerId); });
    z.addEventListener('pointermove', e => {
      if (!r) return; const dx = e.clientX - r.x, dy = e.clientY - r.y, W = innerWidth - GAP, H = innerHeight - GAP;
      if (d.includes('e')) F.w = lim(r.w + dx, 300, W - r.X); if (d.includes('s')) F.h = lim(r.h + dy, 240, H - r.Y);
      if (d.includes('w')) { F.w = lim(r.w - dx, 300, r.X + r.w - GAP); F.x = r.X + r.w - F.w; } if (d.includes('n')) { F.h = lim(r.h - dy, 240, r.Y + r.h - GAP); F.y = r.Y + r.h - F.h; } put(r.l);
    });
    for (const k of ['pointerup', 'pointercancel']) z.addEventListener(k, () => { if (!r) return; r = null; keep(); measure(); arrange(); });
  }
  const ready = () => { if (wide.matches) { edge.tabIndex = 0; edge.title = '左右拉，可以調寬、調窄'; edge.setAttribute('role', 'separator'); edge.setAttribute('aria-orientation', 'vertical'); edge.setAttribute('aria-label', '經文的寬度，用左右鍵調整'); } else for (const a of ['tabindex', 'title', 'role', 'aria-orientation', 'aria-label']) edge.removeAttribute(a); bar.title = wide.matches ? '按住這一列，可以拉到別的地方' : ''; if (w) set(w); if (F.on && F.w) { root.classList.add('float'); if (wide.matches) put(); } };
  ready(); addEventListener('resize', ready);
}

/* ------------------------------------------------------------------ search box */
let pick = -1, rowsNow = [];
const recent = () => { try { return JSON.parse(localStorage.getItem('bible-map-recent') || '[]').filter(k => E.has(k)).slice(0, 6); } catch { return []; } };
const remember = k => { try { localStorage.setItem('bible-map-recent', JSON.stringify([k, ...recent().filter(x => x !== k)].slice(0, 8))); } catch { } };
function descr(r) {
  const e = r.e; if (e.t === 'm') return (r.via ? `也叫「${r.via}」。` : '') + e.who; let a = e.t === 'c' ? (['palestine', 'gaza-strip', 'golan'].includes(e.id) ? '現在的地方' : '現在的國家') : e.t === 't' ? `現在的城市，${e.co}` : e.t === 'w' ? '現在的名字' : e.t === 'a' ? `${inTE(e)}的地方，現在是${e.today}` : e.sea ? (e.sg ? `現在叫${e.sg}` : inTE(e)) : e.lo == null ? '地點不知道' : e.same ? `現在也叫這個名字${e.co ? '，' + e.co : ''}` : e.sign ? `現在：${e.today || e.sign}${e.co ? '，' + e.co : ''}` : /不確定|不知道/.test(e.today) ? e.today : `現在：${e.co ? e.co + '，' : ''}${e.today}`;
  if (r.via && flat(r.via) !== flat(e.n)) a = (r.w === 1 ? `也寫作「${r.via}」。` : r.w === 4 && !a.includes(r.via) ? `在${r.via}附近。` : '') + a; return a;
}
const aBook = b => { const n = inBook(b).length; return n ? `整卷提到 ${n} 個地方，也可以選一${unit(b)}` : '這卷書沒有提到地圖上的地名'; };
const rowHtml = (r, i) => `<button type="button" class="row" role="option" id="o${i}" data-i="${i}" aria-selected="false"><span class="mk"><i class="${r.mk || dotcls(r.e)}">${r.ic || ''}</i></span><span><b>${esc(r.n || r.e.n)}</b><small>${esc(r.d ?? descr(r))}</small></span></button>`;
function suggest() {
  const v = q.value.trim(); $('#clr').hidden = !q.value; pick = -1; rowsNow = []; let h = '';
  if (!v) {
    const r = recent().map(k => E.get(k)); h = `<p class="hint">打一個地名，地圖就移過去。也可以打人名、章節，或貼上一整段經文。</p><div class="try">${['以弗所', '希臘', '耶洗別', '徒 16', '太 2'].map(t => `<button type="button" class="chip" data-q="${t}">${t}</button>`).join('')}</div>${r.length ? `<p class="hint">最近找過</p><div class="try">${r.map(e => chip(e)).join('')}</div>` : ''}`;
  } else {
    const r = readRef(v); if (r) { const B = books[r.b]; rowsNow.push(r.bad ? { bad: 1, mk: 'v', ic: '經', n: B.full, d: `只有 ${B.ch} ${r.b === 18 ? '篇' : '章'}，點這裡選一章`, s: { t: 'b', b: r.b } } : r.c ? { mk: 'v', ic: '經', n: `${B.full} ${r.c}${r.v1 ? ':' + r.v1 + (r.v2 > r.v1 ? '–' + r.v2 : '') : r.b === 18 ? ' 篇' : ' 章'}`, d: (n => n ? `提到 ${n} 個地方，點這裡全部亮起來` : '沒有提到地圖上的地名')(new Set(chap(r.b, r.c).filter(([x]) => !r.v1 || (x >= r.v1 && x <= r.v2)).map(x => x[1])).size), s: { t: 'v', ...r } } : { mk: 'v', ic: '經', n: B.full, d: aBook(r.b), s: { t: 'b', b: r.b } }); }
    const l = scan(v), f = flat(v); if (!r && l.length > 1 && (f.length > 8 || /[，。、；,;\s]/.test(v))) rowsNow.push({ mk: 'v', ic: '文', n: `這段話裡的 ${l.length} 個地名`, d: l.slice(0, 6).map(e => e.n).join('、') + (l.length > 6 ? '…' : ''), s: { t: 's', txt: v, list: l } });
    const bk = !r && v.length < 3 && books.find(b => b.ab === (s2t[v] || v)); if (bk && !lookup(v).some(x => x.s > 95)) rowsNow.push({ mk: 'v', ic: '經', n: bk.full, d: aBook(bk.i), s: { t: 'b', b: bk.i } });
    // a person with just this name comes before the journeys; then the journeys and the events; then places and other names
    const all = r?.c ? [] : f.length > 14 && l.length ? l.slice(0, 10).map(e => ({ e, s: { t: 'e', e } })) : lookup(v).map(x => ({ ...x, sc: x.s, s: asked(x.e), ...(x.e.t === 'm' ? { mk: 'v', ic: '人' } : {}) })), k0 = all.findIndex(x => !(x.e.t === 'm' && x.sc > 98));
    // (a place with exactly this name, such as 大衛城, comes before what happened there)
    if (!r) { const tp = topics(v); rowsNow.push(...all.splice(0, k0 < 0 ? all.length : k0)); if (tp.length) { const at = all.findIndex(x => sameName(x, f)); if (at >= 0) rowsNow.push(...all.splice(at, 1)); rowsNow.push(...tp); } }
    if (!r || !r.c) {
      const hits = all;
      const bks = r || !han(f) || (f.length < 2 && hits.length > 4) ? [] : books.filter(b => flat(b.full).startsWith(f)).slice(0, 6).map(b => ({ mk: 'v', ic: '經', n: b.full, d: aBook(b.i), s: { t: 'b', b: b.i } })), cutAt = hits.findIndex(h => !(h.sc >= 90)), at = cutAt < 0 ? hits.length : cutAt;
      rowsNow.push(...hits.slice(0, at), ...bks, ...hits.slice(at));
    }
    h = rowsNow.length ? rowsNow.map(rowHtml).join('') : `<div class="none"><b>沒有找到「${esc(v.slice(0, 20))}」</b>這張地圖有聖經提到的地方、常讀到的人物，和附近現在的國家、城市。換一個寫法試試看，或打章節，例如 徒 16。</div>`;
  }
  sug.innerHTML = h; sug.scrollTop = 0; sug.hidden = false; q.setAttribute('aria-expanded', 'true'); measure();
}
function hideSug() { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); }
function choose(s) { if (!s) return; snap = 'half'; tall = 0; if (s.t === 'e' || s.t === 'm') { const e = s.e || s.p; remember(e.key); q.value = e.n; } q.blur(); $('#clr').hidden = !q.value; go({ ...s, move: 1 }); }
let comp = false; q.addEventListener('compositionstart', () => comp = true); q.addEventListener('compositionend', () => { comp = false; suggest(); });
q.addEventListener('input', () => { if (!comp || q.value) suggest(); }); q.addEventListener('focus', () => { suggest(); if (q.value) setTimeout(() => q.select(), 0); });
q.addEventListener('keydown', e => {
  if (e.isComposing) return; if (e.key === 'Escape') { hideSug(); q.blur(); return; }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rowsNow.length) { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + rowsNow.length) % rowsNow.length; sug.querySelectorAll('.row').forEach((r, i) => { r.classList.toggle('on', i === pick); r.setAttribute('aria-selected', i === pick); if (i === pick) { r.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', r.id); } }); }
});
$('#find').addEventListener('submit', e => { e.preventDefault(); if (sug.hidden || comp) suggest(); const r = rowsNow[pick < 0 ? 0 : pick]; if (r) choose(r.s); });
sug.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') e.preventDefault(); });
sug.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q) { q.value = b.dataset.q; suggest(); const r = rowsNow[0]; if (r) choose(r.s); } else if (b.dataset.go) choose(parse(b.dataset.go)); else choose(rowsNow[+b.dataset.i]?.s); });
$('#clr').addEventListener('click', () => { q.value = ''; q.focus(); suggest(); });
document.addEventListener('pointerdown', e => { if (!sug.hidden && !e.target.closest('#sug,#top')) { hideSug(); q.blur(); } });

/* ------------------------------------------------------------------ buttons */
body.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('see' in d) return seeAll(); if (d.rd) return openText(toRef(d.rd));
  if (d.ch) { const b = now?.b; if (b != null) go(+d.ch ? { t: 'v', b, c: +d.ch, v1: 0, v2: 0 } : { t: 'b', b }, false); }
  else if (d.vs) { const s = parse('v=' + d.vs); if (s) go(s, false); }
  else if (d.pl) go({ t: 'm', p: now.p, i: now.i === +d.pl ? null : +d.pl, was: now.was }, false);
  else if (d.go) { const s = parse(d.go); if (s?.t === 'e' || s?.t === 'm') remember((s.e || s.p).key); if (s) go(s); }
  else if ('more' in d) { b.parentNode.nextElementSibling.hidden = false; b.remove(); }
  else if (d.rt) go(press(d.rt), false);
  else if (d.side) { // the other side of the same person; and back again to the parts that were open
    if (d.side === now.t) return; go(d.side === 'm' ? { t: 'm', p: personOf(now.g), i: null, was: now } : now.was || way(partsOf(ownG(now.p))[0]), false);
  }
  else if (d.st) { const [k, i] = d.st.split('.'); go(way(k, +i, now), now.i == null); }
});
body.addEventListener('toggle', e => { const k = e.target.dataset?.p; if (k) unfolded[e.target.open ? 'add' : 'delete'](k); }, true);
/** a name in the card, as something the map can point at */
function pointAt(b) {
  const d = b.dataset, k = d.go || ''; if (d.pl) { const r = now?.p?.rows[+d.pl]; return !r?.e ? null : r.at ? { k: 'm' + r.j, src: r.at, n: r.e.n, sg: '', lo: r.lo, la: r.la } : pointAt({ dataset: { go: r.e.key } }); } if (d.st || /^r=\w+\./.test(k)) { const [a, i] = d.st ? [d.st.split('.')[0], +d.st.split('.')[1]] : [k.slice(2).split('.')[0], +k.split('.')[1] - 1], t = routeOf(a)?.stops[i]; return t && t.lo != null ? { k: 'r' + a + i, s: t, n: t.n, sg: t.p?.sign || '', lo: t.lo, la: t.la } : null; }
  const e = E.get(k); if (!e) return null; let { lo, la } = e; if (e.sea) { const c = map.getCenter(), q = [...e.sea].sort((a, b) => dist(a[0], a[1], c.lng, c.lat) - dist(b[0], b[1], c.lng, c.lat))[0]; [lo, la] = q; }
  return lo == null ? null : { k, src: e.t !== 'c' && e.a ? e.a : e, e: e.t === 'c' && e.a ? e.a : e, n: e.n.replace(/（.*/, ''), sg: e.t === 'p' ? e.sign || e.sg || '' : '', lo, la, land: e.t === 'a' || e.t === 'c' || !!e.sea || e.k === 'r' };
}
/* only when the mouse really moves (or the card moves under it): a new card that appears under a resting mouse does not count */
let mx = -9, my = -9, still = true, rowOn = null;
const hoverOn = el => { const b = el?.closest?.('#body [data-go],#body [data-st],#body [data-pl],#rb [data-go]') || el?.closest?.('#body .pl')?.querySelector('[data-pl]') || null; if (b === rowOn && !!b === !!hov) return; rowOn = b; point(b ? pointAt(b) : null); };
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || (still && Math.abs(e.clientX - mx) + Math.abs(e.clientY - my) < 3)) return; still = false; mx = e.clientX; my = e.clientY; hoverOn(e.target); }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => point(rowOn = null));
let rolling = 0; for (const x of [sheet, read]) x.addEventListener('scroll', () => { if (!still && !rolling) rolling = requestAnimationFrame(() => { rolling = 0; hoverOn(document.elementFromPoint(mx, my)); }); }, { capture: true, passive: true });
foot.addEventListener('click', e => { const b = e.target.closest('button'), s = b && now?.t === 'r' && now.i != null && stepTo(+b.dataset.step); if (s) go(s, false); });
$('#shut').addEventListener('click', leave); $('#back').addEventListener('click', () => history.back());
for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => {
  const m = b.dataset.m; hideSug(); snap = 'half'; tall = 0; if (m === 'J' || m === 'P') return go(now?.t === 'r' && now.g === m && now.on.length ? { t: 'r', g: m, k: now.all ? m : now.k, i: null, all: now.all, on: now.on } : way(partsOf(m)[0]));
  if (m === 'M') return go({ t: 'M' }); if (m === 'N' || m === 'O') return go({ t: 'B', k: m });
  baseMode = m; if (now && now.t !== 'e' && now.t !== 'at') leave(); else if (!wide.matches) closeText(); setMode(m); arrange(); toast('顏色是現在的國家', 3600);
});
$('#zin').addEventListener('click', () => map.zoomIn({ duration: 250 })); $('#zout').addEventListener('click', () => map.zoomOut({ duration: 250 })); $('#home').addEventListener('click', goHome);
/* the support button: put away at the edge, it stays there the next time too */
{ const sup = $('#sup'), put = (on, by) => { sup.classList.toggle('min', on); if (!by) return; try { localStorage.setItem('sup', on ? 'min' : ''); } catch { } $(on ? '#supmax' : '#supmin').focus({ preventScroll: true }); arrange(); };
  let was = ''; try { was = localStorage.getItem('sup'); } catch { } put(was === 'min'); $('#supmin').addEventListener('click', () => put(true, 1)); $('#supmax').addEventListener('click', () => put(false, 1)); }
/* day and night: a moon by day, a sun by night. The choice is kept; index.html looks at it before anything is drawn */
function repaint() {
  if (!map.getLayer('sea')) return map.once('load', repaint); hands(); sprites.clear(); markCache = null; for (const l of layers()) for (const k in l.paint) if (/color$/.test(k)) map.setPaintProperty(l.id, k, l.paint[k]);
  if (map.getLayer('relief')) map.setPaintProperty('relief', 'raster-brightness-max', C.relief); drawWays(); arrange();
}
{ const b = $('#nite'), say = () => { b.setAttribute('aria-label', b.title = night ? '換成日間模式' : '換成夜間模式'); $('meta[name=theme-color]').content = SEA; };
  b.addEventListener('click', () => { dress(!night); document.documentElement.classList.toggle('night', night); try { night ? localStorage.setItem('bible-map-night', 1) : localStorage.removeItem('bible-map-night'); } catch { } say(); repaint(); }); say(); }
/* the first visit: one sentence about what this map is for, shown with real places on the map itself, and three ways to begin. Nobody has to watch anything: one press and he is there */
const hello = (() => {
  const d = $('#hello'), flip = d.querySelector('.flip'), pin = d.querySelector('.pin'), hp = d.querySelector('.hp'), KEY = 'bible-map-hello', L = [['p=ephesus', '土耳其的塞爾丘克'], ['p=corinth', '希臘的科林斯'], ['p=nineveh', '伊拉克的摩蘇爾'], ['p=joppa', '以色列的雅法']];
  let t, n = 0, run = 0, at = null, seen = false; try { seen = !!localStorage.getItem(KEY); } catch { seen = true; }
  /* the red dot stays on its place, also while the map still settles or the phone is turned */
  const stick = () => { if (!at) return; const p = map.project([at.lo, at.la]); pin.style.left = p.x + 'px'; pin.style.top = p.y + 'px'; };
  const turn = () => {
    const me = ++run, [k, w] = L[n % L.length], e = E.get(k), r = hp.getBoundingClientRect(), x = wide.matches ? (r.right + innerWidth) / 2 : innerWidth / 2, y = wide.matches ? innerHeight / 2 : Math.max(topEnd() + 40, (topEnd() + r.top) / 2);
    pin.classList.remove('on'); flip.classList.toggle('off', n > 0); atHome = false; again = null; const o = { center: [e.lo, e.la], zoom: wide.matches ? 6.4 : 6, offset: [x - innerWidth / 2, y - innerHeight / 2] };
    /* the words change when the map has really arrived, however slow the phone is */
    const land = () => { if (me !== run || !d.open) return; at = e; stick(); pin.classList.add('on'); flip.querySelector('b').textContent = e.n; flip.querySelector('span').textContent = w; flip.classList.remove('off'); if (++n < 5 && !calm.matches) /* each of them once, and then it is quiet */ t = setTimeout(turn, 3200); };
    if (calm.matches) { map.jumpTo({ center: o.center, zoom: o.zoom }); map.panBy([-o.offset[0], -o.offset[1]], { duration: 0 }); land(); } else { map.flyTo({ ...o, duration: n ? 2000 : 1500 }); map.once('moveend', land); }
  };
  const open = () => { if (d.open) return; n = 0; at = null; d.showModal(); hp.focus({ preventScroll: true }); map.on('move', stick); turn(); };
  const end = () => { run++; clearTimeout(t); map.off('move', stick); pin.classList.remove('on'); }, done = f => { end(); map.stop(); d.close(); if (f) f(); else goHome(); };
  d.addEventListener('close', () => { end(); seen = true; try { localStorage.setItem(KEY, 1); } catch { } }); d.addEventListener('cancel', e => { e.preventDefault(); done(); });
  d.addEventListener('click', e => {
    const b = e.target.closest('button'), k = b?.dataset.h; if (!b) { // beside it: that is the map, with its own buttons, and they do what they always do
      if (e.target.closest('.hp')) return; done(); const x = document.elementFromPoint(e.clientX, e.clientY)?.closest('#top button,#q,#ctl button,#sup button'); return x && (x === q ? q.focus() : x.click());
    }
    if (k === 'q') done(() => { goHome(); q.focus(); }); else if (k === 'r') done(() => go({ ...way(partsOf('P')[0], 0), move: 1 })); else if (k === 'v') done(() => { go({ ...parse('v=徒 16'), move: 1 }); openText(toRef('徒 16')); }); else done();
  });
  /* only on the bare map: not for somebody who comes with a link to a place, and not while he is already at work */
  return { open, first: () => { if (!seen && !now && !about.open && !rdOn && document.activeElement !== q && !q.value) open(); } };
})();
/* and one thing to know about what is open now, each of them only once: [what it says, what it points at (or nothing), when it may be said, under it] */
const tell = (() => {
  const t = $('#tell'), KEY = 'bible-map-told', both = () => wide.matches || !rdOn, kind = s => !s ? '' : s.t === 'r' && s.i != null ? 's' : s.t;
  const T = {
    e: ['點地圖上別的地名，也有介紹', null, both], r: ['點地圖上的號碼，看那裡發生什麼事', null, both], s: ['按「下一站」，跟著他往下走', () => foot.querySelector('[data-step="1"]'), both],
    v: ['按「讀經文」，整章就出來', () => body.querySelector('[data-rd]'), () => !rdOn], t: ['經文裡的地名可以點，地圖會指給你看', () => { const r = rb.getBoundingClientRect(); return [...rb.querySelectorAll('.nm[data-go^="p="]')].find(a => { const q = a.getBoundingClientRect(); return q.top > r.top && q.bottom < r.bottom - 60; }); }, () => rdOn, 1]
  };
  let told = [], a, b, y0 = 0; try { told = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { } const off = () => { clearTimeout(a); clearTimeout(b); t.hidden = true; };
  addEventListener('pointerdown', off, true); addEventListener('resize', off); addEventListener('keydown', off, true); rb.addEventListener('scroll', () => { if (!t.hidden && Math.abs(rb.scrollTop - y0) > 12) off(); }, { passive: true });
  return s => {
    off(); const k = s === 't' ? s : kind(s); if (!T[k] || told.includes(k)) return;
    let n = 0; const say = () => {
      const [w, f, ok, under] = T[k], e = f && f(), c = sheet.getBoundingClientRect(); if ((k !== 't' && kind(now) !== k) || !ok() || $('dialog[open]') || !sug.hidden) return; if (f && !e) { if (++n < 12) a = setTimeout(say, 500); return; } /* the text is still on its way */ const r = e && e.getBoundingClientRect(); if (r && (r.bottom > innerHeight - 4 || !r.width)) return;
      t.textContent = w; t.className = !e ? 'flat' : under ? 'under' : ''; t.hidden = false; const W = t.offsetWidth, H = t.offsetHeight;
      const x = r ? r.left + r.width / 2 : wide.matches ? (c.right + (rdOn && !win() ? read.getBoundingClientRect().left : innerWidth)) / 2 : innerWidth / 2, L = Math.max(16, Math.min(innerWidth - W - 16, x - W / 2));
      t.style.left = L + 'px'; t.style.top = (r ? under ? r.bottom + 11 : r.top - H - 12 : (wide.matches ? innerHeight - 28 : c.top) - H - 12) + 'px'; t.style.setProperty('--ax', Math.max(16, Math.min(W - 16, x - L)) + 'px');
      told.push(k); try { localStorage.setItem(KEY, JSON.stringify(told)); } catch { } b = setTimeout(off, 7000); y0 = rb.scrollTop;
    }; a = setTimeout(say, 1900);
  };
})();
const about = $('#about');
$('#toagain').addEventListener('click', () => { about.close(); if (rdOn) closeText(); if (now) leave(); setTimeout(hello.open, 350); });
$('#abc').innerHTML = `<h3>怎麼找</h3><ul><li><span class="mk"><i class="v">名</i></span><span>打地名：<b>希臘</b>、<b>特羅亞</b>。聖經裡的名字、舊版的寫法、現在的城市都可以，音對了字打錯也找得到。</span></li><li><span class="mk"><i class="v">人</i></span><span>打人名：<b>耶洗別</b>、<b>亞伯拉罕</b>，或從上面的<b>人物</b>選一位。卡片上有家鄉、住過的地方、大事和過世的地方；點一行，地圖就指到那裡。</span></li><li><span class="mk"><i class="v">經</i></span><span>打章節：<b>徒 16</b>、<b>創 12:1–9</b>、<b>使徒行傳十六章</b>。那裡提到的地方會全部亮起來。</span></li><li><span class="mk"><i class="v">文</i></span><span>貼一段經文：裡面的地名會自動找出來。</span></li><li><span class="mk"><i class="v">卷</i></span><span>上面的<b>新約</b>、<b>舊約</b>：選一卷書，整卷提到的地方會閃三秒，地圖留在你原來看的地方；想靠近看，按<b>集中看</b>。再點一章，就只看那一章。</span></li><li><span class="mk"><i class="v">讀</i></span><span>讀經文：按<b>讀經文</b>，或點卡片上的章節，經文就出來，那幾節用底色標出來。經文裡的地名、人名都可以點，點一下就有介紹。<span class="wd">拉經文的左緣，可以調寬、調窄；按住經文最上面那一列，可以拉出來放到任何地方，拉回最右邊就靠回去。看完按<b>收起</b>，要再看，按右邊的<b>經文</b>。</span><span class="nr">拉上緣的橫線，可以調高、調低。往右推，或按<b>收起</b>，就縮成右邊的小圖示，點一下再回來。</span></span></li><li><span class="mk"><i class="v">字</i></span><span>經文的字太小或太大：按經文上面的 <b>A−</b>、<b>A+</b>。下次打開還是一樣大。</span></li><li><span class="mk"><i class="v">夜</i></span><span>晚上看：按最上面的<b>月亮</b>，整張地圖和經文都變暗，不刺眼；再按<b>太陽</b>就變回來。</span></li><li class="ms"><span class="mk"><i class="v">滑</i></span><span>滑鼠移到卡片或經文裡的地名，地圖上那個地方就亮起來；移開就不亮。</span></li><li><span class="mk"><i class="v">路</i></span><span>路線圖有 ${WAYS.length} 個人：上面的<b>耶穌</b>、<b>保羅</b>，還有<b>人物</b>裡的亞伯拉罕、摩西、大衛、彼得等等，用法都一樣。點哪一段，就只看那一段；按<b>全選</b>，整條路一起看，再按一次就全部取消。按<b>人物卡</b>，可以換到他的介紹，再按<b>路線圖</b>就換回來。想靠近看，按<b>集中看</b>。點一站，或點那條線，就寫出那一段幾公里，其他段會變淡；再點一次就恢復。也可以打一件事，例如<b>過紅海</b>、<b>水變酒</b>、<b>獅子坑</b>。</span></li><li><span class="mk"><i class="v">拉</i></span><span>下面的說明擋到地圖：往下拉就變短，往上拉就變長。拉到最短也不會關掉，按 ✕ 才會關。</span></li><li><span class="mk"><i class="v">點</i></span><span>點地圖上任何一個地方：告訴你現在是哪一國，新約、舊約時候叫什麼。</span></li></ul><h3>地圖上的記號</h3><ul><li><span class="mk"><i class="n"></i></span><span><span class="dy">黑色</span><span class="nt">白色</span>的字：聖經裡的城。<span style="color:var(--brown)">咖啡色的字</span>：聖經裡的地區</span></li><li><span class="mk"><i class="s"></i></span><span><span class="sign">藍色的字</span>：現在的名字。「近」是古城在這個城附近</span></li><li><span class="mk"><i style="background:var(--red)"></i></span><span>紅色：你剛才找的地方</span></li><li><span class="mk"><i style="border-radius:0;background:none;height:0;width:22px;border-top:2px dashed var(--border)"></i></span><span>虛線：現在的國界</span></li></ul><h3>放到手機主畫面</h3><p>iPhone：用 Safari 打開，按下面的分享按鈕，選「加入主畫面」。<br>Android：用 Chrome 打開，按右上角選單，選「加到主畫面」或「安裝應用程式」。</p><p>加好以後，先在有網路的時候從主畫面打開一次。</p><p id="offst">第一次打開以後，地圖和整本經文會存在手機裡，沒有網路也能看。</p><h3>要留意的地方</h3><p>省界、支派的地、每個人走的路線，還有耶路撒冷那時候的城牆，都只是大概。有些古城的位置，學者看法不同，或是根本不知道，卡片上會寫出來。常見的地名用和合本修訂版的寫法；很小的地名用新標點和合本的寫法。經文用的是 1919 年的和合本，有些地名寫得不一樣，例如大馬色就是大馬士革，點了一樣找得到。有 ${places.length} 個地點，只有少數地名沒有收進來。</p><h3>資料來源</h3><p class="src">經文：和合本（1919），文字取自 Open Bibles（公有領域），和其他電子版逐節對照過，用字改成現在的寫法。經文裡的人名是哪一位：用 STEPBible.org 的 TIPNR（CC BY 4.0）和 Theographic（CC BY-SA 4.0）逐節核對過。地點和經文章節：OpenBible.info（CC BY 4.0），經過整理和對照。國界、河流、湖泊：Natural Earth。海岸線：GSHHG（LGPL）。山的陰影：shadedrelief.com，Tom Patterson。羅馬的省界：Digital Atlas of the Roman Empire（CC BY）。耶路撒冷的舊城牆和汲淪溪：© OpenStreetMap 貢獻者（ODbL）。地圖程式：MapLibre GL JS。</p>`;
$('#help').addEventListener('click', () => { hideSug(); about.showModal(); }); $('#abx').addEventListener('click', () => about.close()); about.addEventListener('click', e => { if (e.target === about) about.close(); });

/* ------------------------------------------------------------------ start */
map.on('click', e => {
  const h = under(e.point); if (!h && rdOn && !wide.matches) return; /* reading: a tap on empty land does not put the text away */ if (h?.stop) { // all that happened at this number, in the parts that are drawn; again on the same number: the next one
    const at = h.stop.at, j = at.findIndex(([r, i]) => now.k === r.k && now.i === i), [r, i] = j < 0 ? at.find(([r]) => r.k === now.k) || at[0] : at[(j + 1) % at.length]; return go({ ...way(r.k, i, now), here: 1 }, now.i == null);
  }
  // the length on the line: shown by a tap on the line, put away by one more, and then it stays away until a line is tapped again
  const w = cur && wayTo(cur.r, cur.i), here = q => !!w && w.r === q.r && w.i === q.i;
  if (h?.tag || (h?.legs && lengths && solo && h.legs.some(here))) { lengths = solo = false; drawWays(); return arrange(); }
  if (h?.legs) { const q = h.legs.find(q => !here(q)) || h.legs[0]; lengths = solo = true; if (here(q)) { drawWays(); return arrange(); } return go({ ...way(q.r.k, q.i, now), here: 1 }, now.i == null); }
  // a place that belongs to the person on the card: its line in the card is marked; on the same place again: the next line about it
  if (h?.e && now?.t === 'm') { const l = now.p.rows.filter(r => r.e?.lo != null && (r.at ? r.at === h.e : r.e === h.e || r.e.a === h.e || r.e === h.e.c)); if (l.length) return go({ t: 'm', p: now.p, i: l[(l.findIndex(r => r.j === now.i) + 1) % l.length].j, was: now.was }, false); }
  if (h?.e) { const e2 = h.e.c?.t === 'c' ? h.e.c : h.e; remember(e2.key); return go({ t: 'e', e: e2 }); }
  if (onWay()) return; const s = { t: 'at', lo: e.lngLat.lng, la: e.lngLat.lat }; if (cardAt(s)) go(s); else if (now) leave();
});
if (matchMedia('(hover:hover)').matches) map.on('mousemove', e => map.getContainer().classList.toggle('point', !!under(e.point)));
for (const k of ['dragstart', 'zoomstart']) map.on(k, e => { if (e.originalEvent) { moved = true; atHome = false; } });
map.on('render', draw); map.on('move', later); map.on('moveend', () => { clearTimeout(timer); timer = 0; arrange(); goal = null; if (seen_ && !seen_.way) sideNote(seen_.l); hint(); });
map.on('resize', () => { size(); measure(); arrange(); });
const ready = Promise.race([Promise.all([document.fonts.load('700 16px "BM Serif"', '聖經地圖'), document.fonts.load('500 16px "BM Serif"', '希臘')]), new Promise(r => setTimeout(r, 2500))]);
map.on('load', async () => {
  await ready; map.getCanvasContainer().after(over); size(); lens(); measure(); arrange(); const s = location.search.includes('q=') ? ask(new URLSearchParams(location.search).get('q')) : parse(location.hash); if (s) show({ ...s, move: 1 }); clearTimeout(slow); $('#load').classList.add('off'); setTimeout(() => $('#load')?.remove(), 300); mountains(); window.__ready = true; if (!location.hash && !location.search) setTimeout(hello.first, 300);
});
addEventListener('resize', measure); window.visualViewport?.addEventListener('resize', measure); new ResizeObserver(measure).observe($('#top')); new ResizeObserver(() => measure()).observe(sheet); document.fonts.ready.then(() => { sprites.clear(); arrange(); });
/* kept on the phone: first the map, then, when everything else is done, all 66 books */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const sw = navigator.serviceWorker, say = t => { const p = $('#offst'); if (p) p.textContent = t; };
  sw.register('sw.js').then(() => sw.ready).then(r => { say('這張地圖已經存好了，沒有網路也能看。經文也正在存。'); if (!navigator.connection?.saveData) setTimeout(() => (sw.controller || r.active)?.postMessage('keep the text'), 5000); }).catch(() => { });
  sw.addEventListener('message', e => { if (e.data === 'kept') say('地圖和整本經文都存好了，沒有網路也能看。'); });
}
window.__app = { marks, rd: () => rd && { b: books[rd.b].ab, c: rd.c, l: rd.l, on: rdOn }, rdH: () => rdH, textStep, toRef, passageOf, todayOf, nowIn, signOf, nameOf, one: () => { const w = stretch(); return w ? `${w.from.n}→${cur.r.stops[cur.i].n}` : ''; }, people, pill: () => pill, spot: () => !!sel?.of, at: k => { const e = E.get(k), q = map.project([e.lo, e.la]); return [q.x, q.y]; }, noName: p => p.rows.map(r => r.at || r.e).filter(e => e?.lo != null && !e.sea).map(e => itemOf.get(e.a || e)).filter((i, n, l) => l.indexOf(i) === n && !(i.on && i.on.a)).map(i => i.e.n).join('、'), arrange, draw, glow: () => JSON.stringify({ flashing, flashAt, hov: hov?.n }), books, inBook, tag: () => tag && { ...tag, px: tag.x * K.kx + K.x, py: tag.y * K.ky + K.y }, lookup, readRef, scan, ask, items, go, parse, places, areas, lands, routes, E, named, state: () => ({ mode, now: keyOf(now), sel: sel?.n, focus: focus ? [...focus].map(e => e.n) : null, on: [...onRoutes] }), shown: () => items.filter(i => i.on?.a).map(i => i.e.n) };
