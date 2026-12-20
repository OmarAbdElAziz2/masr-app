/* مصر اليوم — محرك السكرابر
   يستخرج العناوين والصور والتواريخ من صفحات المواقع التي لا تعطي RSS صالحاً.
   ثلاث طرق بالترتيب لكل مصدر: صفحة الموقع نفسها (HTML) → Bing News مقيد بالنطاق → Google News مقيد بالنطاق.
   بلا أي حزمة خارجية: fetch و regex فقط، حتى يعمل على أي runner بلا npm install. */

export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BOT = 'masr-scraper/1.0 (+https://omarabdelaziz2.github.io/masr-app/)';

/* ---------------- شبكة ---------------- */

export async function fetchText(url, { ms = 15000, accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', json = false } = {}) {
  const t0 = Date.now();
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: c.signal,
      redirect: 'follow',
      headers: {
        'user-agent': UA,
        'accept': accept,
        'accept-language': 'ar,en-US;q=0.9,en;q=0.8',
        'cache-control': 'no-cache',
        'upgrade-insecure-requests': '1',
        'from': 'masr-app scraper (news aggregator, headline + link only)'
      }
    });
    const body = await res.text();
    return { ok: res.ok, status: res.status, body, finalUrl: res.url, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, status: 0, body: '', finalUrl: url, error: String((e && e.message) || e).slice(0, 90), ms: Date.now() - t0 };
  } finally { clearTimeout(timer); }
}

/* ---------------- robots.txt ---------------- */
/* نقرأ robots كل هوست مرة واحدة ونحترمه: لو المسار ممنوع لا نطلبه أصلاً. */

const robotsCache = new Map();

export async function robots(origin) {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  const r = await fetchText(origin + '/robots.txt', { ms: 8000, accept: 'text/plain' });
  const rules = [];
  if (r.ok && r.body && !/<html/i.test(r.body.slice(0, 200))) {
    let active = false;
    for (const raw of r.body.split(/\r?\n/)) {
      const line = raw.replace(/#.*$/, '').trim();
      if (!line) continue;
      const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
      if (!m) continue;
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === 'user-agent') {
        const a = v.toLowerCase();
        active = a === '*' || a.includes('masr-scraper') || a.includes('instinct');
      } else if (active && (k === 'disallow' || k === 'allow')) {
        rules.push({ allow: k === 'allow', path: v });
      }
    }
  }
  robotsCache.set(origin, rules);
  return rules;
}

export function robotsAllows(rules, path) {
  if (!rules || !rules.length) return true;
  let best = null;
  for (const r of rules) {
    if (!r.path) continue;
    const p = r.path.replace(/\*/g, '');
    if (path.startsWith(p) || r.path === '/') {
      if (!best || p.length > best.path.length) best = { allow: r.allow, path: p };
    }
  }
  return best ? best.allow : true;
}

/* ---------------- تنظيف ونصوص ---------------- */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', middot: '·' };

export function decode(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return m; } })
    .replace(/&#(\d+);/g, (m, d) => { try { return String.fromCodePoint(Number(d)); } catch (e) { return m; } })
    .replace(/&([a-z]+);/gi, (m, n) => (NAMED[n.toLowerCase()] !== undefined ? NAMED[n.toLowerCase()] : m));
}

export function text(s) {
  return decode(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

const AR = /[\u0600-\u06FF]/;

/* ---------------- تواريخ ---------------- */

/* المواقع المصرية تكتب التوقيت المحلي (القاهرة) — نحوّله إلى UTC */
const TZ = 'Africa/Cairo';
function offsetMin(ts) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date(ts));
    const o = {};
    for (const p of parts) o[p.type] = p.value;
    const asUTC = Date.UTC(+o.year, +o.month - 1, +o.day, (+o.hour) % 24, +o.minute, +o.second);
    return Math.round((asUTC - ts) / 60000);
  } catch (e) { return 120; }
}
export function cairoToUtc(y, mo, d, h = 0, mi = 0, se = 0) {
  const guess = Date.UTC(y, mo, d, h, mi, se);
  return guess - offsetMin(guess) * 60000;
}

const MONTHS = { يناير: 0, فبراير: 1, مارس: 2, أبريل: 3, ابريل: 3, مايو: 4, يونيو: 5, يوليو: 6, أغسطس: 7, اغسطس: 7, سبتمبر: 8, أكتوبر: 9, اكتوبر: 9, نوفمبر: 10, ديسمبر: 11 };

export function parseDate(str, now = Date.now()) {
  const s = String(str || '');
  if (!s) return 0;
  // نسبي عربي: منذ ٣ ساعات / قبل 20 دقيقة / منذ يومين
  const rel = /(?:منذ|قبل)\s*([0-9٠-٩]+|لحظات|ساعة|ساعات|يوم|يومين|أسبوع)\s*(دقيقة|دقائق|دقيقه|ساعة|ساعات|ساعه|يوم|أيام|ايام|أسبوع|أسابيع|شهر|شهور)?/.exec(s);
  if (rel) {
    const digits = String(rel[1] || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const n = Number(digits);
    const unit = rel[2] || rel[1] || '';
    const k = /لحظ/.test(rel[1]) ? 0 : n;
    if (/دقيق/.test(unit)) return now - Math.max(1, k) * 60000;
    if (/ساع/.test(unit)) return now - Math.max(1, k) * 3600000;
    if (/يوم|أيام|ايام/.test(unit)) return now - Math.max(1, k) * 86400000;
    if (/أسبوع|أسابيع/.test(unit)) return now - Math.max(1, k) * 7 * 86400000;
    if (/شهر|شهور/.test(unit)) return now - Math.max(1, k) * 30 * 86400000;
  }
  // 20/12/2026 أو 20-12-2026
  let m = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(s);
  if (m) {
    const d = +m[1], mo = +m[2] - 1, y = +m[3];
    if (mo >= 0 && mo < 12 && d >= 1 && d <= 31) return cairoToUtc(y, mo, d, 0, 0, 0);
  }
  // 2026-12-20 أو 2026/12/20
  m = /(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/.exec(s);
  if (m) {
    if (+m[2] >= 1 && +m[2] <= 12) return cairoToUtc(+m[1], +m[2] - 1, +m[3], 0, 0, 0);
  }
  // 20 ديسمبر 2026
  m = /(\d{1,2})\s+([\u0600-\u06FF]+)\s+(\d{4})/.exec(s);
  if (m && MONTHS[m[2]] !== undefined) return cairoToUtc(+m[3], MONTHS[m[2]], +m[1], 0, 0, 0);
  return 0;
}

export function parseUsDate(str) {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i.exec(String(str || ''));
  if (!m) return 0;
  let h = Number(m[4] || 0);
  if (/pm/i.test(m[7] || '') && h < 12) h += 12;
  if (/am/i.test(m[7] || '') && h === 12) h = 0;
  return cairoToUtc(+m[3], +m[1] - 1, +m[2], h, Number(m[5] || 0), Number(m[6] || 0));
}

function dateFromUrl(u) {
  const s = String(u || '');
  let m = /\/(20\d{2})\/(\d{2})\/(\d{2})\//.exec(s) || /\/(20\d{2})-(\d{2})-(\d{2})\//.exec(s);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], 10, 0, 0);
  m = /cdate=(\d{2})(\d{2})(\d{4})/.exec(s);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], 0, 0, 0);
  m = /\/(\d{4})(\d{2})(\d{2})\//.exec(s);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return cairoToUtc(+m[1], +m[2] - 1, +m[3], 0, 0, 0);
  return 0;
}

/* ---------------- صور ---------------- */

const BAD_IMG = /(logo|icon|sprite|avatar|placeholder|blank|pixel|advert|\/ads?\/|banner|favicon|share|social|whatsapp|facebook|twitter|youtube|telegram|\.svg($|\?)|1x1|spacer)/i;

export function pickImage(html, baseUrl) {
  const tags = [...String(html || '').matchAll(/<img\b([^>]*)>/gi)].map(m => m[1]);
  for (const attrs of tags) {
    const src =
      (/\bdata-original=["']([^"']+)["']/i.exec(attrs) || [])[1] ||
      (/\bdata-src=["']([^"']+)["']/i.exec(attrs) || [])[1] ||
      (/\bsrcset=["']([^"']+)["']/i.exec(attrs) || [])[1]?.split(',')[0]?.trim()?.split(' ')[0] ||
      (/\bsrc=["']([^"']+)["']/i.exec(attrs) || [])[1];
    if (!src || BAD_IMG.test(src) || src.startsWith('data:')) continue;
    const w = Number((/\bwidth=["']?(\d+)/i.exec(attrs) || [])[1] || 0);
    const h = Number((/\bheight=["']?(\d+)/i.exec(attrs) || [])[1] || 0);
    if (w && w < 120) continue;
    if (h && h < 80) continue;
    try {
      const abs = new URL(decode(src), baseUrl).toString();
      if (!/^https?:/.test(abs)) continue;
      return abs;
    } catch (e) { /* ignore */ }
  }
  return null;
}

/* ---------------- استخراج قائمة مقالات من HTML ---------------- */

const SECTION_WORDS = /^(الرئيسية|الأخبار|أخبار|رياضة|اقتصاد|سياسة|فن|ثقافة|حوادث|محافظات|عالم|عربي|دولي|تكنولوجيا|صحة|منوعات|فيديو|صور|مقالات|أراء|آراء|توك شو|برامج|ملفات|بحث|المزيد|اتصل بنا|من نحن|سياسة الخصوصية|شروط الاستخدام|تسجيل الدخول|اشترك|تحميل التطبيق|الوسوم|وسوم|الأكثر قراءة|أحدث الأخبار|جميع الأخبار|خدمات|دليل|الطقس|مواقيت الصلاة|أسعار|بورصة|نتائج|مباريات|الترددات)$/;

/**
 * يستخرج مرشحي الأخبار من صفحة قائمة.
 * @param {string} html
 * @param {string} baseUrl
 * @param {object} opts {article?: RegExp, host?: string, max?: number, minTitle?: number, deny?: RegExp}
 */
export function extractListing(html, baseUrl, opts = {}) {
  const max = opts.max || 18;
  const minTitle = opts.minTitle || 22;
  const baseHost = opts.host || new URL(baseUrl).host.replace(/^www\./, '');
  const out = [];
  const seen = new Set();
  const re = /<a\b([^>]*)>([\s\S]{0,1200}?)<\/a>/gi;
  let m;
  const source = String(html || '');
  while ((m = re.exec(source))) {
    const attrs = m[1] || '';
    const inner = m[2] || '';
    const href = (/\bhref\s*=\s*["']([^"']+)["']/i.exec(attrs) || [])[1];
    if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) continue;
    let url;
    try { url = new URL(decode(href), baseUrl); } catch (e) { continue; }
    if (!/^https?:$/.test(url.protocol)) continue;
    const host = url.host.replace(/^www\./, '');
    if (host !== baseHost) continue;
    const path = url.pathname;
    if (opts.deny && opts.deny.test(path)) continue;
    if (opts.article) {
      if (!opts.article.test(path + (url.search || ''))) continue;
    } else {
      const segs = path.split('/').filter(Boolean);
      if (segs.length < 1) continue;
      if (/^\d{0,4}$/.test(segs[segs.length - 1])) continue;
      if (segs.length === 1 && segs[0].length < 12) continue;
      if (/\/(tag|tags|search|author|page|category|section|videos?|photos?|gallery|live|rss|feed|print|amp)(\/|$)/i.test(path)) continue;
    }
    const title = text(inner).replace(/^[\s·•\-–—|]+|[\s·•\-–—|]+$/g, '');
    if (!title || title.length < minTitle) continue;
    if (!AR.test(title) && !/[A-Za-z]{4}/.test(title)) continue;
    if (SECTION_WORDS.test(title)) continue;
    const key = url.origin + url.pathname;
    if (seen.has(key)) continue;
    seen.add(key);
    const at = m.index;
    const window = source.slice(Math.max(0, at - 700), Math.min(source.length, at + m[0].length + 700));
    const img = pickImage(inner, url.toString()) || pickImage(window, url.toString());
    let ts = 0;
    for (const da of window.matchAll(/\bdate=["']([^"']{6,30})["']/gi)) {
      const v = parseUsDate(da[1]);
      if (v) { ts = v; break; }
    }
    if (!ts) ts = dateFromUrl(url.toString()) || parseDate(window) || 0;
    url.hash = '';
    out.push({ title: title.slice(0, 220), link: url.toString(), ts, img: img || null });
    if (out.length >= max * 3) break;
  }
  out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return out.slice(0, max);
}

/* ---------------- RSS (Bing / Google News) ---------------- */

function rssItems(xml) {
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return blocks.map(b => {
    const g = tag => (new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'i').exec(b) || [])[1] || '';
    return {
      title: text(g('title')),
      link: text(g('link')),
      pub: text(g('pubDate')) || text(g('dc:date')),
      desc: text(g('description')).slice(0, 240),
      img: (/(?:<News:Image>|<media:content[^>]+url=["']|<enclosure[^>]+url=["'])([^"'<]+)/i.exec(b) || [])[1] || null
    };
  }).filter(x => x.title && x.link);
}

function bingDirect(link) {
  try {
    const u = new URL(link);
    if (/bing\.com$/i.test(u.host.replace(/^www\./, ''))) {
      const real = u.searchParams.get('url');
      if (real) return decodeURIComponent(real);
    }
    return link;
  } catch (e) { return link; }
}

export function parseBing(xml, domain) {
  return rssItems(xml).map(it => {
    const link = bingDirect(it.link);
    let host = '';
    try { host = new URL(link).host.replace(/^www\./, ''); } catch (e) { }
    if (!host || !host.endsWith(domain)) return null;
    const ts = Date.parse(it.pub) || 0;
    return { title: it.title, link, ts: isFinite(ts) ? ts : 0, desc: it.desc, img: it.img };
  }).filter(Boolean);
}

export function parseGoogleNews(xml, domain) {
  return rssItems(xml).map(it => {
    const ts = Date.parse(it.pub) || 0;
    const title = it.title.replace(/\s+[-–—]\s+[^-–—]{2,40}$/, '').trim();
    return { title, link: it.link, ts: isFinite(ts) ? ts : 0, desc: it.desc, img: null, viaGoogle: true };
  }).filter(x => x.title);
}

/* ---------------- الطرق ---------------- */

export async function routeHtml(src, route, log) {
  const rules = await robots(new URL(route.url).origin);
  const path = new URL(route.url).pathname + (new URL(route.url).search || '');
  if (!robotsAllows(rules, path)) return { ok: false, items: [], note: 'robots يمنع المسار', ms: 0 };
  const r = await fetchText(route.url, { ms: route.ms || 15000 });
  if (!r.ok) return { ok: false, items: [], note: r.error || 'http ' + r.status, http: r.status, ms: r.ms };
  if (/<title>\s*Just a moment|Attention Required! \| Cloudflare|cf-browser-verification/i.test(r.body)) {
    return { ok: false, items: [], note: 'حماية Cloudflare', http: r.status, ms: r.ms };
  }
  const items = extractListing(r.body, r.finalUrl || route.url, {
    article: route.article,
    host: route.host,
    max: route.max || 14,
    deny: route.deny
  });
  return { ok: items.length > 0, items, note: items.length ? null : 'لا عناوين في الصفحة', http: r.status, ms: r.ms };
}

export async function routeBing(src, route, log) {
  const url = 'https://www.bing.com/news/search?q=' + encodeURIComponent('site:' + route.domain) + '&format=RSS&qft=sortbydate%3d%221%22&setlang=ar&cc=EG&count=30';
  const r = await fetchText(url, { ms: 15000, accept: 'application/rss+xml,text/xml,*/*' });
  if (!r.ok) return { ok: false, items: [], note: r.error || 'http ' + r.status, http: r.status, ms: r.ms };
  const items = parseBing(r.body, route.domain).slice(0, route.max || 14);
  return { ok: items.length > 0, items, note: items.length ? null : 'Bing بلا نتائج للنطاق', http: r.status, ms: r.ms };
}

export async function routeGoogle(src, route, log) {
  const url = 'https://news.google.com/rss/search?q=' + encodeURIComponent('site:' + route.domain) + '&hl=ar&gl=EG&ceid=EG:ar';
  const r = await fetchText(url, { ms: 15000, accept: 'application/rss+xml,text/xml,*/*' });
  if (!r.ok) return { ok: false, items: [], note: r.error || 'http ' + r.status, http: r.status, ms: r.ms };
  const items = parseGoogleNews(r.body, route.domain).slice(0, route.max || 14);
  return { ok: items.length > 0, items, note: items.length ? null : 'Google News بلا نتائج', http: r.status, ms: r.ms };
}

const ROUTES = { html: routeHtml, bing: routeBing, gnews: routeGoogle };

/** يشغّل طرق المصدر بالترتيب، ويقف عند أول طريق يعطي حداً كافياً، وإلا يأخذ أفضل نتيجة. */
const NOISE = /^(بحث|نتائج البحث|اقرأ في هذا العدد|المزيد|عرض المزيد|الأكثر قراءة|اتصل بنا|من نحن|سياسة الخصوصية|تسجيل الدخول|اشترك|تحميل التطبيق|الرئيسية|جميع الأخبار|أحدث الأخبار)$|المرحوم بإذن الله|^تعازي|^وفيات|^تهاني/;

/** يرفض العناوين التي ليست عناوين خبر: أسماء أقسام، اسم الموقع نفسه، أو أقصر من ٣ كلمات. */
export function goodTitle(title, srcName) {
  const t = String(title || '').trim();
  if (!t || t.length < 20) return false;
  if (NOISE.test(t)) return false;
  if (SECTION_WORDS.test(t)) return false;
  if (srcName && t.replace(/\s+/g, '') === String(srcName).replace(/\s+/g, '')) return false;
  const words = t.split(/\s+/).filter(w => w.length > 1);
  if (words.length < 3) return false;
  if (/^(بوابة|جريدة|موقع)\s+\S+$/.test(t)) return false;
  return true;
}

export async function scrapeSource(src, { minItems = 3, maxAgeDays = 10 } = {}) {
  const now = Date.now();
  const usable = it => goodTitle(it.title, src.name) && (!it.ts || now - it.ts <= maxAgeDays * 86400000);
  const tried = [];
  let best = null;
  for (const route of src.routes) {
    const fn = ROUTES[route.type];
    if (!fn) continue;
    let res;
    try { res = await fn(src, route); }
    catch (e) { res = { ok: false, items: [], note: String((e && e.message) || e).slice(0, 80), ms: 0 }; }
    const good = res.items.filter(usable);
    tried.push({ route: route.type, label: route.label || route.url || route.domain, ok: good.length > 0, count: good.length, raw: res.items.length, http: res.http || 0, note: res.note || null, ms: res.ms || 0 });
    if (good.length && (!best || good.length > best.items.length)) best = { route: route.type, items: good };
    if (good.length >= minItems) break;
  }
  const items = (best ? best.items : []).map(it => ({
    src: src.id,
    srcName: src.name,
    cls: src.cls,
    tag: src.tag,
    stream: src.stream,
    title: it.title,
    link: it.link,
    ts: it.ts || 0,
    desc: it.desc || '',
    img: it.img || null,
    via: best ? best.route : null
  }));
  return {
    rec: {
      id: src.id, name: src.name, cls: src.cls, tag: src.tag, stream: src.stream, site: src.site,
      ok: items.length > 0, route: best ? best.route : null, count: items.length, tried
    },
    items
  };
}
