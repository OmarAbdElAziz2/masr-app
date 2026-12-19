'use strict';
/* مصر اليوم — لوحة متابعة شخصية. كل رقم على الشاشة يأتي من مصدر مذكور بجانبه. */

const VERSION = '1.0.0';
const LS = 'misr.v1.';
const CFG = {
  fx: 'https://open.er-api.com/v6/latest/USD',
  fxDaily: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{d}/v1/currencies/usd.json',
  gold: 'https://api.gold-api.com/price/XAU',
  wx: { lat: 30.0444, lon: 31.2357, place: 'القاهرة' },
  intervals: { fx: 5 * 60e3, wx: 10 * 60e3, news: 4 * 60e3 }
};

/* ---------- المصادر ---------- */
const SRC = [
  { id:'masryalyoum', name:'المصري اليوم', cls:'indep', tag:'مصرية خاصة', stream:'eg', lang:'ar', feed:'https://www.almasryalyoum.com/rss/rssfeed', site:'https://www.almasryalyoum.com', mode:'direct' },
  { id:'youm7', name:'اليوم السابع', cls:'indep', tag:'مصرية خاصة', stream:'eg', lang:'ar', feed:'https://www.youm7.com/rss/SectionRss?SectionID=65', site:'https://www.youm7.com', mode:'r2j' },
  { id:'madamasr', name:'مدى مصر', cls:'indep', tag:'مصرية مستقلة', stream:'eg', lang:'ar', feed:'https://www.madamasr.com/feed/', site:'https://www.madamasr.com', mode:'r2j' },
  { id:'egyindep', name:'Egypt Independent', cls:'indep', tag:'مصرية مستقلة (إنجليزية)', stream:'eg', lang:'en', feed:'https://www.egyptindependent.com/feed/', site:'https://www.egyptindependent.com', mode:'r2j' },
  { id:'cnnar', name:'CNN بالعربية', cls:'foreign', tag:'أجنبية', stream:'world', lang:'ar', feed:'https://arabic.cnn.com/api/v1/rss/rss.xml', site:'https://arabic.cnn.com', mode:'direct' },
  { id:'skyar', name:'سكاي نيوز عربية', cls:'arab', tag:'عربية', stream:'world', lang:'ar', feed:'https://www.skynewsarabia.com/rss', site:'https://www.skynewsarabia.com', mode:'direct' },
  { id:'aawsat', name:'الشرق الأوسط', cls:'arab', tag:'عربية', stream:'world', lang:'ar', feed:'https://aawsat.com/feed', site:'https://aawsat.com', mode:'direct' },
  { id:'dw', name:'DW عربية', cls:'foreign', tag:'أجنبية', stream:'world', lang:'ar', feed:'https://rss.dw.com/rdf/rss-ar-all', site:'https://www.dw.com/ar', mode:'direct' },
  { id:'bbcar', name:'بي بي سي عربية', cls:'foreign', tag:'أجنبية', stream:'world', lang:'ar', feed:'https://feeds.bbci.co.uk/arabic/rss.xml', site:'https://www.bbc.com/arabic', mode:'r2j' },
  { id:'aljazeera', name:'الجزيرة', cls:'arab', tag:'عربية', stream:'world', lang:'ar', feed:'https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9', site:'https://www.aljazeera.net', mode:'r2j' },
  { id:'france24', name:'فرانس 24 عربية', cls:'foreign', tag:'أجنبية', stream:'world', lang:'ar', feed:'https://www.france24.com/ar/rss', site:'https://www.france24.com/ar', mode:'r2j' },
  { id:'anadolu', name:'وكالة أناضول', cls:'foreign', tag:'أجنبية (تركيا)', stream:'world', lang:'ar', feed:'https://www.aa.com.tr/ar/rss/default?cat=guncel', site:'https://www.aa.com.tr/ar', mode:'r2j' },
  { id:'aljazeeraen', name:'Al Jazeera English', cls:'foreign', tag:'أجنبية (إنجليزية)', stream:'world', lang:'en', feed:'https://www.aljazeera.com/xml/rss/all.xml', site:'https://www.aljazeera.com', mode:'r2j' },
  { id:'bbcworld', name:'BBC World', cls:'foreign', tag:'أجنبية (إنجليزية)', stream:'world', lang:'en', feed:'https://feeds.bbci.co.uk/news/world/rss.xml', site:'https://www.bbc.com/news/world', mode:'r2j' },
  { id:'unnews', name:'أخبار الأمم المتحدة', cls:'official', tag:'رسمية دولية', tier:'official', stream:'desk', lang:'ar', feed:'https://news.un.org/feed/subscribe/ar/news/all/rss.xml', site:'https://news.un.org/ar', mode:'r2j' },
  { id:'timep', name:'TIMEP', cls:'think', tag:'مركز أبحاث', tier:'think', stream:'desk', lang:'en', feed:'https://timep.org/feed/', site:'https://timep.org', mode:'r2j' },
  { id:'ecfr', name:'ECFR', cls:'think', tag:'مركز أبحاث', tier:'think', stream:'desk', lang:'en', feed:'https://ecfr.eu/feed/', site:'https://ecfr.eu', mode:'r2j' },
  { id:'atlantic', name:'Atlantic Council', cls:'think', tag:'مركز أبحاث', tier:'think', stream:'desk', lang:'en', feed:'https://www.atlanticcouncil.org/feed/', site:'https://www.atlanticcouncil.org', mode:'r2j' }
];

/* ---------- أدوات ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const num = (n, d) => (n == null || !isFinite(n)) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = ts => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayName = ts => new Date(ts).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'short' });
const ago = ts => {
  if (!ts) return '—';
  const s = (Date.now() - ts) / 1000;
  if (s < 0) return 'الآن';
  if (s < 90) return 'الآن';
  if (s < 3600) return 'منذ ' + Math.round(s / 60) + ' د';
  if (s < 86400) return 'منذ ' + Math.round(s / 3600) + ' س';
  if (s < 172800) return 'أمس';
  return 'منذ ' + Math.round(s / 86400) + ' يوم';
};
const ageClass = ts => { const m = (Date.now() - ts) / 60000; return m < 20 ? '' : m < 180 ? 'old' : 'bad'; };
const clsLabel = c => ({ indep:'مصرية', arab:'عربية', foreign:'أجنبية', official:'رسمية', think:'مركز أبحاث', state:'حكومية', semi:'شبه رسمية' }[c] || c);
const srcById = id => SRC.find(s => s.id === id) || { name: id, tag: '', cls: 'foreign' };
const fetchJson = async (url, ms = 14000) => {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
};
const fetchText = async (url, ms = 14000) => {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); }
  finally { clearTimeout(t); }
};
const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const AR_RUN = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
function bdi(text) {
  const t = String(text == null ? '' : text);
  if (!t) return '';
  const parts = t.split(/([\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s\u060C\u061B\u061F\u00AB\u00BB\u2026]*)/);
  return parts.map(seg => {
    if (!seg) return '';
    if (AR_RUN.test(seg)) return esc(seg);
    if (!seg.trim()) return esc(seg);
    return '<bdi dir="ltr">' + esc(seg) + '</bdi>';
  }).join('');
}
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

/* ---------- الحالة ---------- */
let state = {
  items: [], clusters: [], fx: null, fxHist: null, gold: null, wx: null, air: null,
  srcStatus: {}, ts: { fx:0, gold:0, wx:0, air:0, news:0 }, view: 'brief', newsTab: 'eg'
};
try { const raw = localStorage.getItem(LS + 'state'); if (raw) state = Object.assign(state, JSON.parse(raw)); } catch (e) {}
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(LS + 'state', JSON.stringify({ items: state.items.slice(0, 500), clusters: [], fx: state.fx, fxHist: state.fxHist, gold: state.gold, wx: state.wx, air: state.air, srcStatus: state.srcStatus, ts: state.ts })); } catch (e) {} }, 400); }

/* ---------- أسعار الصرف ---------- */
async function refreshFx() {
  const j = await fetchJson(CFG.fx);
  if (!j || j.result !== 'success' || !j.rates) throw new Error('bad payload');
  const ts = (j.time_last_update_unix ? j.time_last_update_unix * 1000 : Date.now());
  state.fx = { usd: j.rates.EGP, eur: j.rates.EUR ? j.rates.EGP / j.rates.EUR : null, sar: j.rates.SAR ? j.rates.EGP / j.rates.SAR : null, ts: ts, provider: 'exchangerate-api (open.er-api.com)' };
  state.ts.fx = Date.now();
  try {
    const today = await fetchJson(CFG.fxDaily.replace('{d}', 'latest'));
    const dateStr = today.date;
    const prev = new Date(dateStr + 'T00:00:00Z'); prev.setUTCDate(prev.getUTCDate() - 1);
    const pd = prev.toISOString().slice(0, 10);
    const y = await fetchJson(CFG.fxDaily.replace('{d}', pd));
    const u = today.usd || {}, p = y.usd || {};
    state.fxHist = { date: dateStr, prevDate: pd, usd: (u.egp && p.egp) ? { now: u.egp, prev: p.egp } : null,
      eur: (u.eur && p.eur) ? { now: u.eur, prev: p.eur } : null, sar: (u.sar && p.sar) ? { now: u.sar, prev: p.sar } : null };
  } catch (e) { state.fxHist = state.fxHist || null; }
  save();
}
function fxChange(key) {
  const h = state.fxHist; if (!h || !h[key] || !h[key].prev) return null;
  if (h.date === h.prevDate) return null;
  return (h[key].now - h[key].prev) / h[key].prev * 100;
}

/* ---------- الذهب ---------- */
const OZ_G = 31.1034768;
async function refreshGold() {
  const j = await fetchJson(CFG.gold);
  if (!j || !j.price) throw new Error('bad payload');
  state.gold = { usdOz: j.price, ts: Date.parse(j.updatedAt || '') || Date.now(), provider: 'gold-api.com (سعر الأونصة الفوري)' };
  state.ts.gold = Date.now(); save();
}
const goldGram = (karat, egp) => state.gold && egp ? state.gold.usdOz / OZ_G * (karat / 24) * egp : null;

/* ---------- الطقس ---------- */
const WMO = { 0:['صافٍ','☀️'],1:['صافٍ غالبًا','🌤️'],2:['غيوم متفرقة','⛅'],3:['غائم','☁️'],45:['شبورة','🌫️'],48:['شبورة متجمدة','🌫️'],51:['رذاذ خفيف','🌦️'],53:['رذاذ','🌦️'],55:['رذاذ كثيف','🌦️'],61:['مطر خفيف','🌧️'],63:['مطر','🌧️'],65:['مطر غزير','🌧️'],71:['ثلج خفيف','🌨️'],73:['ثلج','🌨️'],75:['ثلج غزير','🌨️'],80:['زخات مطر','🌦️'],81:['زخات قوية','🌧️'],82:['زخات عنيفة','⛈️'],95:['عاصفة رعدية','⛈️'],96:['عاصفة مع برد','⛈️'],99:['عاصفة شديدة','⛈️'] };
const wmo = c => WMO[c] || ['—','•'];
const DIRS = ['شمال','شمال شرق','شرق','جنوب شرق','جنوب','جنوب غرب','غرب','شمال غرب'];
const dirName = d => DIRS[Math.round(((d || 0) % 360) / 45) % 8];
function dustLabel(pm10) {
  if (pm10 == null) return { t: '—', c: 'dim' };
  if (pm10 < 50) return { t: 'منخفض', c: 'up' };
  if (pm10 < 100) return { t: 'متوسط', c: 'flat' };
  if (pm10 < 200) return { t: 'مرتفع (أتربة)', c: 'down' };
  return { t: 'شديد (عاصفة ترابية)', c: 'down' };
}
async function refreshWeather() {
  const { lat, lon } = CFG.wx;
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,is_day' +
    '&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,relative_humidity_2m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset' +
    '&timezone=Africa%2FCairo&forecast_days=7';
  const j = await fetchJson(u, 16000);
  if (!j || !j.current) throw new Error('bad payload');
  state.wx = { current: j.current, hourly: j.hourly, daily: j.daily, ts: Date.now(), provider: 'Open-Meteo (نماذج ECMWF/ICON)' };
  state.ts.wx = Date.now(); save();
  try {
    const a = await fetchJson('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + lat + '&longitude=' + lon + '&current=pm10,pm2_5,dust,uv_index&timezone=Africa%2FCairo', 14000);
    state.air = { current: a.current, ts: Date.now() };
    state.ts.air = Date.now();
  } catch (e) { /* يُعرض آخر قيمة مع عمرها */ }
  save();
}

/* ---------- الطبقة الرسمية (تُبنى من الخادم) ---------- */
let official = { status: 'unknown', at: 0, items: [], sources: [] };
async function refreshOfficial() {
  try {
    const r = await fetch('./data/official.json', { cache: 'no-store' });
    if (!r.ok) { official = { status: r.status === 404 ? 'missing' : 'error', at: Date.now(), items: [], sources: [] }; return; }
    const j = await r.json();
    official = { status: 'ok', at: Date.parse(j.generatedAt) || Date.now(),
      items: Array.isArray(j.items) ? j.items : [], sources: Array.isArray(j.sources) ? j.sources : [] };
    official.sources.forEach(sc => {
      const id = 'off-' + sc.id;
      if (!SRC.some(x => x.id === id)) SRC.push({ id: id, name: sc.name, cls: sc.cls || 'state',
        tag: sc.tag || (sc.tier === 'regional' ? 'إقليمي' : 'مصري'), tier: sc.tier || 'egy', stream: 'desk', lang: 'ar', mode: 'json', site: sc.site || '' });
      state.srcStatus[id] = { ok: !!sc.ok, at: Date.now(), n: sc.count || 0 };
    });
    official.items.forEach(it => {
      if (!it || !it.title || !it.link) return;
      const id = hash('off|' + it.src + '|' + it.link);
      if (!state.items.some(x => x.id === id)) {
        state.items.push({ id: id, src: 'off-' + it.src, stream: 'desk', lang: 'ar', title: it.title, desc: '',
          link: it.link, pub: parseDate(it.pub), titleAr: it.title, translated: false, trFailed: false });
      }
    });
    state.items.sort((a, b) => b.pub - a.pub);
    save();
  } catch (e) { official = { status: 'error', at: Date.now(), items: [], sources: [] }; }
}

/* ---------- الأخبار ---------- */
function parseRss(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const nodes = doc.querySelectorAll('item, entry');
  const out = [];
  nodes.forEach(n => {
    const g = t => { const e = n.querySelector(t); return e ? e.textContent.trim() : ''; };
    let link = g('link');
    if (!link) { const l = n.querySelector('link[href]'); if (l) link = l.getAttribute('href'); }
    const guid = g('guid') || link;
    const pub = g('pubDate') || g('dc\\:date') || g('date') || g('published') || g('updated');
    const desc = g('description') || g('summary') || g('content');
    out.push({ title: stripHtml(g('title')), link, guid, pub, desc: stripHtml(desc).slice(0, 300) });
  });
  return out;
}
async function fetchFeed(src) {
  if (src.mode === 'direct') {
    const xml = await fetchText(src.feed, 15000);
    return parseRss(xml);
  }
  const j = await fetchJson('https://api.rss2json.com/v1/api.json?count=20&rss_url=' + encodeURIComponent(src.feed), 22000);
  if (!j || j.status !== 'ok' || !Array.isArray(j.items)) throw new Error(j && j.message ? j.message : 'feed error');
  return j.items.map(it => ({
    title: stripHtml(it.title), link: it.link, guid: it.guid || it.link,
    pub: (it.pubDate || '').replace(' ', 'T') + 'Z',
    desc: stripHtml(it.description || it.content || '').slice(0, 300)
  }));
}
function parseDate(s) {
  if (!s) return Date.now();
  const t = Date.parse(s);
  return isFinite(t) ? t : Date.now();
}

let newsBusy = false;
async function refreshNews() {
  if (newsBusy) return; newsBusy = true;
  const now = Date.now();
  const direct = SRC.filter(s => s.mode === 'direct');
  const proxied = SRC.filter(s => s.mode !== 'direct');
  const results = [];
  const directRes = await Promise.allSettled(direct.map(async s => ({ s, items: await fetchFeed(s) })));
  directRes.forEach(r => results.push(r));
  for (let i = 0; i < proxied.length; i += 4) {
    const chunk = proxied.slice(i, i + 4);
    const res = await Promise.allSettled(chunk.map(async s => ({ s, items: await fetchFeed(s) })));
    res.forEach(r => results.push(r));
    if (i + 4 < proxied.length) await new Promise(r => setTimeout(r, 350));
  }
  const fresh = [];
  results.forEach((r) => {
    const s = (r.status === 'fulfilled' && r.value && r.value.s) ? r.value.s : null;
    if (!s) return;
    if (r.status === 'fulfilled' && r.value.items.length) {
      state.srcStatus[s.id] = { ok: true, at: now, n: r.value.items.length };
      r.value.items.forEach(it => {
        if (!it.title || !it.link) return;
        const pub = parseDate(it.pub);
        if (pub > now + 36e5) return; /* تاريخ مستقبلي غير موثوق */
        fresh.push({ id: hash(s.id + '|' + norm(it.title).slice(0, 90)), src: s.id, stream: s.stream, lang: s.lang,
          title: it.title, desc: it.desc, link: it.link, pub, titleAr: s.lang === 'ar' ? it.title : null, translated: false, trFailed: false });
      });
    } else {
      state.srcStatus[s.id] = Object.assign({ ok: false, at: now }, state.srcStatus[s.id] || {});
    }
  });
  /* دمج مع الأرشيف القريب فقط (آخر 72 ساعة) */
  const cut = now - 72 * 36e5;
  const map = new Map();
  state.items.forEach(it => { if (it.pub > cut) map.set(it.id, it); });
  fresh.forEach(it => { const old = map.get(it.id); map.set(it.id, old ? Object.assign(old, { pub: it.pub, title: it.title, desc: it.desc, titleAr: old.titleAr || it.titleAr }) : it); });
  state.items = Array.from(map.values()).sort((a, b) => b.pub - a.pub).slice(0, 500);
  state.ts.news = now;
  save();
  await translatePending();
  state.clusters = buildClusters(state.items);
  newsBusy = false;
  save();
}

/* ---------- الترجمة ---------- */
const needsAr = it => it.lang === 'en' || !/[\u0600-\u06FF]/.test(it.title || '');
async function trOne(text) {
  const key = LS + 'tr.' + hash(text);
  try { const c = localStorage.getItem(key); if (c) return c; } catch (e) {}
  try {
    const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=' + encodeURIComponent(text);
    const j = await fetchJson(u, 12000);
    const out = (j && j[0] ? j[0].map(x => x && x[0] ? x[0] : '').join('') : '').trim();
    if (out && /[\u0600-\u06FF]/.test(out)) { try { localStorage.setItem(key, out); } catch (e) {} return out; }
  } catch (e) {}
  try {
    const j = await fetchJson('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 460)) + '&langpair=en%7Car', 12000);
    const out = j && j.responseData ? String(j.responseData.translatedText || '').trim() : '';
    if (out && !/MYMEMORY WARNING/i.test(out) && /[\u0600-\u06FF]/.test(out)) { try { localStorage.setItem(key, out); } catch (e) {} return out; }
  } catch (e) {}
  return null;
}
async function translatePending() {
  const todo = state.items.filter(it => needsAr(it) && !it.titleAr && !it.trFailed).slice(0, 24);
  for (let i = 0; i < todo.length; i += 3) {
    await Promise.all(todo.slice(i, i + 3).map(async it => {
      const t = await trOne(it.title);
      if (t) { it.titleAr = t; it.translated = true; } else { it.trFailed = true; }
      if (it.desc) { const d = await trOne(it.desc.slice(0, 220)); if (d) it.descAr = d; }
    }));
  }
}

/* ---------- تجميع القصص ---------- */
const STOP = new Set('من في على إلى عن أن إن ما لا لم لن هو هي هم كان كانت هذا هذه ذلك التي الذي الذين مع بعد قبل بين حتى قد كل بعض غير حيث كما أو ثم إذا لكن عند لدى منذ حول دون ضد خلال ضمن نحو أي به لها له بها فيه فيها عليه عليها وقد وكان وقال وقالت وأضاف واضاف'.split(/\s+/));
const GENERIC = new Set('قال قالت اكد اكدت اكدوا أعلن اعلن أعلنت اعلنت كشف كشفت اعلان بيان مصادر مصدر مسئول مسؤول تقرير جديد جديدة عاجل الان الآن اليوم امس غدا صور فيديو تفاصيل متابعة اخبار أخبار رياضه رياضة فن سياسه سياسة اقتصاد دولي عربي عالم مصر'.split(/\s+/));
const norm = s => String(s || '').toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
function stem(w) {
  if (!/[\u0600-\u06FF]/.test(w)) return w;
  return w.replace(/(وات|ات|ون|ين|ان|ها|هم|نا|ية|يه|ة|ه|ي)$/, '');
}
const toks = s => norm(s).split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(stem).filter(w => w.length > 2);

function buildClusters(items) {
  const docs = items.map(it => ({ it, t: toks((it.titleAr || it.title) + ' ' + (it.descAr || it.desc || '').slice(0, 140)) })).filter(d => d.t.length >= 3);
  const df = new Map();
  docs.forEach(d => { new Set(d.t).forEach(w => df.set(w, (df.get(w) || 0) + 1)); });
  const N = docs.length || 1;
  const vec = d => {
    const tf = new Map(); d.t.forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
    const v = new Map(); let n = 0;
    tf.forEach((c, w) => { const idf = Math.log((N + 1) / (1 + (df.get(w) || 0))) + 1; const x = c * idf; v.set(w, x); n += x * x; });
    n = Math.sqrt(n) || 1; v.forEach((x, w) => v.set(w, x / n)); return v;
  };
  const cos = (a, b) => { let s = 0; a.forEach((x, w) => { const y = b.get(w); if (y) s += x * y; }); return s; };
  const ent = d => new Set(d.t.filter(w => w.length >= 4 && (df.get(w) || 0) >= 2 && !GENERIC.has(w)));
  docs.forEach(d => { d.v = vec(d); d.e = ent(d); });
  const clusters = [];
  const WINDOW = 60 * 3600e3; /* نفس القصة خلال 60 ساعة */
  docs.sort((a, b) => b.it.pub - a.it.pub).forEach(d => {
    let best = null, bestScore = 0;
    for (const c of clusters) {
      if (Math.abs(c.last - d.it.pub) > WINDOW) continue;
      const sim = cos(c.v, d.v);
      if (sim < 0.20) continue;
      let shared = 0; d.e.forEach(w => { if (c.e.has(w)) shared++; });
      if (shared === 0 && sim < 0.5) continue;
      const score = sim * 0.75 + Math.min(shared, 3) * 0.09;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (best && bestScore >= 0.27) {
      best.items.push(d.it); best.last = Math.max(best.last, d.it.pub);
      d.e.forEach(w => best.e.add(w));
      best.v.forEach((x, w) => best.v.set(w, (x + (d.v.get(w) || 0)) / 2));
    } else {
      clusters.push({ v: new Map(d.v), e: new Set(d.e), items: [d.it], last: d.it.pub, first: d.it.pub });
    }
  });
  const rank = { official: 0, state: 1, semi: 2, indep: 3, arab: 4, foreign: 5, think: 6 };
  clusters.forEach(c => {
    c.items.sort((a, b) => a.pub - b.pub);
    c.first = c.items[0].pub; c.last = c.items[c.items.length - 1].pub;
    const srcs = new Set(c.items.map(i => i.src)); c.sources = Array.from(srcs);
    const lead = c.items.slice().sort((a, b) => {
      const ra = rank[srcById(a.src).cls] ?? 9, rb = rank[srcById(b.src).cls] ?? 9;
      if (ra !== rb) return ra - rb;
      return b.pub - a.pub;
    })[0];
    c.lead = lead;
  });
  return clusters.filter(c => c.last > Date.now() - 96 * 3600e3).sort((a, b) => b.last - a.last);
}

/* ---------- الرسم ---------- */
function chip(label, value, sub, extra) {
  return '<div class="chip' + (extra || '') + '"><div class="lbl">' + label + '</div><div class="val">' + value + '</div>' + (sub || '') + '</div>';
}
function renderStrip() {
  const f = state.fx, g = state.gold;
  let h = '';
  if (f) {
    const ch = fxChange('usd');
    h += chip('دولار / جنيه', num(f.usd, 2), ch == null ? '<div class="chg flat">مقابل أمس: —</div>' :
      '<div class="chg mv">' + (ch >= 0 ? '▲' : '▼') + ' ' + num(Math.abs(ch), 2) + '% مقابل أمس</div>');
    const ce = fxChange('eur'), cs = fxChange('sar');
    h += chip('يورو / جنيه', num(f.eur, 2), ce == null ? '<div class="chg flat">مقابل أمس: —</div>' : '<div class="chg mv">' + (ce >= 0 ? '▲' : '▼') + ' ' + num(Math.abs(ce), 2) + '%</div>');
    h += chip('ريال / جنيه', num(f.sar, 3), cs == null ? '<div class="chg flat">مقابل أمس: —</div>' : '<div class="chg mv">' + (cs >= 0 ? '▲' : '▼') + ' ' + num(Math.abs(cs), 2) + '%</div>');
  } else {
    h += chip('دولار / جنيه', '<span class="dim">—</span>', '<div class="chg flat">لا يوجد اتصال بعد</div>');
  }
  if (g && f) h += chip('ذهب عيار ٢١', num(goldGram(21, f.usd), 0) + '<small>ج/جرام</small>', '<div class="chg flat">' + ago(g.ts) + '</div>', ' gold');
  $('#rateStrip').innerHTML = h;
  const last = Math.max(state.ts.fx || 0, state.ts.news || 0, state.ts.wx || 0);
  $('#syncLine').textContent = last ? 'آخر تحديث ' + clock(last) + ' · ' + ago(last) : 'جارٍ التحميل…';
}
function badge(s, small) {
  return '<span class="badge ' + esc(s.cls) + '" title="' + esc(s.tag) + '">' + esc(s.name) + '</span>';
}
function framingRow(it) {
  const s = srcById(it.src);
  const isForeign = it.lang && it.lang !== 'ar';
  const hasAr = !!it.titleAr;
  const visible = hasAr ? bdi(it.titleAr)
    : isForeign ? '<span class="dim">مادة إنجليزية — اضغط «النص الأصلي» لقراءتها كما نُشرت</span>'
    : bdi(it.title);
  const orig = (hasAr || isForeign) ? '<div class="orig-text" data-orig="' + esc(it.id) + '">' + esc(it.title) + '</div>' : '';
  const btn = (hasAr || isForeign) ? '<button class="orig-btn" data-tog="' + esc(it.id) + '">النص الأصلي</button>' : '';
  const trNote = it.translated ? '<span class="badge" style="color:#8fd9b6">مترجم</span>'
    : (isForeign && !hasAr ? '<span class="badge" style="color:#f7a8b0">الترجمة قيد الانتظار</span>' : '');
  return '<a class="framing" href="' + esc(it.link) + '" target="_blank" rel="noopener">' +
    '<div class="fhead">' + badge(s) + '<span class="badge ' + esc(s.cls) + '">' + esc(s.tag) + '</span>' + trNote + '</div>' +
    '<div class="ftitle">' + visible + '</div>' + orig +
    '<div class="fsub"><span>' + ago(it.pub) + ' · ' + clock(it.pub) + '</span>' + btn + '</div></a>';
}
function storyCard(c, opts) {
  const n = c.sources.length;
  const names = c.sources.slice(0, 3).map(id => srcById(id).name).join(' · ') + (n > 3 ? ' +' + (n - 3) : '');
  const showAll = opts && opts.all;
  const list = showAll ? c.items : c.items.slice(-4);
  const lead = c.lead;
  const leadSrc = srcById(lead.src);
  const tl = c.items.slice().sort((a, b) => a.pub - b.pub).map(it =>
    '<div class="tl-item"><div class="tl-time">' + clock(it.pub) + ' · ' + dayName(it.pub) + '</div>' +
    '<a href="' + esc(it.link) + '" target="_blank" rel="noopener"><span class="badge ' + esc(srcById(it.src).cls) + '">' + esc(srcById(it.src).name) + '</span> ' +
    bdi(it.titleAr || it.title) + '</a></div>').join('');
  const arItems = c.items.filter(i => i.lang === 'ar');
  const enItems = c.items.filter(i => i.lang !== 'ar');
  const cmp = (arItems.length && enItems.length) ?
    '<button class="tl-toggle" data-cmp="' + esc(lead.id) + '">عربي ↔ إنجليزي: كيف تُوصف القصة في كل لغة ▾</button>' +
    '<div class="cmp" data-cmpd="' + esc(lead.id) + '">' +
      '<div class="cmp-col"><div class="cmp-h">التغطية العربية (' + arItems.length + ')</div>' +
        arItems.map(it => '<a class="cmp-it" href="' + esc(it.link) + '" target="_blank" rel="noopener"><b>' + esc(srcById(it.src).name) + '</b><span>' + bdi(it.titleAr || it.title) + '</span></a>').join('') +
      '</div>' +
      '<div class="cmp-col"><div class="cmp-h">English coverage (' + enItems.length + ')</div>' +
        enItems.map(it => '<a class="cmp-it" href="' + esc(it.link) + '" target="_blank" rel="noopener"><b>' + esc(srcById(it.src).name) + '</b><span dir="ltr" class="en">' + esc(it.title) + '</span>' + (it.titleAr ? '<em>' + bdi(it.titleAr) + '</em>' : '<em class="dim">الترجمة غير متاحة بعد</em>') + '</a>').join('') +
      '</div>' +
    '</div>' : '';
  return '<article class="story" data-c="' + esc(lead.id) + '">' +
    '<div class="story-top"><div class="story-meta">' +
      (n > 1 ? '<span class="spread">' + n + ' مصادر</span>' : '<span class="badge">مصدر واحد</span>') +
      '<span class="badge ' + esc(leadSrc.cls) + '">' + esc(leadSrc.tag) + '</span>' +
      (lead.translated ? '<span class="badge" style="color:#8fd9b6">مترجم</span>' : '') +
    '</div>' +
    '<h3>' + bdi(lead.titleAr || lead.title) + '</h3>' +
    '<div class="lead"><span>' + esc(leadSrc.name) + '</span><span>·</span><span>' + ago(c.last) + '</span><span>·</span><span>' + names + '</span></div></div>' +
    '<div class="framings">' + list.map(framingRow).join('') + '</div>' +
    cmp +
    (c.items.length > 1 ? '<button class="tl-toggle" data-tl="' + esc(lead.id) + '">التغطية الزمنية (' + c.items.length + ' مادة) ▾</button><div class="timeline" data-tld="' + esc(lead.id) + '">' + tl + '</div>' : '') +
    '</article>';
}
function statusCard() {
  const bad = SRC.filter(s => state.srcStatus[s.id] && !state.srcStatus[s.id].ok);
  if (!bad.length) return '';
  return '<div class="card tight" style="border-color:rgba(242,96,111,.35)"><div class="small" style="color:#f7a8b0">' +
    bad.length + ' مصدر غير متاح الآن: ' + bad.map(s => esc(s.name)).join('، ') +
    '</div><div class="small dim" style="margin-top:4px">تظهر آخر مادة وصلت من هذه المصادر بعمرها، ولا تُعرض أرقام جديدة.</div></div>';
}
function renderBrief() {
  const now = Date.now();
  const recent = state.clusters.filter(c => c.last > now - 24 * 3600e3);
  const top = recent.slice().sort((a, b) => (b.sources.length - a.sources.length) || (b.items.length - a.items.length) || (b.last - a.last)).slice(0, 6);
  let h = '';
  h += '<div class="section-head"><h2>موجز ' + dayName(now) + '</h2><span class="sub">أكثر القصص تغطيةً عبر المصادر خلال ٢٤ ساعة</span></div>';
  h += statusCard();
  if (!top.length) h += '<div class="card"><div class="empty">لا توجد مواد كافية بعد. اسحب للتحديث بعد قليل.</div></div>';
  else h += top.map(c => storyCard(c)).join('');
  h += '<div class="card tight"><div class="small dim">هذا الموجز لا يحتوي رأيًا. كل سطر هو عنوان منشور في مصدر مذكور، والترتيب حسب عدد المصادر التي غطّت القصة. اضغط أي عنوان لفتحه عند صاحبه.</div></div>';
  return h;
}
function renderNews() {
  const tab = state.newsTab;
  const list = state.clusters.filter(c => {
    const streams = new Set(c.items.map(i => i.stream));
    return tab === 'eg' ? streams.has('eg') : streams.has('world');
  }).slice(0, 30);
  let h = '<div class="segmented"><button data-news="eg" class="' + (tab === 'eg' ? 'active' : '') + '">مصر</button>' +
    '<button data-news="world" class="' + (tab === 'world' ? 'active' : '') + '">العالم</button></div>';
  h += statusCard();
  h += '<div class="small dim" style="margin:0 2px 10px">القصص مجمّعة من نص العناوين: نفس الحدث من عدة مصادر، بجانب بعضه. الأحدث أولًا.</div>';
  if (!list.length) h += '<div class="card"><div class="empty">لا توجد مواد في هذا القسم الآن.</div></div>';
  else h += list.map(c => storyCard(c)).join('');
  return h;
}
function renderDesk() {
  const TIERS = [
    { id:'egy', h:'صحافة مصرية وعربية', note:'تُقرأ من الخادم كل ٢٠ دقيقة — كل مادة باسمها وتاريخها' },
    { id:'official', h:'رسمي دولي', note:'الأمم المتحدة ووكالاتها' },
    { id:'think', h:'مراكز أبحاث', note:'أوراق تحليلية — رأي مركز بحثي، وليس بيانًا رسميًا' }
  ];
  let h = '<div class="section-head"><h2>المكتب الدبلوماسي</h2><span class="sub">بيانات وأوراق — تيار منفصل عن الأخبار</span></div>';
  h += statusCard();
  TIERS.forEach(tier => {
    const srcs = SRC.filter(s => s.tier === tier.id);
    if (!srcs.length && tier.id !== 'egy') return; /* لا نعرض طبقة فارغة بلا مصادر */
    const items = state.items.filter(i => i.stream === 'desk' && srcs.some(s => s.id === i.src)).sort((a, b) => b.pub - a.pub).slice(0, 20);
    h += '<div class="tier"><div class="tier-h"><span class="badge ' + (tier.id === 'think' ? 'think' : 'official') + '">' + esc(tier.h) + '</span>' + (tier.note ? '<span class="small dim">' + esc(tier.note) + '</span>' : '') + '</div>';
    if (!srcs.length) {
      let msg;
      if (official.status === 'missing') {
        msg = 'لم تُزامَن بعد: هذه الطبقة تُبنى من الخادم لأن مواقع الجهات الرسمية تمنع القراءة من المتصفح.';
      } else if (official.status === 'error') {
        msg = 'تعذّر تحديث هذه الطبقة الآن.';
      } else if (official.items.length) {
        msg = 'لا توجد مواد رسمية جديدة الآن.';
      } else {
        const bad = (official.sources || []).filter(s => !s.ok);
        const why = bad.map(s => {
          const r = s.note ? s.note : (s.http ? 'HTTP ' + s.http : 'لا استجابة');
          return s.name + ': ' + r;
        }).join(' · ');
        msg = 'آخر مزامنة (' + ago(official.at) + ') لم تُرجع أي مادة من ' + bad.length + ' مصادر رسمية — ' + why +
              '. لن تُعرض هنا مواد غير رسمية بدلًا منها، والطبقة تبقى فارغة حتى يتاح مصدر رسمي يقرأه الخادم.';
      }
      h += '<div class="card tight"><div class="small dim">' + msg + '</div></div>';
    }
    else if (!items.length) {
      let msg = 'لم يصل شيء من هذه المصادر في آخر دورة.';
      if (tier.id === 'egy' && official.status === 'ok') {
        const bad = (official.sources || []).filter(s => !s.ok);
        const why = bad.map(s => s.name + ': ' + (s.note ? s.note : (s.http ? 'HTTP ' + s.http : 'لا استجابة'))).join(' · ');
        msg = 'آخر مزامنة (' + ago(official.at) + ') لم تُرجع أي مادة من ' + bad.length + ' مصادر رسمية — ' + why +
              '. لا تُعرض هنا مواد غير رسمية بدلًا منها، والطبقة تبقى فارغة حتى يتاح مصدر رسمي يقرأه الخادم.';
      } else if (tier.id === 'egy' && official.status === 'missing') {
        msg = 'لم تُزامَن هذه الطبقة بعد.';
      }
      h += '<div class="card tight"><div class="small dim">' + msg + '</div></div>';
    }
    else h += '<div class="card">' + items.map(it => {
      const s = srcById(it.src);
      return '<div class="item"><div class="dot" style="background:' + (s.cls === 'official' ? '#e8b84b' : '#2fc98a') + '"></div><div class="body">' +
        '<a href="' + esc(it.link) + '" target="_blank" rel="noopener"><div class="t">' +
        (it.titleAr ? bdi(it.titleAr) : (it.lang !== 'ar' ? '<span class="dim">مادة إنجليزية — النص الأصلي بالأسفل</span>' : bdi(it.title))) + '</div></a>' +
        '<div class="m"><span class="badge ' + esc(s.cls) + '">' + esc(s.name) + '</span><span class="badge">' + esc(s.tag) + '</span>' +
        (it.translated ? '<span class="badge" style="color:#8fd9b6">مترجم</span>' : '') +
        (!it.titleAr && it.lang !== 'ar' ? '<span class="badge" style="color:#f7a8b0">الترجمة قيد الانتظار</span>' : '') +
        '<span>' + ago(it.pub) + '</span></div>' +
        ((it.titleAr || it.lang !== 'ar') ? '<div class="orig-text" data-orig="' + esc(it.id) + '">' + esc(it.title) + '</div>' : '') +
        ((it.titleAr || it.lang !== 'ar') ? '<button class="orig-btn" data-tog="' + esc(it.id) + '" style="margin-top:6px">النص الأصلي</button>' : '') +
        '</div></div>';
    }).join('') + '</div>';
    h += '</div>';
  });
  if (official.status === 'ok') h += '<div class="card tight"><div class="small dim">آخر مزامنة للطبقة الرسمية: ' + ago(official.at) + ' · ' + clock(official.at) + '</div></div>';
  h += '<div class="card tight"><div class="small dim">كل مادة تحمل اسم الجهة صاحبتها وطبقته. البيان الرسمي لا يُدمج مع التقرير الإخباري في سطر واحد، ولا يُنشر هنا رأي من عندنا.</div></div>';
  return h;
}
function renderMarket() {
  const f = state.fx, g = state.gold;
  let h = '<div class="section-head"><h2>السوق</h2><span class="sub">أسعار الصرف والذهب</span></div>';
  h += '<div class="card"><div class="between" style="margin-bottom:6px"><strong style="font-size:14px">أسعار الصرف</strong><span class="badge">' + (f ? 'آخر تحديث ' + clock(f.ts) : 'غير متاح') + '</span></div>';
  if (!f) h += '<div class="empty">لم يصل سعر بعد.</div>';
  else {
    [['دولار أمريكي (USD)', f.usd, 2, 'usd'], ['يورو (EUR)', f.eur, 2, 'eur'], ['ريال سعودي (SAR)', f.sar, 3, 'sar']].forEach(([k, v, d, key]) => {
      const ch = fxChange(key);
      h += '<div class="kv"><span class="k">' + k + '</span><span class="v">' + num(v, d) + ' <span class="small dim">ج.م</span> ' +
        (ch == null ? '<span class="small dim">—</span>' : '<span class="small mv">' + (ch >= 0 ? '▲' : '▼') + num(Math.abs(ch), 2) + '%</span>') + '</span></div>';
    });
    h += '<div class="note">سعر مرجعي يومي من ' + esc(f.provider) + '، تاريخه ' + (state.fxHist ? state.fxHist.date : new Date(f.ts).toISOString().slice(0, 10)) + ' — وليس سعر تعامل لحظي. التغيّر محسوب مقابل يوم ' + (state.fxHist ? state.fxHist.prevDate : 'سابق') + ' من نفس المصدر.</div>';
  }
  h += '</div>';
  h += '<div class="card"><div class="between" style="margin-bottom:10px"><strong style="font-size:14px">الذهب</strong><span class="badge">' + (g ? ago(g.ts) : 'غير متاح') + '</span></div>';
  if (!g || !f) h += '<div class="empty">لم يصل سعر الذهب بعد.</div>';
  else {
    h += '<div class="gold-grid">';
    [[24, 'عيار ٢٤'], [21, 'عيار ٢١'], [18, 'عيار ١٨'], [14, 'عيار ١٤']].forEach(([k, lbl]) => {
      h += '<div class="gold-cell"><div class="k">' + lbl + '</div><div class="v">' + num(goldGram(k, f.usd), 0) + ' <span>ج/جرام</span></div></div>';
    });
    h += '</div>';
    h += '<div class="kv" style="margin-top:10px"><span class="k">الأونصة عالميًا</span><span class="v">$' + num(g.usdOz, 2) + '</span></div>';
    h += '<div class="kv"><span class="k">الأونصة بالجنيه</span><span class="v">' + num(g.usdOz * f.usd, 0) + ' <span class="small dim">ج.م</span></span></div>';
    h += '<div class="note">أسعار الجرام محسوبة هنا من سعر الأونصة العالمي × سعر الدولار المرجعي، مطروحًا منها نسبة العيار. ليست سعر محل: المشغولات تضيف مصنعية وضريبة فوق سعر المعدن.</div>';
  }
  h += '</div>';
  h += '<div class="card tight"><div class="small dim">مصدر الأونصة: ' + (g ? esc(g.provider) : '—') + ' · مصدر الصرف: ' + (f ? esc(f.provider) : '—') + '.<br>لا يوجد حساب ولا تتبّع، وكل ما يُخزَّن يبقى على هذا الهاتف.</div></div>';
  return h;
}
function renderWeather() {
  const w = state.wx, a = state.air;
  let h = '<div class="section-head"><h2>الطقس — ' + esc(CFG.wx.place) + '</h2><span class="sub">' + (w ? 'آخر تحديث ' + clock(w.ts) + ' · ' + ago(w.ts) : 'جارٍ التحميل') + '</span></div>';
  if (!w) return h + '<div class="card"><div class="empty">لم تصل بيانات الطقس بعد.</div></div>';
  const c = w.current, wc = wmo(c.weather_code);
  const heat = c.apparent_temperature >= 40;
  const dust = a && a.current ? a.current.pm10 : null;
  const dl = dustLabel(dust);
  h += '<div class="card"><div class="wx-now"><div style="font-size:40px">' + wc[1] + '</div><div><div class="wx-temp">' + num(c.temperature_2m, 0) + '°</div>' +
    '<div class="wx-cond">' + wc[0] + ' · يُحسّ كـ ' + num(c.apparent_temperature, 0) + '°</div></div></div>';
  h += '<div class="wx-grid">' +
    '<div class="wx-cell"><div class="k">الرطوبة</div><div class="v">' + num(c.relative_humidity_2m, 0) + '%</div></div>' +
    '<div class="wx-cell"><div class="k">الرياح</div><div class="v">' + num(c.wind_speed_10m, 0) + ' كم/س <span class="small dim">' + dirName(c.wind_direction_10m) + '</span></div></div>' +
    '<div class="wx-cell"><div class="k">الهبّات</div><div class="v">' + num(c.wind_gusts_10m, 0) + ' كم/س</div></div>' +
    '<div class="wx-cell"><div class="k">الأتربة PM10</div><div class="v ' + dl.c + '">' + (dust == null ? '—' : num(dust, 0) + ' <span class="small dim">µg/m³</span>') + '</div><div class="small dim">' + dl.t + '</div></div>' +
    '</div>';
  if (heat) h += '<div class="note" style="border-color:#f2606f">إجهاد حراري: الحرارة المحسوسة ' + num(c.apparent_temperature, 0) + '°. قلّل التعرض للشمس ظهرًا.</div>';
  if (dust != null && dust >= 150) h += '<div class="note" style="border-color:#f2606f">أتربة مرتفعة الآن. مناسب لتجنّب المشي الطويل أو الرياضة خارجًا.</div>';
  h += '</div>';
  /* ساعات */
  const hr = w.hourly, nowH = Date.now();
  let idx = 0;
  if (hr && hr.time) { for (let i = 0; i < hr.time.length; i++) { if (new Date(hr.time[i]).getTime() >= nowH - 3600e3) { idx = i; break; } } }
  if (hr && hr.time) {
    h += '<div class="section-head"><h2>الساعات القادمة</h2><span class="sub">٢٤ ساعة</span></div><div class="hourly">';
    for (let i = idx; i < Math.min(idx + 24, hr.time.length); i++) {
      const ww = wmo(hr.weather_code[i]);
      h += '<div class="hour"><div class="h">' + clock(hr.time[i]) + '</div><div class="i">' + ww[1] + '</div>' +
        '<div class="t">' + num(hr.temperature_2m[i], 0) + '°</div><div class="p">' + (hr.precipitation_probability && hr.precipitation_probability[i] != null ? hr.precipitation_probability[i] + '%' : '') + '</div></div>';
    }
    h += '</div>';
  }
  /* أسبوع */
  const d = w.daily;
  if (d && d.time) {
    h += '<div class="section-head"><h2>سبعة أيام</h2><span class="sub">درجات الحرارة العظمى/الصغرى</span></div><div class="card">';
    let lo = 99, hi = -99;
    d.temperature_2m_min.forEach((v, i) => { lo = Math.min(lo, v); hi = Math.max(hi, d.temperature_2m_max[i]); });
    for (let i = 0; i < d.time.length; i++) {
      const ww = wmo(d.weather_code[i]);
      const pct = hi > lo ? Math.round((d.temperature_2m_max[i] - lo) / (hi - lo) * 100) : 50;
      h += '<div class="day"><div class="dn">' + (i === 0 ? 'اليوم' : dayName(d.time[i])) + '</div><div class="di">' + ww[1] + '</div>' +
        '<div class="dbar" style="width:' + Math.max(18, pct) + '%"></div>' +
        '<div class="dt">' + num(d.temperature_2m_max[i], 0) + '° / ' + num(d.temperature_2m_min[i], 0) + '°</div>' +
        '<div class="small dim" style="width:44px;text-align:left">' + (d.precipitation_probability_max && d.precipitation_probability_max[i] != null ? d.precipitation_probability_max[i] + '%' : '') + '</div></div>';
    }
    h += '</div>';
  }
  if (a && a.current) {
    h += '<div class="card"><div class="between"><strong style="font-size:14px">جودة الهواء</strong><span class="badge">' + ago(a.ts) + '</span></div>' +
      '<div class="kv"><span class="k">جسيمات PM10</span><span class="v">' + num(a.current.pm10, 0) + ' <span class="small dim">µg/m³</span></span></div>' +
      '<div class="kv"><span class="k">جسيمات PM2.5</span><span class="v">' + num(a.current.pm2_5, 0) + ' <span class="small dim">µg/m³</span></span></div>' +
      '<div class="kv"><span class="k">مؤشر الأشعة فوق البنفسجية</span><span class="v">' + num(a.current.uv_index, 1) + '</span></div></div>';
  }
  h += '<div class="card tight"><div class="small dim">المصدر: ' + esc(w.provider) + ' — توقعات نماذج عددية، لا قياس محطة. تُحدَّث كل ١٠ دقائق، وتُخزَّن آخر نسخة للعمل دون اتصال.</div></div>';
  return h;
}

/* ---------- التبويبات والأحداث ---------- */
function render() {
  const v = state.view;
  const html = v === 'brief' ? renderBrief() : v === 'news' ? renderNews() : v === 'desk' ? renderDesk() : v === 'market' ? renderMarket() : renderWeather();
  $('#view').innerHTML = html;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  renderStrip();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tog],[data-tl],[data-cmp],[data-news],[data-view],[data-close]');
  if (!t) return;
  if (t.dataset.tog) { const el = document.querySelector('[data-orig="' + t.dataset.tog + '"]'); if (el) el.classList.toggle('show'); e.preventDefault(); e.stopPropagation(); return; }
  if (t.dataset.tl) { const el = document.querySelector('[data-tld="' + t.dataset.tl + '"]'); if (el) el.classList.toggle('show'); return; }
  if (t.dataset.cmp) { const el = document.querySelector('[data-cmpd="' + t.dataset.cmp + '"]'); if (el) el.classList.toggle('show'); return; }
  if (t.dataset.news) { state.newsTab = t.dataset.news; render(); return; }
  if (t.dataset.view) { state.view = t.dataset.view; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
});
$('#refreshBtn').addEventListener('click', () => { refreshAll(true); });
$('#statusBtn').addEventListener('click', openStatus);
$('#sheetClose').addEventListener('click', () => { $('#sheet').hidden = true; });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });

function openStatus() {
  let h = '<div class="small dim" style="margin-bottom:8px">كل مصدر على حدة. ما يظهر بالأحمر لم يستجب في آخر دورة، ويُعرض بدلًا منه آخر ما وصل منه مع عمره.</div>';
  SRC.forEach(s => {
    const st = state.srcStatus[s.id];
    const cls = !st ? 'old' : st.ok ? 'ok' : 'bad';
    const txt = !st ? 'لم يُجرَّب' : st.ok ? 'متاح · ' + ago(st.at) : 'غير متاح · آخر محاولة ' + clock(st.at);
    h += '<div class="src-row"><div class="nm"><b>' + esc(s.name) + '</b><span class="badge ' + esc(s.cls) + '">' + esc(s.tag) + '</span></div><span class="st ' + cls + '">' + txt + '</span></div>';
  });
  h += '<div class="src-row"><div class="nm"><b>أسعار الصرف</b><span class="badge">exchangerate-api</span></div><span class="st ' + (state.fx ? ageClass(state.ts.fx) || 'ok' : 'bad') + '">' + (state.fx ? 'آخر نجاح ' + clock(state.ts.fx) : 'لا شيء') + '</span></div>';
  h += '<div class="src-row"><div class="nm"><b>الذهب</b><span class="badge">gold-api.com</span></div><span class="st ' + (state.gold ? ageClass(state.ts.gold) || 'ok' : 'bad') + '">' + (state.gold ? 'آخر نجاح ' + clock(state.ts.gold) : 'لا شيء') + '</span></div>';
  h += '<div class="src-row"><div class="nm"><b>الطقس</b><span class="badge">Open-Meteo</span></div><span class="st ' + (state.wx ? ageClass(state.ts.wx) || 'ok' : 'bad') + '">' + (state.wx ? 'آخر نجاح ' + clock(state.ts.wx) : 'لا شيء') + '</span></div>';
  h += '<div class="small dim" style="margin-top:12px">الإصدار ' + VERSION + ' · بلا حساب ولا تتبّع · البيانات تُخزَّن على هذا الجهاز فقط.<br>سعر الصرف مرجعي يومي، والذهب لحظي، والطقس توقعات نماذج، والأخبار من خلاصات المصادر نفسها.</div>';
  $('#sheetBody').innerHTML = h;
  $('#sheet').hidden = false;
}

/* ---------- التحديث ---------- */
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
let refreshing = false;
async function refreshAll(manual) {
  if (refreshing) return; refreshing = true;
  const btn = $('#refreshBtn'); btn.classList.add('spin');
  const jobs = [];
  const tick = () => { try { render(); } catch (e) {} };
  jobs.push(refreshFx().then(tick).catch(() => {}));
  jobs.push(refreshGold().then(tick).catch(() => {}));
  jobs.push(refreshWeather().then(tick).catch(() => {}));
  jobs.push(refreshOfficial().then(tick).catch(() => {}));
  jobs.push(refreshNews().then(tick).catch(() => {}));
  await Promise.allSettled(jobs);
  render(); btn.classList.remove('spin'); refreshing = false;
  if (manual) toast('تم التحديث ' + clock(Date.now()));
}
function schedule() {
  const tick = async () => {
    if (document.hidden) return;
    const now = Date.now();
    const due = (now - (state.ts.fx || 0) > CFG.intervals.fx) || (now - (state.ts.news || 0) > CFG.intervals.news) || (now - (state.ts.wx || 0) > CFG.intervals.wx);
    if (due) await refreshAll(false);
  };
  setInterval(tick, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}

/* ---------- الإقلاع ---------- */
state.clusters = buildClusters(state.items || []);
render();
refreshAll(false);
schedule();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
