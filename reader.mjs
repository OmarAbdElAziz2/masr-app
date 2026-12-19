import { writeFile, mkdir } from 'node:fs/promises';

/* مصر اليوم — خط الإنتاج: يجمع الأخبار، يفتح كل مقال ويستخرج نصه، ثم يحللها مرة واحدة بموديل مجاني بلا حساب. */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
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
    const res = await fetch(url, { signal: c.signal, redirect: 'follow', headers: { 'user-agent': UA, accept: asText ? 'application/rss+xml,application/xml,text/xml,text/html,*/*' : 'application/json' } });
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
    const title = clean(t), link = String(l || '').trim();
    if (!title || !link || !p) return null;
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
  out.body = trimBody(out.body);
  if (out.img && out.img.startsWith('//')) out.img = 'https:' + out.img;
  return out;
}

/* ---------- تحليل آلي: مزودون مجانيون بلا حساب، بمحاولات متدرجة ---------- */
const AI_PROVIDERS = [
  { id: 'ovh', label: 'OVHcloud anonymous', url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model: 'Meta-Llama-3_3-70B-Instruct' },
  { id: 'pollinations', label: 'Pollinations anonymous', url: 'https://text.pollinations.ai/openai', model: 'openai-fast' },
  { id: 'llm7', label: 'llm7.io anonymous', url: 'https://api.llm7.io/v1/chat/completions', model: 'Qwen3.8-Flash' }
];
const BACKOFF = [0, 10000, 25000];
const sleep = ms => new Promise(r => setTimeout(r, ms));

function firstJson(text) {
  if (!text) return null;
  let t = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

async function aiCall(messages) {
  const attempts = [];
  for (const p of AI_PROVIDERS) {
    for (let i = 0; i < BACKOFF.length; i++) {
      if (BACKOFF[i]) await sleep(BACKOFF[i]);
      const t0 = Date.now();
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), 70000);
      let status = 0, text = '';
      try {
        const res = await fetch(p.url, {
          method: 'POST', signal: c.signal,
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ model: p.model, messages, temperature: 0.2, max_tokens: 4000 })
        });
        status = res.status; text = await res.text();
      } catch (e) {
        text = String((e && e.message) || e);
      } finally { clearTimeout(timer); }
      const ms = Date.now() - t0;
      let content = null;
      try { const j = JSON.parse(text); content = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : (typeof j === 'string' ? j : null); } catch (e) {}
      const parsed = firstJson(content);
      attempts.push({ provider: p.id, model: p.model, n: i + 1, status, ms, ok: !!parsed });
      if (parsed) return { provider: p.id, model: p.model, latencyMs: ms, parsed, attempts, raw: String(content || '').slice(0, 2000) };
      const retryable = !status || status === 429 || status === 402 || status >= 500;
      if (status === 402) { const m = /retry after (\d+)/i.exec(text); if (m) await sleep(Math.min(60000, (Number(m[1]) + 3) * 1000)); }
      if (!retryable) break; // خطأ دائم عند هذا المزود: انتقل للتالي
    }
  }
  return { attempts, parsed: null };
}

const AI_SYS = 'أنت محرر أخبار عربي في غرفة أخبار. مهمتك تجميع العناوين التي تغطي الحدث نفسه في قصة واحدة. لا تخترع أي معلومة غير موجودة في العناوين. أعد JSON فقط بدون أي نص خارجه.';
function aiUser(items) {
  const lines = items.map((it, i) => (i + 1) + '. [' + it.srcName + '] ' + it.title).join('\n');
  return 'العناوين (' + items.length + ' عنوان من صحف ووكالات مختلفة):\n' + lines +
    '\n\nالمطلوب: جمّع العناوين التي تتحدث عن الحدث نفسه في قصة واحدة. لا تضع عنوانين عن حدثين مختلفين في قصة واحدة، ولا تترك عنواناً مهماً خارج القصص إن كان يستحق.\n' +
    'أعد JSON فقط بهذا الشكل:\n' +
    '{"stories":[{"story":"عنوان مختصر للحدث بالعربية الفصحى","sources":[1,4,9],"category":"سياسة|اقتصاد|أمن|خارجية|رياضة|فن|صحة|تكنولوجيا|أخرى","what":"جملة واحدة: ما الذي حدث","benefit":"جملة واحدة: من يستفيد ومن يخسر","next":"جملة واحدة: ما المتوقع بعد ذلك"}]}\n' +
    'قواعد: sources أرقام العناوين فقط. كل جملة قصيرة ومباشرة. لا تخترع أسماء أو أرقاماً أو نتائج غير موجودة في العناوين.';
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

sources.sort((a, b) => FEEDS.findIndex(f => f[0] === a.id) - FEEDS.findIndex(f => f[0] === b.id));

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

/* تحليل آلي: نداء واحد لكل دورة */
const AI_SKIP = new Set(['رياضة', 'فن', 'منوعات']);
const LIFESTYLE = /حيلة|طريقة|وصفة|أبراج|بالصور|صور |فيديو|نصائح|تفسير|أسباب|علامات|مشاهير|فنانة|زواج|طلاق|ديكور|مطبخ|رجيم|تخسيس/;
const aiItems = items
  .filter(it => !AI_SKIP.has(it.cat) && !LIFESTYLE.test(it.title))
  .slice(0, AI_INPUT_MAX);

let analysis = { status: 'unavailable', at: null, stories: [], attempts: [], reason: null };
if (aiItems.length >= 8) {
  const res = await aiCall([{ role: 'system', content: AI_SYS }, { role: 'user', content: aiUser(aiItems) }]);
  const rawStories = res.parsed && Array.isArray(res.parsed.stories) ? res.parsed.stories : [];
  const stories = rawStories.map((s, idx) => {
    const idxs = (Array.isArray(s.sources) ? s.sources : []).map(n => Number(n) - 1).filter(n => n >= 0 && n < aiItems.length);
    const its = idxs.map(n => aiItems[n]).filter(Boolean);
    if (!its.length || !s.story) return null;
    return {
      id: 'st' + idx,
      story: String(s.story).slice(0, 200),
      category: String(s.category || 'أخرى').slice(0, 20),
      what: String(s.what || '').slice(0, 300),
      benefit: String(s.benefit || '').slice(0, 300),
      next: String(s.next || '').slice(0, 300),
      itemIds: its.map(x => x.id),
      sources: [...new Set(its.map(x => x.srcName))],
      latest: Math.max(...its.map(x => x.ts || 0))
    };
  }).filter(Boolean);
  if (stories.length) {
    analysis = { status: 'ok', provider: res.provider, model: res.model, latencyMs: res.latencyMs, at: new Date().toISOString(), attempts: res.attempts, stories, raw: res.raw };
  } else {
    analysis = { status: 'unavailable', at: new Date().toISOString(), stories: [], attempts: res.attempts, reason: 'لم يعد الموديل JSON صالحاً' };
  }
} else {
  analysis.reason = 'لا توجد عناوين كافية للتحليل';
}

/* الموجز اليومي: أهم خمس قصص */
const brief = analysis.stories.slice()
  .sort((a, b) => (b.sources.length - a.sources.length) || (b.latest - a.latest))
  .slice(0, 5)
  .map(s => ({ story: s.story, line: s.what, category: s.category, sourceCount: s.sources.length, sources: s.sources, itemIds: s.itemIds, storyId: s.id }));

const payload = {
  generatedAt: new Date().toISOString(),
  counts: { items: items.length, sourcesOk: sources.filter(s => s.ok).length, extracted: items.filter(i => i.extracted).length },
  sources,
  items,
  analysis,
  brief
};

await mkdir('data', { recursive: true });
await writeFile('data/official.json', JSON.stringify(payload));
console.log('items', items.length, 'extracted', payload.counts.extracted, 'analysis', analysis.status, analysis.provider || analysis.reason || '');
console.log(sources.map(s => s.id + ':' + (s.ok ? s.count + '/' + s.bodyOk : (s.note || s.http))).join(' '));
