import { writeFile, mkdir, readFile } from 'node:fs/promises';

/* مصر اليوم — خط الإنتاج: يجمع الأخبار، يفتح كل مقال ويستخرج نصه، ثم يحللها مرة واحدة بموديل مجاني بلا حساب. */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PER_SOURCE = 6;
const BODY_MAX = 1500;
const AI_INPUT_MAX = 44;
const CONC = 6;
const TIMEOUT = 15000;

const FEEDS = [
  ['masryalyoum','المصري اليوم','indep','مصرية خاصة','egy','https://www.almasryalyoum.com/rss/rssfeed','https://www.almasryalyoum.com'],
  ['youm7','اليوم السابع','indep','مصرية خاصة','egy','https://www.youm7.com/rss/SectionRss?SectionID=65','https://www.youm7.com'],
  ['madamasr','مدى مصر','indep','مصرية مستقلة','egy','https://www.madamasr.com/feed/','https://www.madamasr.com'],
  ['shorouk','الشروق','indep','مصرية مستقلة','egy','https://www.shorouknews.com/rss','https://www.shorouknews.com'],
  ['ahram','الأهرام','semi','شبه رسمية','egy','https://www.ahram.org.eg/rss.aspx','https://www.ahram.org.eg'],
  ['sis','هيئة الاستعلامات','state','حكومية','egy','https://www.sis.gov.eg/rss/news.xml','https://www.sis.gov.eg'],
  ['mfa','وزارة الخارجية','state','حكومية','egy','https://www.mfa.gov.eg/rss','https://www.mfa.gov.eg'],
  ['cnnar','CNN بالعربية','foreign','أجنبية','world','https://arabic.cnn.com/api/v1/rss/rss.xml','https://arabic.cnn.com'],
  ['skyar','سكاي نيوز عربية','arab','عربية','world','https://www.skynewsarabia.com/rss','https://www.skynewsarabia.com'],
  ['aawsat','الشرق الأوسط','arab','عربية','world','https://aawsat.com/feed','https://aawsat.com'],
  ['dw','DW عربية','foreign','أجنبية','world','https://rss.dw.com/rdf/rss-ar-all','https://www.dw.com/ar'],
  ['bbcar','بي بي سي عربية','foreign','أجنبية','world','https://feeds.bbci.co.uk/arabic/rss.xml','https://www.bbc.com/arabic'],
  ['aljazeera','الجزيرة','arab','عربية','world','https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9','https://www.aljazeera.net'],
  ['france24','فرانس 24 عربية','foreign','أجنبية','world','https://www.france24.com/ar/rss','https://www.france24.com/ar'],
  ['anadolu','وكالة أناضول','foreign','أجنبية','world','https://www.aa.com.tr/ar/rss/default?cat=guncel','https://www.aa.com.tr/ar'],
  ['las','جامعة الدول العربية','official','إقليمي','world','https://www.leagueofarabstates.net/rss','https://www.leagueofarabstates.net']
];

const clean = s => String(s || '')
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'")
  .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
  .replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ').trim();

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

async function get(url, asText = true, ms = TIMEOUT) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const headers = asText ? {
      'user-agent': UA,
      'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'accept-language': 'ar,en-US;q=0.9,en;q=0.8',
      'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
      'sec-fetch-dest': 'document',
      'sec-fetch-mode': 'navigate',
      'sec-fetch-site': 'none',
      'sec-fetch-user': '?1',
      'upgrade-insecure-requests': '1'
    } : { 'user-agent': UA, 'accept': 'application/json' };
    const res = await fetch(url, { signal: c.signal, redirect: 'follow', headers });
    const body = await res.text();
    return { ok: res.ok, status: res.status, body, finalUrl: res.url };
  } catch (e) {
    return { ok: false, status: 0, body: '', error: String((e && e.message) || e).slice(0, 80) };
  } finally { clearTimeout(t); }
}

function parseFeed(xml) {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  return blocks.map(b => {
    const t = (b.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
    let l = (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1];
    const p = (b.match(/<(pubDate|dc:date|published|updated)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    const d = (b.match(/<(description|summary)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    const media = (b.match(/<media:content[^>]+url="([^"]+)"/i) || b.match(/<enclosure[^>]+url="([^"]+)"/i) || [])[1] || '';
    const title = clean(t), link = clean(l);
    if (!title || !/^https?:\/\//.test(link) || !p) return null;
    const ts = Date.parse(clean(p));
    return { title, link, ts: isFinite(ts) ? ts : 0, desc: clean(d).slice(0, 240), img: media || null };
  }).filter(Boolean);
}

const CATS = [
  ['اقتصاد', /اقتصاد|دولار|جنيه|بورصة|بنك|تضخم|ذهب|بترول|نفط|استثمار|أسعار|معيشة|تمويل|صادرات|واردات/],
  ['أمن', /أمن|شرطة|قضية|محاكمة|حكم|إرهاب|ارهاب|جريمة|قتل|اعتقال|نيابة|حبس|ضبط|مخدرات|سلاح/],
  ['خارجية', /خارجية|سفير|دولي|الأمم المتحدة|مجلس الأمن|اتفاق|قمة|غزة|السودان|سوريا|ليبيا|أمريكا|إسرائيل|تركيا|إيران|لبنان|اليمن|السعودية|الإمارات|قطر|أوروبا|الاتحاد الأوروبي/],
  ['سياسة', /سياسة|حكومة|رئيس|وزير|وزارة|برلمان|انتخابات|مجلس النواب|مجلس الوزراء|دستور|حزب|الحوار الوطني/],
  ['رياضة', /مباراة|الأهلي|الزمالك|منتخب|الدوري|كرة|لاعب|هدف|بطولة|أولمبياد/],
  ['فن', /فيلم|مسلسل|فنان|فنانة|حفل|أغنية|مهرجان|زواج|طلاق|ممثل|ممثلة|مسرح|دراما/],
  ['تكنولوجيا', /تطبيق|هاتف|ذكاء اصطناعي|إنترنت|انترنت|تقنية|منصة|شبكة|سيارة كهربائية/],
  ['صحة', /صحة|مرض|علاج|لقاح|مستشفى|دواء|وباء|فيروس/],
  ['منوعات', /طريقة|حيلة|وصفة|أبراج|صور|بالصور|فيديو|نصائح|تفسير|أسباب|علامات|يوم|أيام/]
];
const category = title => { for (const [name, re] of CATS) if (re.test(title)) return name; return 'أخرى'; };

function trimBody(txt) {
  let t = String(txt || '').replace(/\s*\n\s*/g, '\n').trim();
  if (t.length <= BODY_MAX) return t;
  const cut = t.slice(0, BODY_MAX);
  const stop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('؟'), cut.lastIndexOf('!'), cut.lastIndexOf('\n'));
  return (stop > BODY_MAX * 0.6 ? cut.slice(0, stop + 1) : cut).trim();
}

function extractArticle(html) {
  const out = { body: '', img: null, how: null };
  const m1 = html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
  if (m1) out.img = m1[1];
  const lds = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of lds) {
    try {
      const j = JSON.parse(m[1].trim());
      const arr = Array.isArray(j) ? j : (j['@graph'] || [j]);
      for (const o of arr) {
        if (o && typeof o.articleBody === 'string' && o.articleBody.length > 200) { out.body = clean(o.articleBody); out.how = 'ld+json'; }
        if (!out.img && o && o.image) out.img = typeof o.image === 'string' ? o.image : (o.image.url || (Array.isArray(o.image) ? o.image[0] : null));
      }
    } catch (e) {}
    if (out.body) break;
  }
  if (!out.body) {
    let h = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
    const art = (h.match(/<article[\s\S]*?<\/article>/i) || [])[0];
    const scope = art || h;
    const ps = [...scope.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m => clean(m[1])).filter(t => t.length > 60 && !/^(شارك|تابع|اقرأ أيضا|اقرأ أيضاً|موضوعات|الأكثر قراءة)/.test(t));
    if (ps.length) { out.body = ps.join('\n\n'); out.how = art ? 'article' : 'p'; }
  }
  if (!out.body) {
    const ogd = html.match(/property=["']og:description["'][^>]*content=["']([^"']{60,})/i) || html.match(/name=["']description["'][^>]*content=["']([^"']{60,})/i);
    if (ogd) { out.body = clean(ogd[1]); out.how = 'og'; }
  }
  out.body = trimBody(out.body);
  if (out.img && out.img.startsWith('//')) out.img = 'https:' + out.img;
  return out;
}

/* ---------- تحليل آلي: مزودون مجانيون بلا حساب، بمحاولات متدرجة ---------- */
const GROQ_KEY = process.env.GROQ_API_KEY || '';
const AI_PROVIDERS = [];
if (GROQ_KEY) AI_PROVIDERS.push({ id: 'groq', label: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-120b', auth: GROQ_KEY, json: true });
AI_PROVIDERS.push({ id: 'pollinations', label: 'Pollinations anonymous', url: 'https://text.pollinations.ai/openai', model: 'openai-fast' });
AI_PROVIDERS.push({ id: 'ovh', label: 'OVHcloud anonymous', url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model: 'Meta-Llama-3_3-70B-Instruct' });
const AI_BATCH = 18;
const AI_CALLS = 4;
const AI_GAP = 55000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function repairJson(t) {
  for (let cut = t.length; cut > 200; cut = t.lastIndexOf(',', cut - 1)) {
    if (cut <= 0) break;
    try { const j = JSON.parse(t.slice(0, cut) + '}]}'); if (j && Array.isArray(j.stories)) return j; } catch (e) {}
  }
  return null;
}
function firstJson(text) {
  if (!text) return null;
  let t = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0) return null;
  if (b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  return repairJson(t.slice(a));
}

async function aiCall(messages) {
  const attempts = [];
  for (const p of AI_PROVIDERS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const t0 = Date.now();
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), 90000);
      let status = 0, text = '';
      try {
        const hdrs = { 'content-type': 'application/json', accept: 'application/json' };
        if (p.auth) hdrs.authorization = 'Bearer ' + p.auth;
        const payload = { model: p.model, messages, temperature: 0.2, max_tokens: p.id === 'groq' ? 6000 : 2500 };
        if (p.id === 'groq') payload.reasoning_effort = 'low';
        const res = await fetch(p.url, { method: 'POST', signal: c.signal, headers: hdrs, body: JSON.stringify(payload) });
        status = res.status; text = await res.text();
      } catch (e) { text = String((e && e.message) || e); }
      finally { clearTimeout(timer); }
      const ms = Date.now() - t0;
      let content = null;
      try { const j = JSON.parse(text); content = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : null; } catch (e) {}
      const parsed = firstJson(content);
      attempts.push({ provider: p.id, model: p.model, attempt: attempt + 1, status, ms, ok: !!parsed, bodyHead: parsed ? null : String(text).slice(0, 200) });
      if (parsed) return { parsed, provider: p.id, model: p.model, latencyMs: ms, attempts };
      const retryable = !status || status === 429 || status === 402 || status >= 500 || (p.id === 'groq' && status === 400);
      if (!retryable || attempt === 1) break;
      let wait = 20000;
      if (status === 402 || status === 429) { const m = /retry after (\d+)/i.exec(text); if (m) wait = Math.min(70000, (Number(m[1]) + 5) * 1000); }
      attempts.push({ provider: p.id, backoffMs: wait });
      await sleep(wait);
    }
  }
  return { parsed: null, attempts };
}

const AI_SYS = 'أنت محرر أخبار عربي في غرفة أخبار. مهمتك تجميع العناوين التي تغطي الحدث نفسه في قصة واحدة. لا تخترع أي معلومة غير موجودة في العناوين. أعد JSON فقط بدون أي نص خارجه.';
function aiUser(items) {
  const lines = items.map((it, i) => (i + 1) + '. [' + it.srcName + '] ' + it.title).join('\n');
  return 'العناوين (' + items.length + ' عنوان من صحف ووكالات مختلفة):\n' + lines +
    '\n\nالمطلوب: جمّع العناوين التي تتحدث عن الحدث نفسه في قصة واحدة. لا تضع عنوانين عن حدثين مختلفين في قصة واحدة، ولا تترك عنواناً مهماً خارج القصص إن كان يستحق.\n' +
    'أعد JSON فقط بهذا الشكل:\n' +
    '{"stories":[{"story":"عنوان مختصر للحدث بالعربية الفصحى","sources":[1,4,9],"category":"سياسة|اقتصاد|أمن|خارجية|رياضة|فن|صحة|تكنولوجيا|أخرى","what":"جملة واحدة: ما الذي حدث","benefit":"جملة واحدة: من يستفيد ومن يخسر","next":"جملة واحدة: ما المتوقع بعد ذلك"}]}\n' +
    'قواعد: sources أرقام العناوين فقط. كل جملة قصيرة ومباشرة. لا تخترع أسماء أو أرقاماً أو نتائج غير موجودة في العناوين.\n' +
    'اجمع كل العناوين التي تخص الحدث نفسه في قصة واحدة، ولا تزد عن ' + Math.ceil(items.length / 3) + ' قصص لهذه الدفعة. كل عنوان يجب أن يظهر في قصة واحدة على الأقل: لا تترك أي عنوان بدون قصة، وأضفه إلى أقرب قصة في نفس الدفعة بدل تركه.';
}

/* ---------- التشغيل ---------- */
const sources = [];
let items = [];

await Promise.all(FEEDS.map(async ([id, name, cls, tag, stream, feed, site]) => {
  const rec = { id, name, cls, tag, stream, site, ok: false, http: 0, count: 0, bodyTried: 0, bodyOk: 0 };
  const r = await get(feed);
  rec.http = r.status;
  if (r.ok && /<rss|<rdf:RDF|<feed|<channel/i.test(r.body)) {
    const got = parseFeed(r.body).slice(0, PER_SOURCE);
    if (got.length) {
      rec.ok = true; rec.count = got.length;
      for (const it of got) items.push({ src: id, srcName: name, cls, tag, stream, ...it });
    } else rec.note = 'feed بلا عناصر';
  } else rec.note = r.ok ? 'ليس feed' : (r.error || 'http ' + r.status);
  sources.push(rec);
}));

/* ---------- دمج السكرابر: المواقع التي لا تعطي RSS ---------- */
/* scraper.mjs يكتب data/scraped.json قبل هذا الملف في نفس دورة العمل.
   المصدر الذي فشل في RSS ويوجد له سكرابر ناجح يُعلَّم ok ويأخذ عناصره،
   والمصدر الجديد كلياً (لا RSS عنده من الأصل) يُضاف إلى قائمة المصادر. */
let scrapeInfo = null;
try {
  scrapeInfo = JSON.parse(await readFile('data/scraped.json', 'utf8'));
} catch (e) { scrapeInfo = null; }

const scrapedOrder = new Map();
if (scrapeInfo && Array.isArray(scrapeInfo.sources)) {
  scrapeInfo.sources.forEach((sc, i) => scrapedOrder.set(sc.id, i));
  for (const sc of scrapeInfo.sources) {
    const rec = sources.find(x => x.id === sc.id);
    if (rec) {
      if (sc.ok) {
        rec.ok = true; rec.count = sc.count; rec.scraped = sc.route; rec.note = null;
        rec.bodyTried = rec.bodyTried || 0; rec.bodyOk = rec.bodyOk || 0;
      } else {
        const last = (sc.tried || []).slice(-1)[0];
        rec.note = (rec.note ? rec.note + ' · ' : '') + 'سكرابر: ' + (last ? (last.note || last.http || 'فشل') : 'فشل');
      }
    } else if (sc.ok) {
      sources.push({ id: sc.id, name: sc.name, cls: sc.cls, tag: sc.tag, stream: sc.stream, site: sc.site, ok: true, http: 0, count: sc.count, bodyTried: 0, bodyOk: 0, scraped: sc.route });
    }
  }
  const feedOk = new Set(sources.filter(x => x.ok && !x.scraped).map(x => x.id));
  const have = new Set(items.map(it => it.link));
  const perSrc = new Map();
  let added = 0;
  for (const it of (scrapeInfo.items || [])) {
    if (!it.link || !it.title || have.has(it.link)) continue;
    const src = sources.find(x => x.id === it.src);
    if (!src || !src.ok) continue;
    if (feedOk.has(it.src)) continue;
    const n = perSrc.get(it.src) || 0;
    if (n >= 10) continue;
    perSrc.set(it.src, n + 1);
    have.add(it.link);
    items.push({ src: it.src, srcName: it.name || it.srcName, cls: it.cls, tag: it.tag, stream: it.stream, title: it.title, link: it.link, ts: it.ts || 0, desc: it.desc || '', img: it.img || null, scraped: it.via || 'scrape' });
    added++;
  }
  console.log('scraper: +' + added + ' خبر من ' + sources.filter(x => x.scraped).length + ' مصدر مسكوب');
}

sources.sort((a, b) => {
  const ia = FEEDS.findIndex(f => f[0] === a.id);
  const ib = FEEDS.findIndex(f => f[0] === b.id);
  const ka = ia >= 0 ? ia : 100 + (scrapedOrder.get(a.id) ?? 0);
  const kb = ib >= 0 ? ib : 100 + (scrapedOrder.get(b.id) ?? 0);
  return ka - kb;
});

items.sort((a, b) => b.ts - a.ts);
items = items.map(it => ({ ...it, id: hash(it.link), cat: category(it.title) }));

/* فتح كل مقال واستخراج نصه */
let cursor = 0;
async function worker() {
  while (cursor < items.length) {
    const it = items[cursor++];
    const rec = sources.find(s => s.id === it.src);
    if (rec) rec.bodyTried++;
    const r = await get(it.link, true, 14000);
    if (!r.ok || !r.body) continue;
    const ex = extractArticle(r.body);
    if (ex.body && ex.body.length > 180) {
      it.body = ex.body; it.bodyChars = ex.body.length; it.extracted = true; it.how = ex.how;
      if (!it.img && ex.img) it.img = ex.img;
      if (rec) rec.bodyOk++;
    }
    if (it.img && it.img.startsWith('//')) it.img = 'https:' + it.img;
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

/* تحليل آلي: دفعات صغيرة، نداء واحد كل ~55 ثانية، وأقصى 4 نداءات في الدورة */
const AI_SKIP = new Set(['رياضة', 'فن', 'منوعات']);
const LIFESTYLE = /حيلة|طريقة|وصفة|أبراج|بالصور|فيديو|نصائح|تفسير|علامات|مشاهير|فنانة|زواج|طلاق|ديكور|مطبخ|رجيم|تخسيس/;
const aiPool = items
  .filter(it => !AI_SKIP.has(it.cat) && !LIFESTYLE.test(it.title))
  .sort((a, b) => (b.ts || 0) - (a.ts || 0));
const aiItems = aiPool.slice(0, AI_BATCH * AI_CALLS);
const notSent = aiPool.slice(AI_BATCH * AI_CALLS);

let prev = null;
try { prev = JSON.parse(await readFile('data/official.json', 'utf8')); } catch (e) {}

let stories = [], attempts = [], used = null, batches = 0, failedBatches = 0;

function absorb(parsed, batch) {
  for (const st of (Array.isArray(parsed.stories) ? parsed.stories : [])) {
    const text = String((st && st.story) || '').trim();
    const idxs = (Array.isArray(st && st.sources) ? st.sources : []).map(n => Number(n) - 1).filter(n => n >= 0 && n < batch.length);
    const its = idxs.map(n => batch[n]).filter(Boolean);
    if (!text || !its.length || !st.what || !st.benefit || !st.next) continue;
    stories.push({
      id: 'st' + stories.length,
      story: text.slice(0, 200),
      category: String(st.category || 'أخرى').slice(0, 20),
      what: String(st.what).slice(0, 300),
      benefit: String(st.benefit).slice(0, 300),
      next: String(st.next).slice(0, 300),
      itemIds: its.map(x => x.id),
      sources: [...new Set(its.map(x => x.srcName))],
      latest: Math.max(...its.map(x => x.ts || 0))
    });
  }
}

async function runBatch(batch, extraNote) {
  batches++;
  const user = aiUser(batch) + (extraNote ? '\n' + extraNote : '');
  const res = await aiCall([{ role: 'system', content: AI_SYS }, { role: 'user', content: user }]);
  attempts.push(...res.attempts);
  if (!res.parsed) { failedBatches++; return; }
  used = { provider: res.provider, model: res.model, latencyMs: res.latencyMs };
  absorb(res.parsed, batch);
}

const NO_AI = process.env.MASR_NO_AI === '1';
if (!NO_AI && aiItems.length >= 6) {
  for (let b = 0; b * AI_BATCH < aiItems.length; b++) {
    if (batches > 0) await sleep(AI_GAP);
    await runBatch(aiItems.slice(b * AI_BATCH, (b + 1) * AI_BATCH));
  }
  /* مرور ثانٍ على العناوين التي بقيت بلا قصة */
  let covNow = new Set(stories.flatMap(st => st.itemIds));
  let leftovers = aiItems.filter(it => !covNow.has(it.id));
  let extra = 0;
  while (leftovers.length >= 2 && extra < 2) {
    await sleep(AI_GAP);
    extra++;
    await runBatch(leftovers.slice(0, 12), 'ملاحظة: هذه عناوين لم تُدرج في قصة بعد. أنشئ لها قصصاً أو أضفها إلى قصص موجودة، ولا تترك أي عنوان بدون قصة.');
    covNow = new Set(stories.flatMap(st => st.itemIds));
    leftovers = aiItems.filter(it => !covNow.has(it.id));
  }
}

const seenT = new Set();
stories = stories.filter(st => { const k = st.story.replace(/\s+/g, ' ').slice(0, 60); if (seenT.has(k)) return false; seenT.add(k); return true; });

/* دمج القصص المفردة التي تخص حدثاً أكبر: نفس القسم + كلمتان مشتركتان على الأقل */
const toks = t => new Set(String(t || '').replace(/[^\u0600-\u06FF\s]/g, ' ').split(/\s+/).filter(w => w.length > 3));
const storyToks = st => toks(st.story + ' ' + (st.itemIds || []).map(id => (items.find(i => i.id === id) || {}).title || '').join(' '));
stories.sort((a, b) => (b.sources.length - a.sources.length) || (b.latest - a.latest));
const mergedStories = [];
for (const st of stories) {
  if (mergedStories.length) {
    const tk = storyToks(st);
    let best = null, bestScore = 0;
    for (const m of mergedStories) {
      if (m.category !== st.category) continue;
      let shared = 0; for (const w of storyToks(m)) if (tk.has(w)) shared++;
      if (shared > bestScore) { bestScore = shared; best = m; }
    }
    if (best && bestScore >= 2) {
      best.itemIds = [...new Set(best.itemIds.concat(st.itemIds))];
      best.sources = [...new Set(best.sources.concat(st.sources))];
      best.latest = Math.max(best.latest, st.latest);
      continue;
    }
  }
  mergedStories.push(st);
}
stories = mergedStories.map((st, i) => Object.assign({}, st, { id: 'st' + i }));

const covered = new Set(stories.flatMap(st => st.itemIds));
const skipped = [];
for (const it of aiItems) if (!covered.has(it.id)) skipped.push({ id: it.id, title: it.title.slice(0, 90), src: it.src, reason: 'لم تُجمع في قصة' });
for (const it of notSent) skipped.push({ id: it.id, title: it.title.slice(0, 90), src: it.src, reason: 'خارج حدود الدورة' });
const coverage = { pool: aiPool.length, sent: aiItems.length, covered: covered.size, skipped: skipped.length, batches, failedBatches };

let analysis;
if (stories.length) {
  analysis = { status: 'ok', provider: used.provider, model: used.model, latencyMs: used.latencyMs, at: new Date().toISOString(), stories: stories.slice(0, 40), attempts, batches, failedBatches, coverage, skipped: skipped.slice(0, 120) };
} else if (prev && prev.analysis && (prev.analysis.stories || []).length) {
  analysis = Object.assign({}, prev.analysis, { status: 'carried', carriedFrom: prev.generatedAt, attempts, batches, failedBatches, coverage, note: 'تعذر نداء الموديل في هذه الدورة، تُعرض قصص الدورة السابقة' });
} else {
  analysis = { status: 'unavailable', at: new Date().toISOString(), stories: [], attempts, batches, reason: 'لم يعد أي مزود JSON صالحاً' };
}

/* الموجز اليومي: أهم خمس قصص */
const brief = analysis.stories.slice()
  .sort((a, b) => (b.sources.length - a.sources.length) || (b.latest - a.latest))
  .slice(0, 5)
  .map(s => ({ story: s.story, line: s.what, category: s.category, sourceCount: s.sources.length, sources: s.sources, itemIds: s.itemIds, storyId: s.id }));

const payload = {
  generatedAt: new Date().toISOString(),
  counts: { items: items.length, sourcesOk: sources.filter(s => s.ok).length, extracted: items.filter(i => i.extracted).length, stories: (analysis.stories || []).length, analysed: (analysis.coverage || {}).covered || 0, skipped: (analysis.coverage || {}).skipped || 0 },
  sources,
  items,
  analysis,
  brief
};

await mkdir('data', { recursive: true });
await writeFile('data/official.json', JSON.stringify(payload));
console.log('items', items.length, 'extracted', payload.counts.extracted, 'analysis', analysis.status, analysis.provider || analysis.reason || '');
console.log(sources.map(s => s.id + ':' + (s.ok ? s.count + '/' + s.bodyOk : (s.note || s.http))).join(' '));
