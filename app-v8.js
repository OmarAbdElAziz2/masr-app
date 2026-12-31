'use strict';
/* مصر اليوم — لوحة عمر. كل رقم وخبر على الشاشة يأتي من مصدر مذكور بجانبه. */

const LS = 'misr.v2.';
const CFG = {
  fx: 'https://open.er-api.com/v6/latest/USD',
  fxDaily: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{d}/v1/currencies/usd.json',
  gold: 'https://api.gold-api.com/price/XAU',
  naharda: 'https://api.naharda.com/v1/fx',
  fxTable: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/egp.json',
  fxFallback: 'https://open.er-api.com/v6/latest/EGP',
  /* عنوان واجهة التعليقات على Vercel. فارغ = التعليقات مخفية بلطف حتى يُربط الخادم. */
  commentsApi: 'https://masr-app.vercel.app',
  wx: { lat: 30.0444, lon: 31.2357, place: 'القاهرة' },
  intervals: { fx: 5 * 60e3, wx: 10 * 60e3, news: 4 * 60e3 }
};

const SRC = [
  { id:'masryalyoum', name:'المصري اليوم', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.almasryalyoum.com' },
  { id:'youm7', name:'اليوم السابع', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.youm7.com' },
  { id:'madamasr', name:'مدى مصر', cls:'indep', tag:'مصرية مستقلة', stream:'eg', site:'https://www.madamasr.com' },
  { id:'shorouk', name:'الشروق', cls:'indep', tag:'مصرية مستقلة', stream:'eg', site:'https://www.shorouknews.com' },
  { id:'ahram', name:'الأهرام', cls:'semi', tag:'شبه رسمية', stream:'eg', site:'https://www.ahram.org.eg' },
  { id:'sis', name:'هيئة الاستعلامات', cls:'state', tag:'حكومية', stream:'eg', site:'https://www.sis.gov.eg' },
  { id:'mfa', name:'وزارة الخارجية', cls:'state', tag:'حكومية', stream:'eg', site:'https://www.mfa.gov.eg' },
  { id:'cnnar', name:'CNN بالعربية', cls:'foreign', tag:'أجنبية', stream:'world', site:'https://arabic.cnn.com' },
  { id:'skyar', name:'سكاي نيوز عربية', cls:'arab', tag:'عربية', stream:'world', site:'https://www.skynewsarabia.com' },
  { id:'aawsat', name:'الشرق الأوسط', cls:'arab', tag:'عربية', stream:'world', site:'https://aawsat.com' },
  { id:'dw', name:'DW عربية', cls:'foreign', tag:'أجنبية', stream:'world', site:'https://www.dw.com/ar' },
  { id:'bbcar', name:'بي بي سي عربية', cls:'foreign', tag:'أجنبية', stream:'world', site:'https://www.bbc.com/arabic' },
  { id:'aljazeera', name:'الجزيرة', cls:'arab', tag:'عربية', stream:'world', site:'https://www.aljazeera.net' },
  { id:'france24', name:'فرانس 24 عربية', cls:'foreign', tag:'أجنبية', stream:'world', site:'https://www.france24.com/ar' },
  { id:'anadolu', name:'وكالة أناضول', cls:'foreign', tag:'أجنبية', stream:'world', site:'https://www.aa.com.tr/ar' },
  { id:'las', name:'جامعة الدول العربية', cls:'official', tag:'إقليمي', stream:'world', site:'https://www.lasportal.org' },
  { id:'ahramen', name:'Ahram Online', cls:'semi', tag:'شبه رسمية', stream:'eg', site:'https://english.ahram.org.eg' },
  { id:'masrawy', name:'مصراوي', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.masrawy.com' },
  { id:'dostor', name:'الدستور', cls:'indep', tag:'مصرية مستقلة', stream:'eg', site:'https://www.dostor.org' },
  { id:'watan', name:'الوطن', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.elwatannews.com' },
  { id:'akhbarelyom', name:'أخبار اليوم', cls:'semi', tag:'شبه رسمية', stream:'eg', site:'https://www.akhbarelyom.com' },
  { id:'wafd', name:'الوفد', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.alwafd.news' },
  { id:'bawaba', name:'البوابة نيوز', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.albawabhnews.com' },
  { id:'elfagr', name:'الفجر', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.elfagr.org' },
  { id:'veto', name:'فيتو', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.vetogate.com' },
  { id:'sada', name:'صدى البلد', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.elbalad.news' },
  { id:'rosa', name:'روزاليوسف', cls:'indep', tag:'مصرية خاصة', stream:'eg', site:'https://www.rosaelyoussef.com' }
];

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d) => (n == null || !isFinite(n)) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = ts => new Date(ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
const ago = ts => {
  if (!ts) return '—';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return 'قبل ' + m + ' دقيقة';
  const h = Math.round(m / 60);
  if (h < 24) return 'قبل ' + h + ' ساعة';
  return 'قبل ' + Math.round(h / 24) + ' يوم';
};
const srcById = id => SRC.find(s => s.id === id) || (state.sources || []).find(s => s.id === id) || { id: id, name: EXTRA_SRC[id] || id, tag: '', cls: 'foreign', stream: 'world', site: '#' };

const state = {
  view: 'brief', items: [], sources: [], analysis: null, brief: [], gen: null, counts: null,
  fx: null, fxHist: null, gold: null, wx: null, air: null, status: {}, ts: {},
  rates: null, par: null, alerts: [], hit: null,
  openSrc: null, q: '', cat: 'all', outlet: 'all', range: 'all', sort: 'new', recent: []
};
const ui = { text: 17, stream: 'all', recent: [] };

/* ---------- أدوات ---------- */
const normAr = s => String(s || '').toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/گ/g, 'ك').replace(/ڤ/g, 'ف');

const fetchJson = async (url, ms = 14000) => {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
};

function loadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(LS + 'cache') || 'null');
    if (c && c.items && c.items.length) {
      state.items = c.items; state.sources = c.sources || []; state.analysis = c.analysis || null;
      state.brief = c.brief || []; state.gen = c.gen || null; state.counts = c.counts || null; state.cacheAt = c.at || 0;
    }
    const s = JSON.parse(localStorage.getItem(LS + 'state') || 'null');
    if (s) { state.fx = s.fx || null; state.fxHist = s.fxHist || null; state.gold = s.gold || null; state.wx = s.wx || null; state.air = s.air || null;
      state.rates = s.rates || null; state.par = s.par || null; state.alerts = s.alerts || []; }
    const u = JSON.parse(localStorage.getItem(LS + 'ui') || 'null');
    if (u) { Object.assign(ui, u); state.recent = u.recent || []; }
  } catch (e) {}
}
function saveCache() {
  try { localStorage.setItem(LS + 'cache', JSON.stringify({ items: state.items.slice(0, 160), sources: state.sources, analysis: state.analysis, brief: state.brief, gen: state.gen, counts: state.counts, at: Date.now() })); } catch (e) {}
}
function saveState() {
  try {
    localStorage.setItem(LS + 'state', JSON.stringify({ fx: state.fx, fxHist: state.fxHist, gold: state.gold, wx: state.wx, air: state.air, rates: state.rates, par: state.par, alerts: state.alerts }));
    localStorage.setItem(LS + 'ui', JSON.stringify({ text: ui.text, stream: ui.stream, recent: state.recent }));
  } catch (e) {}
}

/* ---------- السوق ---------- */
async function refreshFx() {
  const j = await fetchJson(CFG.fx);
  if (!j || j.result !== 'success' || !j.rates) throw new Error('bad payload');
  const ts = (j.time_last_update_unix ? j.time_last_update_unix * 1000 : Date.now());
  state.fx = { usd: j.rates.EGP, eur: j.rates.EUR ? j.rates.EGP / j.rates.EUR : null, sar: j.rates.SAR ? j.rates.EGP / j.rates.SAR : null, ts: ts, provider: 'open.er-api.com' };
  state.ts.fx = Date.now();
  try {
    const today = await fetchJson(CFG.fxDaily.replace('{d}', 'latest'));
    const prev = new Date(today.date + 'T00:00:00Z'); prev.setUTCDate(prev.getUTCDate() - 1);
    const y = await fetchJson(CFG.fxDaily.replace('{d}', prev.toISOString().slice(0, 10)));
    const u = today.usd || {}, p = y.usd || {};
    state.fxHist = { date: today.date, prevDate: prev.toISOString().slice(0, 10),
      usd: (u.egp && p.egp) ? { now: u.egp, prev: p.egp } : null,
      eur: (u.eur && p.eur) ? { now: u.eur, prev: p.eur } : null,
      sar: (u.sar && p.sar) ? { now: u.sar, prev: p.sar } : null };
  } catch (e) {}
  saveState();
}
function fxChange(key) {
  const h = state.fxHist; if (!h || !h[key] || !h[key].prev || h.date === h.prevDate) return null;
  return (h[key].now - h[key].prev) / h[key].prev * 100;
}
const OZ_G = 31.1034768;
async function refreshGold() {
  const j = await fetchJson(CFG.gold);
  if (!j || !j.price) throw new Error('bad payload');
  state.gold = { usdOz: j.price, ts: Date.parse(j.updatedAt || '') || Date.now(), provider: 'gold-api.com' };
  state.ts.gold = Date.now(); saveState();
}
const goldGram = (karat, egp) => (state.gold && egp) ? state.gold.usdOz / OZ_G * (karat / 24) * egp : null;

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
  state.wx = { current: j.current, hourly: j.hourly, daily: j.daily, ts: Date.now(), provider: 'Open-Meteo' };
  state.ts.wx = Date.now();
  try {
    const a = await fetchJson('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + lat + '&longitude=' + lon + '&current=pm10,pm2_5,dust,uv_index&timezone=Africa%2FCairo', 14000);
    state.air = { current: a.current, ts: Date.now() }; state.ts.air = Date.now();
  } catch (e) {}
  saveState();
}

/* ---------- الأخبار (من الخادم) ---------- */
async function refreshOfficial() {
  const r = await fetch('./data/official.json?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  state.items = (j.items || []).map(it => ({ ...it, ts: it.ts || Date.parse(it.pub) || 0, cat: it.cat || 'أخرى' }));
  state.sources = j.sources || [];
  state.analysis = j.analysis || null;
  state.brief = j.brief || [];
  state.gen = j.generatedAt ? Date.parse(j.generatedAt) : null;
  state.counts = j.counts || null;
  state.cacheAt = Date.now();
  saveCache();
}

/* ---------- الأخبار الحية: تُجلب لحظة فتح الصفحة ---------- */
const LIVE_API = 'https://masr-app.vercel.app/api/feed';
const DIRECT_FEEDS = {
  masryalyoum: 'https://www.almasryalyoum.com/rss/rssfeed',
  cnnar: 'https://arabic.cnn.com/api/v1/rss/rss.xml',
  skyar: 'https://www.skynewsarabia.com/rss',
  aawsat: 'https://aawsat.com/feed',
  dw: 'https://rss.dw.com/rdf/rss-ar-all'
};
const ALL_SRC_IDS = ['masryalyoum', 'youm7', 'madamasr', 'shorouk', 'ahram', 'sis', 'mfa', 'cnnar', 'skyar', 'aawsat', 'dw', 'bbcar', 'aljazeera', 'france24', 'anadolu', 'las',
  'ahramen', 'masrawy', 'dostor', 'watan', 'akhbarelyom', 'wafd', 'bawaba', 'elfagr', 'veto', 'sada', 'rosa'];
const EXTRA_SRC = { ahramen: 'Ahram Online', masrawy: 'مصرواي', dostor: 'الدستور', watan: 'الوطن', akhbarelyom: 'أخبار اليوم', wafd: 'الوفد', bawaba: 'بوابة الأهرام', elfagr: 'الفجر', veto: 'فيتو', sada: 'صدى البلد', rosa: 'روزاليوسف' };

const tidy = s => String(s == null ? '' : s)
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'")
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
  .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const CAT_RE = [
  ['اقتصاد', /اقتصاد|دولار|جنيه|بورصة|بنك|تضخم|ذهب|بترول|نفط|استثمار|أسعار|معيشة|تمويل|صادرات|واردات/],
  ['أمن', /أمن|شرطة|قضية|محاكمة|حكم|إرهاب|ارهاب|جريمة|قتل|اعتقال|نيابة|حبس|ضبط|مخدرات|سلاح/],
  ['خارجية', /خارجية|سفير|دولي|الأمم المتحدة|مجلس الأمن|اتفاق|قمة|غزة|السودان|سوريا|ليبيا|أمريكا|إسرائيل|تركيا|إيران|لبنان|اليمن|السعودية|الإمارات|قطر|أوروبا|الاتحاد الأوروبي/],
  ['سياسة', /سياسة|حكومة|رئيس|وزير|وزارة|برلمان|انتخابات|مجلس النواب|مجلس الوزراء|دستور|حزب|الحوار الوطني/],
  ['رياضة', /مباراة|الأهلي|الزمالك|منتخب|الدوري|كرة|لاعب|هدف|بطولة|أولمبياد/],
  ['فن', /فيلم|مسلسل|فنان|فنانة|حفل|أغنية|مهرجان|زواج|طلاق|ممثل|ممثلة|مسرح|دراما/],
  ['تكنولوجيا', /تطبيق|هاتف|ذكاء اصطناعي|إنترنت|انترنت|تقنية|منصة|شبكة|سيارة كهربائية/],
  ['صحة', /صحة|مرض|علاج|لقاح|مستشفى|دواء|وباء|فيروس/],
  ['منوعات', /طريقة|حيلة|وصفة|أبراج|صور|بالصور|فيديو|نصائح|تفسير|أسباب|علامات/]
];
const catOf = t => { for (const [n, re] of CAT_RE) if (re.test(t || '')) return n; return 'أخرى'; };
const hashId = str => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };

function parseRss(xml) {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  const out = [];
  for (const b of blocks) {
    const t = (b.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
    const l = (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1];
    const p = (b.match(/<(pubDate|dc:date|published|updated)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    const d = (b.match(/<(description|summary)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    const media = (b.match(/<media:content[^>]+url="([^"]+)"/i) || b.match(/<enclosure[^>]+url="([^"]+)"/i) || [])[1] || '';
    const title = tidy(t), link = tidy(l);
    if (!title || !/^https?:\/\//.test(link)) continue;
    const ts = Date.parse(tidy(p));
    out.push({ title, link, ts: isFinite(ts) ? ts : Date.now(), desc: tidy(d).slice(0, 240), img: media || null, cat: catOf(title) });
  }
  return out;
}

async function fetchDirect(id) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 5500);
  try {
    const r = await fetch(DIRECT_FEEDS[id], { signal: c.signal, cache: 'no-store' });
    if (!r.ok) return null;
    const items = parseRss(await r.text()).slice(0, 10);
    return items.length ? items : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}

async function refreshLiveNews() {
  const t0 = Date.now();
  const got = {};
  const directIds = Object.keys(DIRECT_FEEDS);
  /* النداءان بالتوازي: المصادر المباشرة والدالة، بدل ما نستنى واحد ورا التاني */
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 16000);
  const apiP = fetch(LIVE_API + '?sources=' + ALL_SRC_IDS.join(','), { signal: c.signal, cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null)).catch(() => null);
  const directP = Promise.all(directIds.map(id => fetchDirect(id)));
  const [j, directRes] = await Promise.all([apiP, directP]);
  clearTimeout(t);
  if (j) for (const s of (j.sources || [])) if (s.items && s.items.length) got[s.id] = s.items;
  directIds.forEach((id, i) => { if (directRes[i] && directRes[i].length) got[id] = directRes[i]; });
  const ids = Object.keys(got);
  if (!ids.length) { state.liveOk = false; throw new Error('live unavailable'); }
  const live = [];
  for (const id of ids) for (const it of got[id]) {
    const ts = Math.min(it.ts || Date.parse(it.pub) || Date.now(), Date.now());
    live.push({ id: 'lv' + hashId(it.link), src: id, title: it.title, link: it.link, ts: ts, pub: new Date(ts).toUTCString(), desc: it.desc || '', img: it.img || null, cat: it.cat || catOf(it.title), live: true, extracted: false });
  }
  const seen = new Set();
  const merged = [];
  for (const it of live.concat(state.items)) {
    const k = it.link || it.id;
    if (seen.has(k)) continue;
    seen.add(k); merged.push(it);
  }
  merged.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  state.items = merged.slice(0, 600);
  state.liveAt = Date.now();
  state.liveOk = true;
  state.liveMs = Date.now() - t0;
  state.liveSrc = ids.length;
  state.liveItems = live.length;
  saveCache();
  return { ms: state.liveMs, sources: ids.length, items: live.length };
}

/* ---------- فهرسة ---------- */
function itemById(id) { return state.items.find(i => i.id === id); }
function storyOf(itemId) { const a = state.analysis; if (!a || !a.stories) return null; return a.stories.find(s => (s.itemIds || []).includes(itemId)) || null; }
function importance(item) { const s = storyOf(item.id); return s ? (s.sources || []).length : 0; }
function storyById(id) { return ((state.analysis && state.analysis.stories) || []).find(s => s.id === id) || null; }
const CAT_ORDER = ['سياسة', 'اقتصاد', 'أمن', 'خارجية', 'دولي', 'رياضة', 'فن', 'صحة', 'تكنولوجيا', 'منوعات', 'أخرى'];

/* ---------- واجهة ---------- */
function aiBadge() { return '<span class="badge ai">تحليل آلي</span>'; }

function cardHtml(it) {
  const s = srcById(it.src);
  const thumb = it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'noimg\');this.remove()">' : '';
  return '<article class="row-item' + (it.img ? '' : ' noimg') + '" data-act="open" data-id="' + esc(it.id) + '">' +
    '<div><h3>' + esc(it.title) + '</h3>' +
    '<div class="meta"><span>' + esc(s.name) + '</span><span>·</span><span>' + ago(it.ts) + '</span>' +
    (it.extracted ? '<span>· نص كامل</span>' : '') + '</div></div>' + thumb + '</article>';
}

/* الخبر المجمّع (ملخص/موجز) مش خبر واحد: ماياخدش صورة ولا يبقى رئيسي */
function isDigest(t) { return /مجموعة أخبار|أخبار متنوعة|موجز|ملخص|أهم الأخبار|أبرز الأخبار|حول العالم|عرض أخبار/.test(String(t || '')); }
/* الصورة مسموحة فقط لو القصة خبر واحد، والصورة بتاعته هو، ومش خبر مجمّع */
function ownImg(c) {
  const ids = c.itemIds || [];
  if (ids.length !== 1) return null;
  const it = itemById(ids[0]);
  if (!it || !it.img) return null;
  if (isDigest(it.title) || isDigest(c.story)) return null;
  return it.img;
}
function heroHtml(c) {
  const its = (c.itemIds || []).map(itemById).filter(Boolean);
  const cands = [];
  const img = ownImg(c);
  const alt = JSON.stringify(cands.slice(1)).replace(/"/g, '&quot;');
  const body = '<div class="hero-body"><h1>' + esc(c.story) + '</h1>' +
    (c.line ? '<p>' + esc(c.line) + '</p>' : '') +
    '<div class="meta"><span class="badge gold">' + esc(c.category || 'أخرى') + '</span>' +
    '<span>' + (c.sourceCount || (c.sources || []).length) + ' مصدر</span>' +
    (c.latest ? '<span>· ' + ago(c.latest) + '</span>' : '') + '</div></div>';
  return '<article class="hero' + (img ? '' : ' noimg') + '" data-act="story" data-id="' + esc(c.storyId || '') + '">' +
    (img ? '<div class="hero-img"><img src="' + esc(img) + '" alt="" referrerpolicy="no-referrer" data-alt="' + alt + '" onerror="var a=this.dataset.alt?JSON.parse(this.dataset.alt):[];if(a.length){this.src=a.shift();this.dataset.alt=JSON.stringify(a);}else{this.parentNode.remove();}"></div>' : '') +
    body + '</article>';
}
function subHtml(c) {
  const its = (c.itemIds || []).map(itemById).filter(Boolean);
  const img = ownImg(c);
  return '<article class="sub' + (img ? '' : ' noimg') + '" data-act="story" data-id="' + esc(c.storyId || '') + '">' +
    '<div><h3>' + esc(c.story) + '</h3><div class="meta"><span>' + esc(c.category || 'أخرى') + '</span><span>·</span><span>' +
    (c.sourceCount || (c.sources || []).length) + ' مصدر</span>' + (c.latest ? '<span>· ' + ago(c.latest) + '</span>' : '') + '</div></div>' +
    (img ? '<img src="' + esc(img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'noimg\');this.remove()">' : '') + '</article>';
}

/* كارت رئيسي لخبر مفرد بصورته هو — الصورة والعنوان من نفس الـitem */
function heroItemHtml(it) {
  const s = srcById(it.src);
  return '<article class="hero" data-act="open" data-id="' + esc(it.id) + '">' +
    '<div class="hero-img"><img src="' + esc(it.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>' +
    '<div class="hero-body"><h1>' + esc(it.title) + '</h1>' +
    '<div class="meta"><span class="badge">' + esc(s.name) + '</span><span>' + ago(it.ts) + '</span>' +
    '<span>·</span><span>' + esc(it.cat || 'أخرى') + '</span></div></div></article>';
}

function renderBrief() {
  const a = state.analysis;
  const cards = (state.brief || []).slice();
  let html = '';
  const live = a && (a.status === 'ok' || a.status === 'carried') && cards.length;

  if (live) {
    const used = new Set(cards.flatMap(c => c.itemIds || []));
    /* الرئيسي: قصة خبر واحد بصورتها، وإلا أحدث خبر مفرد بصورة من أول ٢٠، وإلا نصّي */
    const ownIdx = cards.findIndex(c => ownImg(c));
    let itemHero = null;
    if (ownIdx < 0) {
      const pool = state.items.slice().sort((x, y) => y.ts - x.ts).slice(0, 20)
        .filter(it => it.img && !isDigest(it.title) && !used.has(it.id));
      const HARD = ['سياسة', 'اقتصاد', 'أمن', 'خارجية', 'دولي'];
      itemHero = pool.find(it => HARD.includes(it.cat)) || pool[0] || null;
    }
    const heroIdx = ownIdx >= 0 ? ownIdx : (itemHero ? -1 : Math.max(0, cards.findIndex(c => !isDigest(c.story))));
    const hero = heroIdx >= 0 ? cards[heroIdx] : null;
    const rest = cards.filter((c, i) => i !== heroIdx);
    const subs = rest.slice(0, 3);
    const restCards = rest.slice(3);
    if (itemHero) used.add(itemHero.id);
    html += itemHero ? heroItemHtml(itemHero) : heroHtml(hero);
    if (subs.length) html += '<div class="subs">' + subs.map(subHtml).join('') + '</div>';
    const feed = state.items.slice().sort((x, y) => y.ts - x.ts).filter(it => !used.has(it.id)).slice(0, 14);
    if (restCards.length) html += '<div class="sec-head"><h2>قصص أخرى</h2><span class="hint">' + restCards.length + '</span></div><div class="list">' + restCards.map(c => subHtml(c)).join('') + '</div>';
    html += '<div class="sec-head"><h2>آخر الأخبار</h2><span class="hint">' + state.items.length + ' خبر · ' + (state.counts ? state.counts.sourcesOk : state.sources.filter(x => x.ok).length) + ' مصدر</span></div>';
    html += '<div class="list">' + (feed.length ? feed.map(cardHtml).join('') : '<div class="empty">لا أخبار جديدة بعد.</div>') + '</div>';
    if (a.status === 'carried') html += '<div class="reader-note">القصص المعروضة من الدورة السابقة (' + (a.carriedFrom ? ago(Date.parse(a.carriedFrom)) : '—') + ') لأن نداء الموديل لم يكتمل في هذه الدورة. الأخبار محدَّثة.</div>';
  } else {
    const feed = state.items.slice().sort((x, y) => y.ts - x.ts);
    if (a && a.status && a.status !== 'ok') html += '<div class="reader-note">التحليل الآلي غير متاح في هذه الدورة' + (a.reason ? ' (' + esc(a.reason) + ')' : '') + '. الأخبار نفسها محدَّثة — التحليل يتعطل، الخبر لا.</div>';
    html += '<div class="sec-head"><h2>آخر الأخبار</h2><span class="hint">' + feed.length + ' خبر</span></div>';
    html += '<div class="list">' + (feed.length ? feed.slice(0, 24).map(cardHtml).join('') : '<div class="empty">جارٍ تحميل الأخبار…</div>') + '</div>';
  }
  return html;
}

function renderNews() {
  const streams = { all: 'الكل', eg: 'مصر', world: 'العالم' };
  let list = state.items.slice();
  if (ui.stream !== 'all') list = list.filter(i => (srcById(i.src).stream || 'world') === ui.stream);
  if (state.cat !== 'all') list = list.filter(i => i.cat === state.cat);
  list.sort((a, b) => b.ts - a.ts);
  const cats = ['all'].concat(CAT_ORDER.filter(c => state.items.some(i => i.cat === c)));
  let html = '<div class="wrap">';
  html += '<div class="seg">' + Object.keys(streams).map(k => '<button data-act="stream" data-v="' + k + '" class="' + (ui.stream === k ? 'on' : '') + '">' + streams[k] + '</button>').join('') + '</div>';
  html += '<div class="chips">' + cats.map(c => '<button data-act="cat" data-v="' + esc(c) + '" class="' + (state.cat === c ? 'on' : '') + '">' + (c === 'all' ? 'كل الأقسام' : esc(c)) + '</button>').join('') + '</div>';
  html += list.length ? list.map(it => cardHtml(it)).join('') : '<div class="empty">لا أخبار في هذا القسم الآن.</div>';
  html += '</div>';
  return html;
}

function renderSources() {
  const ok = state.sources.filter(s => s.ok);
  const bad = state.sources.filter(s => !s.ok);
  let html = '<div class="wrap">';
  html += '<div class="sec-head"><h2>المصادر</h2><span class="hint">' + ok.length + ' يعمل · ' + bad.length + ' غير متاح</span></div>';
  if (bad.length) {
    html += '<div class="card"><div class="pad"><div class="small" style="color:var(--red);font-weight:700;margin-bottom:8px">مصادر غير متاحة الآن (لا نضع بديلاً عنها)</div>' +
      bad.map(s => '<div class="row" style="justify-content:space-between;padding:6px 0;border-top:1px solid var(--line)"><span>' + esc(s.name) + '</span><span class="small dim">' + esc(s.note || ('HTTP ' + s.http)) + '</span></div>').join('') +
      '</div></div>';
  }
  for (const s of ok) {
    const items = state.items.filter(i => i.src === s.id).sort((a, b) => b.ts - a.ts);
    const isOpen = state.openSrc === s.id;
    const withText = items.filter(i => i.extracted).length;
    html += '<div class="srcblock' + (isOpen ? ' open' : '') + '">' +
      '<div class="head" data-act="src" data-id="' + esc(s.id) + '">' +
      '<div class="nm"><strong>' + esc(s.name) + '</strong><span>' + esc(s.tag) + ' · نص كامل ' + withText + '/' + items.length + (s.scraped ? ' · سكرابر' : '') + '</span></div>' +
      '<div class="row"><span class="ct">' + items.length + '</span><span class="badge">' + (isOpen ? 'إغلاق' : 'فتح') + '</span></div>' +
      '</div>';
    if (isOpen) html += '<div class="items">' + (items.length ? items.map(it => cardHtml(it)).join('') : '<div class="empty">لا عناصر.</div>') + '</div>';
    html += '</div>';
  }
  html += '</div>';
  return html;
}

function matchQuery(it, q) {
  if (!q) return true;
  const hay = normAr([it.title, it.body || '', it.desc || '', srcById(it.src).name, it.cat].join(' '));
  return q.split(/\s+/).filter(Boolean).every(w => hay.includes(normAr(w)));
}
function searchList() {
  const q = state.q.trim();
  const now = Date.now();
  const span = state.range === 'day' ? 24 * 3600e3 : state.range === '3d' ? 3 * 24 * 3600e3 : state.range === 'week' ? 7 * 24 * 3600e3 : 0;
  let list = state.items.filter(it => matchQuery(it, q));
  if (state.outlet !== 'all') list = list.filter(it => it.src === state.outlet);
  if (state.cat !== 'all') list = list.filter(it => it.cat === state.cat);
  if (span) list = list.filter(it => now - it.ts <= span);
  list.sort((a, b) => state.sort === 'imp' ? (importance(b) - importance(a)) || (b.ts - a.ts) : b.ts - a.ts);
  return list;
}
function resultsHtml() {
  const list = searchList();
  const q = state.q.trim();
  let html = '<div class="sec-head"><h2>' + (q ? 'نتائج البحث' : 'كل الأخبار') + '</h2><span class="hint">' + list.length + ' نتيجة</span></div>';
  if (!list.length) return html + '<div class="empty">لا نتائج مطابقة. جرّب كلمة أقصر أو أزل الفلاتر.</div>';
  return html + list.slice(0, 80).map(it => {
    const s = srcById(it.src);
    return '<article class="card" data-act="open" data-id="' + esc(it.id) + '"><div class="body"><h3>' + esc(it.title) + '</h3>' +
      '<div class="meta"><span class="badge">' + esc(s.name) + '</span><span class="badge">' + esc(it.cat) + '</span><span>' + ago(it.ts) + '</span>' + (it.extracted ? '<span class="badge">نص كامل</span>' : '') + '</div></div></article>';
  }).join('');
}
function renderSearch() {
  const outlets = state.sources.filter(s => s.ok);
  let html = '<div class="wrap">';
  html += '<div class="sec-head"><h2>البحث</h2><span class="hint">في العناوين والنصوص الكاملة</span></div>';
  html += '<div class="field"><span class="dim">⌕</span><input id="q" type="search" inputmode="search" placeholder="كلمة أو اسم…" value="' + esc(state.q) + '"><button data-act="clear" class="dim" style="font-size:16px">✕</button></div>';
  html += '<div class="selects">' +
    '<select id="f-outlet"><option value="all">كل المصادر</option>' + outlets.map(s => '<option value="' + esc(s.id) + '"' + (state.outlet === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select>' +
    '<select id="f-cat"><option value="all">كل الأقسام</option>' + CAT_ORDER.map(c => '<option value="' + esc(c) + '"' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
    '<select id="f-range"><option value="all">كل التواريخ</option><option value="day"' + (state.range === 'day' ? ' selected' : '') + '>آخر 24 ساعة</option><option value="3d"' + (state.range === '3d' ? ' selected' : '') + '>آخر 3 أيام</option><option value="week"' + (state.range === 'week' ? ' selected' : '') + '>آخر أسبوع</option></select>' +
    '</div>';
  html += '<div class="seg"><button data-act="sort" data-v="new" class="' + (state.sort === 'new' ? 'on' : '') + '">الأحدث</button><button data-act="sort" data-v="imp" class="' + (state.sort === 'imp' ? 'on' : '') + '">الأهم (عدد المصادر)</button></div>';
  if (state.recent.length) html += '<div class="chips">' + state.recent.map(r => '<button data-act="recent" data-v="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>';
  html += '<div id="results">' + resultsHtml() + '</div></div>';
  return html;
}

function chipHtml(label, value, sub, cls) {
  return '<div class="chip"><div class="lbl">' + esc(label) + '</div><div class="val">' + esc(value) + '</div><div class="chg ' + (cls || 'flat') + '">' + esc(sub || '') + '</div></div>';
}
function renderStrip() {
  const el = $('#rate-strip'); if (!el) return;
  const f = state.fx, g = state.gold;
  const chg = k => { const v = fxChange(k); return v == null ? '' : (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + num(Math.abs(v), 2) + '%'; };
  const chgCls = k => { const v = fxChange(k); return v == null ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; };
  const g21 = goldGram(21, f && f.usd);
  let h = '';
  h += chipHtml('دولار', f ? num(f.usd, 2) : '—', f ? chg('usd') : 'غير متاح', chgCls('usd'));
  h += chipHtml('يورو', f ? num(f.eur, 2) : '—', f ? chg('eur') : '', chgCls('eur'));
  h += chipHtml('ذهب ٢١', g21 ? num(g21, 0) : '—', g ? num(g.usdOz, 0) + '$' : '', 'flat');
  el.innerHTML = h;
}
/* ---------- حاسبة العملات والأسعار ---------- */
const CUR_NAMES = {
  egp: 'جنيه مصري', usd: 'دولار أمريكي', eur: 'يورو', gbp: 'جنيه إسترليني', sar: 'ريال سعودي',
  aed: 'درهم إماراتي', kwd: 'دينار كويتي', qar: 'ريال قطري', omr: 'ريال عماني', bhd: 'دينار بحريني',
  jod: 'دينار أردني', iqd: 'دينار عراقي', lyd: 'دينار ليبي', syp: 'ليرة سورية', lbp: 'ليرة لبنانية',
  yer: 'ريال يمني', sdg: 'جنيه سوداني', mad: 'درهم مغربي', dzd: 'دينار جزائري', tnd: 'دينار تونسي',
  try: 'ليرة تركية', irr: 'ريال إيراني', ils: 'شيكل إسرائيلي', cny: 'يوان صيني', jpy: 'ين ياباني',
  krw: 'وون كوري', inr: 'روبية هندية', pkr: 'روبية باكستانية', bdt: 'تاكا بنغلاديشية', idr: 'روبية إندونيسية',
  myr: 'رينغيت ماليزي', thb: 'بات تايلاندي', php: 'بيسو فلبيني', vnd: 'دونغ فيتنامي', sgd: 'دولار سنغافوري',
  hkd: 'دولار هونغ كونغ', aud: 'دولار أسترالي', cad: 'دولار كندي', nzd: 'دولار نيوزيلندي', chf: 'فرنك سويسري',
  sek: 'كرونة سويدية', nok: 'كرونة نرويجية', dkk: 'كرونة دنماركية', pln: 'زلوتي بولندي', czk: 'كرونة تشيكية',
  huf: 'فورنت هنغاري', ron: 'ليو روماني', rub: 'روبل روسي', uah: 'هريفنيا أوكرانية', zar: 'راند جنوب أفريقي',
  ngn: 'نايرا نيجيري', kes: 'شلن كيني', etb: 'بير إثيوبي', brl: 'ريال برازيلي', mxn: 'بيزو مكسيكي',
  ars: 'بيزو أرجنتيني', clp: 'بيزو تشيلي', cop: 'بيزو كولومبي', xau: 'ذهب (أونصة)', xag: 'فضة (أونصة)',
  xpt: 'بلاتين (أونصة)', xpd: 'بلاديوم (أونصة)', btc: 'بيتكوين', eth: 'إيثيريوم'
};
const CUR_MAIN = ['egp', 'usd', 'eur', 'gbp', 'sar', 'aed', 'kwd', 'qar', 'jod', 'try', 'cny', 'rub', 'xau', 'xag'];
/* العملات الورقية والمعدن فقط: جدول المصدر فيه 340 رمزاً بينها عملات رقمية كثيرة لا تخص الحاسبة */
const CUR_KEEP = new Set(('aed afn all amd ang aoa ars aud awg azn bam bbd bdt bgn bhd bif bmd bnd bob brl bsd btn bwp byn bzd cad cdf chf clp cny cop crc cup cve czk djf dkk dop dzd egp ern etb eur fjd fkp gbp gel ghs gip gmd gnf gtq gyd hkd hnl htg huf idr ils inr iqd irr isk jmd jod jpy kes kgs khr kmf kpw krw kwd kyd kzt lak lbp lkr lrd lsl lyd mad mdl mga mkd mmk mnt mop mru mur mvr mwk mxn myr mzn nad ngn nio nok npr nzd omr pab pen pgk php pkr pln pyg qar ron rsd rub rwf sar sbd scr sdg sek sgd shp sle sos srd ssp stn svc syp szl thb tjs tmt tnd top try ttd twd tzs uah ugx usd uyu uzs ves vnd vuv wst xaf xcd xof xpf yer zar zmw zwl xau xag xpt xpd btc eth usdt').split(' '));
const OZ = 31.1034768;

function curLabel(c) { const n = CUR_NAMES[c]; const u = String(c).toUpperCase(); return n ? n + ' · ' + u : u; }
function curList() {
  const t = (state.rates && state.rates.egp) || {};
  const all = Object.keys(t).filter(c => c !== 'egp' && t[c] > 0);
  const METALS = ['xau', 'xag', 'xpt', 'xpd'];
  const main = CUR_MAIN.filter(c => c === 'egp' || all.includes(c));
  const fiat = all.filter(c => CUR_KEEP.has(c) && !METALS.includes(c) && !main.includes(c)).sort();
  const metals = METALS.filter(c => all.includes(c) && !main.includes(c));
  const other = all.filter(c => !CUR_KEEP.has(c)).sort();
  return main.concat(fiat, metals, other);
}
function curOptions(sel) {
  return curList().map(c => '<option value="' + esc(c) + '"' + (c === sel ? ' selected' : '') + '>' + esc(curLabel(c)) + '</option>').join('');
}
/** كام وحدة من to تساوي وحدة واحدة من from */
function rateOf(from, to) {
  const t = state.rates && state.rates.egp;
  if (!t) return null;
  const a = t[String(from).toLowerCase()], b = t[String(to).toLowerCase()];
  if (!a || !b || !isFinite(a) || !isFinite(b)) return null;
  return b / a;
}

async function refreshRates() {
  /* 1) جدول 340 عملة ومعدن (بلا مفتاح، عبر CDN) — الأساس */
  try {
    const t = await fetchJson(CFG.fxTable, 16000);
    if (t && t.egp && Object.keys(t.egp).length > 50) {
      state.rates = { egp: t.egp, date: t.date || null, ts: Date.now(), provider: 'currency-api · jsDelivr' };
      state.ts.rates = Date.now();
    }
  } catch (e) {
    /* 2) احتياطي: 166 عملة رسمية */
    if (!state.rates) {
      try {
        const f = await fetchJson(CFG.fxFallback, 16000);
        if (f && f.rates && f.rates.EGP) {
          const egp = { egp: 1 };
          for (const k of Object.keys(f.rates)) if (f.rates[k] > 0) egp[k.toLowerCase()] = 1 / f.rates[k];
          state.rates = { egp, date: String(f.time_last_update_utc || '').slice(5, 16), ts: Date.now(), provider: 'open.er-api.com (احتياطي)' };
          state.ts.rates = Date.now();
        }
      } catch (e2) {}
    }
  }
  /* 3) الرسمي مقابل الموازي، بمصادره (ناهاردا) */
  try {
    const n = await fetchJson(CFG.naharda, 16000);
    if (n && n.data) {
      const d = n.data, m = n.meta || {}, p = d.parallel || {};
      const live = p.n > 0 && p.avg != null;
      state.par = {
        official: d.official || {},
        avg: live ? p.avg : null,
        min: live ? p.min : null,
        max: live ? p.max : null,
        n: p.n || 0,
        sources: (p.sources || []).map(x => x.name || x).filter(Boolean),
        officialSources: (m.sources || []).map(x => x.name || x).filter(Boolean),
        at: m.cached_at || null,
        fresh: m.freshness_seconds || null,
        ts: Date.now()
      };
      state.ts.par = Date.now();
    }
  } catch (e) {}
  checkAlerts();
  saveState();
}

/* ---------- تنبيهات السعر ---------- */
function alertHit(a) {
  const r = rateOf(a.from, a.to);
  if (r == null) return false;
  return a.dir === 'above' ? r >= a.value : r <= a.value;
}
function checkAlerts() {
  const hits = (state.alerts || []).filter(alertHit);
  if (!hits.length) return;
  state.hit = hits[0];
  const a = hits[0];
  const msg = 'وصل ' + curLabel(a.from) + ' إلى ' + num(rateOf(a.from, a.to), 4) + ' ' + String(a.to).toUpperCase();
  toast(msg);
  try { if (window.Notification && Notification.permission === 'granted') new Notification('تنبيه سعر — مصر اليوم', { body: msg }); } catch (e) {}
}
function addAlert() {
  const from = ($('#al-from') || {}).value, to = ($('#al-to') || {}).value;
  const dir = ($('#al-dir') || {}).value || 'above';
  const value = Number(($('#al-val') || {}).value);
  if (!from || !to || !isFinite(value) || value <= 0) { toast('اكتب سعراً صحيحاً للتنبيه'); return; }
  state.alerts = (state.alerts || []).filter(a => !(a.from === from && a.to === to && a.dir === dir));
  state.alerts.push({ from, to, dir, value, at: Date.now() });
  try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
  saveState();
  render();
  toast('تم حفظ التنبيه');
}
function delAlert(i) {
  state.alerts.splice(i, 1);
  saveState(); render();
}

/* ---------- الحاسبة ---------- */
function updateCalc() {
  const amtEl = $('#calc-amt'), fromEl = $('#calc-from'), toEl = $('#calc-to');
  if (!amtEl || !fromEl || !toEl) return;
  const amt = Number(String(amtEl.value).replace(/[^\d.]/g, '')) || 0;
  const from = fromEl.value, to = toEl.value;
  const r = rateOf(from, to);
  const out = $('#calc-out'), line = $('#calc-rate');
  if (r == null) {
    if (out) out.textContent = '—';
    if (line) line.textContent = 'الأسعار لم تصل بعد';
    return;
  }
  const res = amt * r;
  if (out) out.textContent = num(res, res >= 100 ? 2 : 4) + ' ' + String(to).toUpperCase();
  if (line) line.textContent = '1 ' + String(from).toUpperCase() + ' = ' + num(r, r >= 100 ? 2 : 4) + ' ' + String(to).toUpperCase() +
    ' · ' + (state.rates ? 'آخر تحديث ' + clock(state.rates.ts) + ' · ' + state.rates.provider : '');
}

function renderMarket() {
  const f = state.fx, g = state.gold, R = state.rates, P = state.par;
  let html = '<div class="wrap">';
  const stamp = R ? 'آخر تحديث ' + clock(R.ts) + ' · ' + R.provider : 'جارٍ التحميل';
  html += '<div class="sec-head"><h2>السوق</h2><span class="hint">' + esc(stamp) + '</span></div>';

  if (state.hit) {
    html += '<div class="card" style="border-color:var(--gold)"><div class="pad row" style="justify-content:space-between;align-items:center">' +
      '<span>🔔 ' + esc('تنبيه: ' + curLabel(state.hit.from) + ' ' + (state.hit.dir === 'above' ? 'وصل أو تجاوز' : 'نزل إلى أو تحت') + ' ' + num(state.hit.value, 4) + ' ' + String(state.hit.to).toUpperCase()) + '</span>' +
      '<button class="badge" data-act="hit-clear">إخفاء</button></div></div>';
  }

  /* الرسمي مقابل الموازي */
  const offUsd = P && P.official ? P.official.usd : (R ? (1 / (R.egp.usd || 1)) : null);
  const spread = (P && P.avg && offUsd) ? ((P.avg - offUsd) / offUsd * 100) : null;
  html += '<div class="card"><div class="pad">';
  html += '<div class="row" style="justify-content:space-between;padding:6px 0"><span>الدولار — السعر الرسمي</span><strong style="font-size:20px">' + num(offUsd, 2) + ' ج</strong></div>';
  html += '<div class="small dim" style="margin-bottom:10px">' + esc(P && P.officialSources && P.officialSources.length ? 'المصدر: ' + P.officialSources.join('، ') + (P.at ? ' · ' + clock(Date.parse(P.at)) : '') : 'المصدر: currency-api') + '</div>';
  if (spread != null) {
    html += '<div class="row" style="justify-content:space-between;padding:6px 0;border-top:1px solid var(--line)"><span>الدولار — السوق الموازية</span><strong style="font-size:20px;color:var(--gold)">' + num(P.avg, 2) + ' ج</strong></div>';
    html += '<div class="small" style="margin-bottom:6px">الفرق <strong class="' + (spread > 0 ? 'down' : 'up') + '">' + (spread > 0 ? '+' : '') + num(spread, 1) + '%</strong> · ' + (P.n ? P.n + ' عرضاً' : '') + (P.sources.length ? ' · المصدر: ' + esc(P.sources.join('، ')) : '') + '</div>';
  } else {
    html += '<div class="row" style="justify-content:space-between;padding:6px 0;border-top:1px solid var(--line)"><span>السوق الموازية</span><span class="dim">غير متاح الآن</span></div>';
    html += '<div class="small dim" style="margin-bottom:6px">' + esc(P ? 'المصدر الذي نراقبه (ناهاردا) لا ينشر رقماً موازياً في هذه اللحظة' + (P.n ? '' : ' — لا نضع رقماً من عندنا') : 'بانتظار المصدر') + '</div>';
  }
  html += '</div></div>';

  /* الحاسبة */
  html += '<div class="card"><div class="pad">';
  html += '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px"><strong>حاسبة العملات</strong><span class="small dim">' + (R ? curList().length + ' عملة ومعدن' : '') + '</span></div>';
  html += '<div class="field"><input id="calc-amt" type="text" inputmode="decimal" value="100" placeholder="المبلغ"></div>';
  html += '<div class="selects"><select id="calc-from">' + curOptions('usd') + '</select>' +
    '<button class="badge" data-act="swap" style="font-size:16px">⇄</button>' +
    '<select id="calc-to">' + curOptions('egp') + '</select></div>';
  html += '<div class="row" style="justify-content:space-between;align-items:baseline;padding:10px 0"><span id="calc-out" style="font-size:22px;font-weight:800">—</span></div>';
  html += '<div class="small dim" id="calc-rate">—</div>';
  html += '</div></div>';

  /* لوحة متعددة */
  const board = [['usd', 'دولار'], ['eur', 'يورو'], ['gbp', 'إسترليني'], ['sar', 'سعودي'], ['aed', 'درهم'], ['kwd', 'كويتي']];
  html += '<div class="card"><div class="pad"><div class="small dim" style="margin-bottom:6px">الجنيه المصري مقابل</div>' +
    board.map(([c, n]) => {
      const r = rateOf('egp', c);
      return '<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span>' + esc(n) + ' (' + c.toUpperCase() + ')</span><strong>' + (r ? num(r, 4) : '—') + '</strong></div>';
    }).join('') + '</div></div>';

  /* الذهب */
  const g21 = R ? rateOf('egp', 'xau') : null;
  html += '<div class="sec-head"><h2>الذهب</h2><span class="hint">' + (g ? 'أونصة ' + num(g.usdOz, 0) + '$ · ' + ago(g.ts) : 'غير متاح') + '</span></div>';
  html += '<div class="card"><div class="pad">' + [24, 22, 21, 18].map(k => {
    let v = null;
    if (R && R.egp.xau) v = (1 / R.egp.xau) / OZ * (k / 24);
    else if (g && f && f.usd) v = g.usdOz / OZ * (k / 24) * f.usd;
    return '<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span>عيار ' + k + '</span><strong style="font-size:19px">' + (v ? num(v, 0) + ' ج' : '—') + '</strong></div>';
  }).join('') + '<div class="small dim" style="margin-top:10px">سعر الجرام محسوب من سعر الأونصة العالمي، وليس سعر الصاغة المحلي.</div></div></div>';

  /* التنبيهات */
  html += '<div class="sec-head"><h2>تنبيه سعر</h2><span class="hint">يشتغل والتطبيق مفتوح</span></div>';
  html += '<div class="card"><div class="pad">';
  html += '<div class="selects"><select id="al-from">' + curOptions('usd') + '</select><select id="al-to">' + curOptions('egp') + '</select></div>';
  html += '<div class="selects"><select id="al-dir"><option value="above">يصل أو يتجاوز</option><option value="below">ينزل إلى أو تحت</option></select>' +
    '<input id="al-val" type="text" inputmode="decimal" placeholder="السعر"></div>';
  html += '<button class="badge" data-act="alert-add" style="margin-top:8px">أضف التنبيه</button>';
  if ((state.alerts || []).length) {
    html += '<div style="margin-top:10px">' + state.alerts.map((a, i) =>
      '<div class="row" style="justify-content:space-between;padding:6px 0;border-top:1px solid var(--line)"><span class="small">' + esc(curLabel(a.from) + ' ' + (a.dir === 'above' ? '≥' : '≤') + ' ' + num(a.value, 4) + ' ' + String(a.to).toUpperCase()) + '</span>' +
      '<button class="badge" data-act="alert-del" data-v="' + i + '">حذف</button></div>').join('') + '</div>';
    html += '<div class="small dim" style="margin-top:8px">التنبيه يتحقق كل دقيقة والتطبيق مفتوح، ويُرسل إشعاراً لو سمحت للمتصفح. لا يعمل والتطبيق مغلق لأن الموقع ستاتيك بلا سيرفر.</div>';
  }
  html += '</div></div>';
  html += '</div>';
  return html;
}

function renderWeather() {
  const w = state.wx;
  let html = '<div class="wrap">';
  if (!w) return html + '<div class="empty">جارٍ تحميل الطقس…</div></div>';
  const c = w.current, cur = wmo(c.weather_code);
  const d = w.daily || {}, days = (d.time || []).slice(0, 7);
  html += '<div class="sec-head"><h2>الطقس · ' + esc(CFG.wx.place) + '</h2><span class="hint">' + ago(w.ts) + '</span></div>';
  html += '<div class="card"><div class="pad">' +
    '<div class="row" style="justify-content:space-between;align-items:flex-start">' +
    '<div><div style="font-size:44px;font-weight:700;line-height:1">' + num(c.temperature_2m, 0) + '°</div>' +
    '<div class="muted" style="margin-top:4px">' + esc(cur[0]) + ' · محسوسة ' + num(c.apparent_temperature, 0) + '°</div></div>' +
    '<div style="font-size:52px;line-height:1">' + cur[1] + '</div></div>' +
    '<div class="row" style="margin-top:14px;gap:14px">' +
    '<span class="small muted">رطوبة ' + num(c.relative_humidity_2m, 0) + '%</span>' +
    '<span class="small muted">ريح ' + num(c.wind_speed_10m, 0) + ' كم/س ' + dirName(c.wind_direction_10m) + '</span>' +
    '<span class="small muted">هبات ' + num(c.wind_gusts_10m, 0) + '</span></div>' +
    (state.air && state.air.current ? '<div class="row" style="margin-top:10px"><span class="small muted">أتربة PM10 ' + num(state.air.current.pm10, 0) + ' · ' + dustLabel(state.air.current.pm10).t + '</span></div>' : '') +
    '</div></div>';
  html += '<div class="sec-head"><h2>سبعة أيام</h2><span class="hint">' + esc(w.provider || '') + '</span></div>';
  html += '<div class="card"><div class="pad">' + days.map((t, i) => {
    const ww = wmo((d.weather_code || [])[i]);
    return '<div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)">' +
      '<span style="min-width:88px">' + new Date(t + 'T12:00:00').toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric' }) + '</span>' +
      '<span>' + ww[1] + ' <span class="small muted">' + esc(ww[0]) + '</span></span>' +
      '<span class="small"><strong>' + num((d.temperature_2m_max || [])[i], 0) + '°</strong> / <span class="dim">' + num((d.temperature_2m_min || [])[i], 0) + '°</span></span></div>';
  }).join('') + '</div></div></div>';
  return html;
}

/* ---------- الشاشات ---------- */
function openReader(id) {
  const it = itemById(id); if (!it) return;
  const s = srcById(it.src);
  const paras = (it.extracted && it.body) ? it.body.split(/\n{1,}/).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('') : '';
  const html = '<div class="reader-bar"><button class="back" data-act="close-reader">→</button><span class="t">' + esc(s.name) + '</span>' +
    '<span class="sizebtns"><button data-act="font" data-v="-1">أ-</button><button data-act="font" data-v="1">أ+</button></span></div>' +
    '<div class="reader-body">' +
    '<div class="row" style="margin-bottom:10px"><span class="badge">' + esc(s.name) + '</span><span class="badge">' + esc(s.tag) + '</span><span class="small dim">' + ago(it.ts) + ' · ' + clock(it.ts) + '</span></div>' +
    '<h1>' + esc(it.title) + '</h1>' +
    (it.img ? '<img class="lead" src="' + esc(it.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') +
    (paras ? '<div class="txt">' + paras + '</div>' : '<div class="reader-note">هذا ما نشره ' + esc(s.name) + '؛ بقية الخبر على موقعهم.' + (it.desc ? '<br><br>' + esc(it.desc) : '') + '</div>') +
    ((paras && (it.bodyChars || 0) < 420) ? '<div class="small dim" style="margin:4px 0 0">هذا ما نشره ' + esc(s.name) + '؛ بقية الخبر على موقعهم.</div>' : '') +
    '<a class="btn" href="' + esc(it.link) + '" target="_blank" rel="noopener">اقرأ الأصل في ' + esc(s.name) + ' ↗</a>' +
    commentsHtml(it.id) +
    '</div>';
  const el = $('#reader'); el.innerHTML = html; el.hidden = false; el.scrollTop = 0;
  loadComments(it.id);
}

/* ---------- التعليقات ---------- */
function commentsHtml(slug) {
  let h = '<section class="cmts" id="cmts" data-slug="' + esc(slug) + '">';
  h += '<div class="cmts-head"><strong>التعليقات</strong><span class="small dim" id="cmts-count"></span></div>';
  if (!CFG.commentsApi) {
    h += '<div class="cmts-empty">التعليقات ستظهر هنا بعد ربط الخادم. لا شيء مكسور: الخبر يُقرأ عادي.</div>';
    return h + '</section>';
  }
  h += '<div id="cmts-list" class="cmts-list"><div class="cmts-empty">جارٍ التحميل…</div></div>';
  h += '<div class="cmts-form">' +
    '<input id="cmts-name" type="text" maxlength="40" placeholder="اسمك (اختياري)" autocomplete="nickname">' +
    '<textarea id="cmts-body" maxlength="1200" rows="3" placeholder="اكتب تعليقاً…"></textarea>' +
    '<input id="cmts-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">' +
    '<div class="row" style="justify-content:space-between;align-items:center;margin-top:8px">' +
    '<span class="small dim">بلا حساب. يُنشر باسمك أو «زائر».</span>' +
    '<button class="btn" style="width:auto;padding:10px 18px;margin:0" data-act="cmts-send">أرسل</button></div>' +
    '</div></section>';
  return h;
}
async function loadComments(slug) {
  if (!CFG.commentsApi) return;
  const box = $('#cmts-list'); if (!box) return;
  try {
    const r = await fetch(CFG.commentsApi.replace(/\/$/, '') + '/api/comments?slug=' + encodeURIComponent(slug), { cache: 'no-store' });
    const j = await r.json();
    const list = (j && j.comments) || [];
    const c = $('#cmts-count'); if (c) c.textContent = list.length ? list.length + ' تعليق' : '';
    box.innerHTML = list.length ? list.map(x => '<div class="cmt"><div class="cmt-h"><strong>' + esc(x.name || 'زائر') + '</strong><span>' + ago(Date.parse(x.createdAt)) + '</span></div><div class="cmt-b">' + esc(x.body) + '</div></div>').join('')
      : '<div class="cmts-empty">لا تعليقات بعد. كن أول من يعلّق.</div>';
  } catch (e) {
    box.innerHTML = '<div class="cmts-empty">تعذّر تحميل التعليقات الآن. الخبر كما هو.</div>';
  }
}
async function sendComment() {
  const slug = ($('#cmts') || {}).dataset ? $('#cmts').dataset.slug : '';
  const nameEl = $('#cmts-name'), bodyEl = $('#cmts-body'), hpEl = $('#cmts-hp');
  if (!bodyEl) return;
  const body = String(bodyEl.value || '').trim();
  if (body.length < 2) { toast('اكتب تعليقاً أولاً'); return; }
  const btn = document.querySelector('[data-act=cmts-send]');
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  try {
    const r = await fetch(CFG.commentsApi.replace(/\/$/, '') + '/api/comments', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug, name: nameEl ? nameEl.value : '', body, hp: hpEl ? hpEl.value : '' })
    });
    if (r.status === 429) { toast('كثير من التعليقات — استرح قليلاً'); }
    else if (!r.ok) { toast('لم يُرسل التعليق'); }
    else { bodyEl.value = ''; toast('تم إرسال التعليق'); await loadComments(slug); }
  } catch (e) { toast('تعذّر الإرسال'); }
  if (btn) { btn.disabled = false; btn.textContent = 'أرسل'; }
}
function openStory(id) {
  const s = storyById(id); if (!s) return;
  const a = state.analysis || {};
  const its = (s.itemIds || []).map(itemById).filter(Boolean);
  const html = '<div class="reader-bar"><button class="back" data-act="close-story">→</button><span class="t">قصة من عدة مصادر</span>' + aiBadge() + '</div>' +
    '<div class="reader-body">' +
    '<div class="row" style="margin-bottom:10px"><span class="badge">' + esc(s.category) + '</span>' + aiBadge() + '<span class="small dim">' + esc(a.model || '') + ' · ' + ago(Date.parse(a.at || 0) || 0) + (a.status === 'carried' ? ' · من الدورة السابقة' : '') + '</span></div>' +
    '<h1>' + esc(s.story) + '</h1>' +
    '<div class="an"><div class="q">ما حدث</div><div class="a">' + esc(s.what) + '</div></div>' +
    '<div class="an"><div class="q">من يستفيد ومن يخسر</div><div class="a">' + esc(s.benefit) + '</div></div>' +
    '<div class="an"><div class="q">ما بعد ذلك</div><div class="a">' + esc(s.next) + '</div></div>' +
    '<div class="reader-note">هذا تحليل آلي مبني على عناوين المصادر أدناه فقط، وقد يخطئ. الخبر الأصلي هو المرجع.</div>' +
    '<div class="sec-head"><h2>المصادر (' + its.length + ')</h2></div>' +
    (its.length ? its.map(it => { const src = srcById(it.src); return '<article class="card" data-act="open" data-id="' + esc(it.id) + '"><div class="body"><h3>' + esc(it.title) + '</h3><div class="meta"><span class="badge">' + esc(src.name) + '</span><span>' + ago(it.ts) + '</span></div></div></article>'; }).join('') : '<div class="reader-note">المصادر التي غطّت القصة: ' + esc((s.sources || []).join('، ')) + '. الأخبار المرتبطة بها لم تعد في قائمة هذه الدورة.</div>') +
    '</div>';
  const el = $('#story'); el.innerHTML = html; el.hidden = false; el.scrollTop = 0;
}
function openSheet() {
  const ok = state.sources.filter(s => s.ok), bad = state.sources.filter(s => !s.ok);
  const a = state.analysis || {};
  const html = '<div class="inner"><div class="grab"></div><div class="pad">' +
    '<div class="row" style="justify-content:space-between"><h3>حالة المصادر</h3><button class="badge" data-act="close-sheet">إغلاق ✕</button></div>' +
    '<div class="small muted" style="margin:10px 0">آخر بناء للبيانات: ' + (state.gen ? clock(state.gen) + ' · ' + ago(state.gen) : '—') + '</div>' +
    '<div class="small muted">التحليل الآلي: ' + (a.status === 'ok' ? 'يعمل · ' + esc(a.model || '') + ' · ' + num(a.latencyMs || 0, 0) + ' مللي' : 'غير متاح' + (a.reason ? ' (' + esc(a.reason) + ')' : '')) + '</div>' +
    '<div class="sec-head"><h2>يعمل (' + ok.length + ')</h2></div>' +
    ok.map(s => '<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span><span class="dot ok"></span> ' + esc(s.name) + '</span><span class="small dim">' + (s.count || 0) + ' خبر · نص ' + (s.bodyOk || 0) + '</span></div>').join('') +
    '<div class="sec-head"><h2>غير متاح (' + bad.length + ')</h2></div>' +
    (bad.length ? bad.map(s => '<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><span><span class="dot bad"></span> ' + esc(s.name) + '</span><span class="small dim">' + esc(s.note || ('HTTP ' + s.http)) + '</span></div>').join('') : '<div class="small dim">لا شيء</div>') +
    '</div></div>';
  const el = $('#sheet'); el.innerHTML = html; el.hidden = false;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 3000); }

/* ---------- الرسم ---------- */
function renderMore() {
  const ok = state.sources.filter(s => s.ok).length, bad = state.sources.length - ok;
  let html = '<div class="wrap">';
  html += '<div class="sec-head"><h2>المزيد</h2><span class="hint">' + state.items.length + ' خبر · ' + ok + ' مصدر يعمل</span></div>';
  html += '<div class="menu">' +
    '<button data-act="go" data-view="sources"><span class="lbl"><span class="ic">❏</span>المصادر</span><span class="arw">' + ok + ' يعمل · ' + bad + ' غير متاح ›</span></button>' +
    '<button data-act="go" data-view="search"><span class="lbl"><span class="ic">⌕</span>البحث</span><span class="arw">›</span></button>' +
    '<button data-act="go" data-view="weather"><span class="lbl"><span class="ic">☀</span>الطقس</span><span class="arw">›</span></button>' +
    '<button data-act="go" data-view="market"><span class="lbl"><span class="ic">₤</span>السوق والحاسبة</span><span class="arw">›</span></button>' +
    '</div>';
  if (state.wx && state.wx.current) {
    const c = state.wx.current, w = wmo(c.weather_code);
    html += '<div class="sec-head"><h2>الطقس الآن</h2><span class="hint">' + esc(CFG.wx.place) + '</span></div>';
    html += '<div class="card" data-act="go" data-view="weather"><div class="pad row" style="justify-content:space-between">' +
      '<div><div style="font-size:26px;font-weight:800">' + num(c.temperature_2m, 0) + '°</div><div class="small muted">' + esc(w[0]) + ' · محسوسة ' + num(c.apparent_temperature, 0) + '°</div></div>' +
      '<div style="font-size:32px">' + w[1] + '</div></div></div>';
  }
  html += '<div class="small dim" style="padding:6px 16px 0">مصر اليوم — كل خبر بجانبه مصدره. التحليل الآلي يُجمع من العناوين ولا يضيف معلومة غير منشورة.</div>';
  html += '</div>';
  return html;
}

function render() {
  const v = state.view;
  const html = v === 'brief' ? renderBrief() : v === 'news' ? renderNews() : v === 'sources' ? renderSources() : v === 'search' ? renderSearch() : v === 'market' ? renderMarket() : v === 'more' ? renderMore() : renderWeather();
  $('#view').innerHTML = html;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  renderStrip();
  const sub = $('#brand-sub');
  if (sub) {
    const at = state.liveAt || state.gen;
    const fresh = state.liveOk && state.liveAt && (Date.now() - state.liveAt < 10 * 60000);
    sub.textContent = at ? ((fresh ? 'مباشر · ' : 'محفوظ · ') + clock(at) + ' · ' + state.items.length + ' خبر') : 'جارٍ التحميل…';
  }
  document.documentElement.style.setProperty('--read', ui.text + 'px');
  if (v === 'market') {
    const amt = $('#calc-amt');
    if (amt) {
      amt.addEventListener('input', updateCalc);
      $('#calc-from').addEventListener('change', updateCalc);
      $('#calc-to').addEventListener('change', updateCalc);
      updateCalc();
    }
  }
  if (v === 'search') {
    const q = $('#q');
    if (q) {
      q.addEventListener('input', () => { state.q = q.value; $('#results').innerHTML = resultsHtml(); });
      q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); remember(q.value); q.blur(); } });
      $('#f-outlet').addEventListener('change', e => { state.outlet = e.target.value; $('#results').innerHTML = resultsHtml(); });
      $('#f-cat').addEventListener('change', e => { state.cat = e.target.value; $('#results').innerHTML = resultsHtml(); });
      $('#f-range').addEventListener('change', e => { state.range = e.target.value; $('#results').innerHTML = resultsHtml(); });
    }
  }
}
function remember(q) {
  const v = String(q || '').trim();
  if (!v) return;
  state.recent = [v].concat(state.recent.filter(x => x !== v)).slice(0, 6);
  saveState();
  render();
}

/* ---------- الأحداث ---------- */
document.addEventListener('click', e => {
  const tab = e.target.closest('.tab');
  if (tab) { state.view = tab.dataset.view; window.scrollTo(0, 0); render(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, id = el.dataset.id, v = el.dataset.v;
  if (act === 'open') openReader(id);
  else if (act === 'story') openStory(id);
  else if (act === 'close-reader') $('#reader').hidden = true;
  else if (act === 'close-story') $('#story').hidden = true;
  else if (act === 'close-sheet') $('#sheet').hidden = true;
  else if (act === 'src') { state.openSrc = state.openSrc === id ? null : id; render(); }
  else if (act === 'stream') { ui.stream = v; saveState(); render(); }
  else if (act === 'cat') { state.cat = v; render(); }
  else if (act === 'sort') { state.sort = v; render(); }
  else if (act === 'recent') { state.q = v; render(); }
  else if (act === 'clear') { state.q = ''; render(); }
  else if (act === 'go') { state.view = v; render(); }
  else if (act === 'swap') { const a = $('#calc-from'), b = $('#calc-to'); if (a && b) { const t = a.value; a.value = b.value; b.value = t; updateCalc(); } }
  else if (act === 'alert-add') addAlert();
  else if (act === 'alert-del') delAlert(Number(v));
  else if (act === 'hit-clear') { state.hit = null; render(); }
  else if (act === 'cmts-send') sendComment();
  else if (act === 'font') { ui.text = Math.max(14, Math.min(23, ui.text + Number(v))); saveState(); document.documentElement.style.setProperty('--read', ui.text + 'px'); }
});
$('#btn-refresh').addEventListener('click', () => refreshAll(true));
$('#btn-status').addEventListener('click', openSheet);
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });

/* ---------- التحديث ---------- */
async function refreshAll(manual) {
  state.status = {};
  await Promise.allSettled([
    refreshFx().catch(e => { state.status.fx = String(e.message || e); }),
    refreshGold().catch(e => { state.status.gold = String(e.message || e); }),
    refreshRates().catch(e => { state.status.rates = String(e.message || e); }),
    refreshWeather().catch(e => { state.status.wx = String(e.message || e); })
  ]);
  /* البيانات المحفوظة والأخبار الحية بالتوازي: ملف البيانات كبير، والحي مش محتاج يستناه */
  await Promise.all([
    refreshOfficial().catch(e => { state.status.news = String(e.message || e); }),
    refreshLiveNews().catch(e => { state.status.live = String(e.message || e); })
  ]);
  render();
  if (manual) {
    const bad = Object.keys(state.status);
    toast(bad.length ? 'تم التحديث · تعذر: ' + bad.join('، ') : 'تم التحديث');
  }
}
function schedule() {
  const cycle = () => refreshOfficial().catch(e => { state.status.news = String(e.message || e); })
    .then(refreshLiveNews).catch(e => { state.liveOk = false; state.status.live = String(e.message || e); })
    .then(render).catch(() => {});
  setInterval(cycle, CFG.intervals.news);
  setInterval(() => refreshFx().then(render).catch(() => {}), CFG.intervals.fx);
  setInterval(() => refreshWeather().then(render).catch(() => {}), CFG.intervals.wx);
  setInterval(() => refreshRates().then(() => { if (state.view === 'market') render(); }).catch(() => {}), CFG.intervals.fx);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cycle(); });
}

/* ---------- البدء ---------- */
loadCache();
document.documentElement.style.setProperty('--read', ui.text + 'px');
render();
refreshAll(false);
schedule();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
