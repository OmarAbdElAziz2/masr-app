/* مصر اليوم — واجهة الأخبار الحية (Vercel serverless، Node 20)
   GET /api/feed                  كل المصادر
   GET /api/feed?sources=a,b,c    مصادر محددة
   GET /api/feed?list=1           خريطة المصادر (id, name, feed, cors)

   الفكرة: الموقع ستاتيك على GitHub Pages ولا يستطيع قراءة معظم الـfeeds بسبب CORS،
   فهذه الدالة تجلب على السيرفر وترجع JSON صغيراً. تعمل عند الطلب، بلا كرون. */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SOURCES = [
  { id: 'masryalyoum', name: 'المصري اليوم', cls: 'indep', tag: 'مصرية خاصة', site: 'https://www.almasryalyoum.com', feed: 'https://www.almasryalyoum.com/rss/rssfeed', cors: true },
  { id: 'youm7', name: 'اليوم السابع', cls: 'indep', tag: 'مصرية خاصة', site: 'https://www.youm7.com', feed: 'https://www.youm7.com/rss/SectionRss?SectionID=65', cors: false },
  { id: 'madamasr', name: 'مدى مصر', cls: 'indep', tag: 'مصرية مستقلة', site: 'https://www.madamasr.com', feed: 'https://www.madamasr.com/feed/', cors: false },
  { id: 'shorouk', name: 'الشروق', cls: 'indep', tag: 'مصرية مستقلة', site: 'https://www.shorouknews.com', feed: 'https://www.shorouknews.com/rss', cors: false },
  { id: 'ahram', name: 'الأهرام', cls: 'semi', tag: 'شبه رسمية', site: 'https://www.ahram.org.eg', feed: 'https://www.ahram.org.eg/rss.aspx', cors: false },
  { id: 'sis', name: 'هيئة الاستعلامات', cls: 'state', tag: 'حكومية', site: 'https://www.sis.gov.eg', feed: 'https://www.sis.gov.eg/rss/news.xml', cors: false },
  { id: 'mfa', name: 'وزارة الخارجية', cls: 'state', tag: 'حكومية', site: 'https://www.mfa.gov.eg', feed: 'https://www.mfa.gov.eg/rss', cors: false },
  { id: 'cnnar', name: 'CNN بالعربية', cls: 'foreign', tag: 'أجنبية', site: 'https://arabic.cnn.com', feed: 'https://arabic.cnn.com/api/v1/rss/rss.xml', cors: true },
  { id: 'skyar', name: 'سكاي نيوز عربية', cls: 'arab', tag: 'عربية', site: 'https://www.skynewsarabia.com', feed: 'https://www.skynewsarabia.com/rss', cors: true },
  { id: 'aawsat', name: 'الشرق الأوسط', cls: 'arab', tag: 'عربية', site: 'https://aawsat.com', feed: 'https://aawsat.com/feed', cors: true },
  { id: 'dw', name: 'DW عربية', cls: 'foreign', tag: 'أجنبية', site: 'https://www.dw.com/ar', feed: 'https://rss.dw.com/rdf/rss-ar-all', cors: true },
  { id: 'bbcar', name: 'بي بي سي عربية', cls: 'foreign', tag: 'أجنبية', site: 'https://www.bbc.com/arabic', feed: 'https://feeds.bbci.co.uk/arabic/rss.xml', cors: false },
  { id: 'aljazeera', name: 'الجزيرة', cls: 'arab', tag: 'عربية', site: 'https://www.aljazeera.net', feed: 'https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9', cors: false },
  { id: 'france24', name: 'فرانس 24 عربية', cls: 'foreign', tag: 'أجنبية', site: 'https://www.france24.com/ar', feed: 'https://www.france24.com/ar/rss', cors: false },
  { id: 'anadolu', name: 'وكالة أناضول', cls: 'foreign', tag: 'أجنبية', site: 'https://www.aa.com.tr/ar', feed: 'https://www.aa.com.tr/ar/rss/default?cat=guncel', cors: false },
  { id: 'las', name: 'جامعة الدول العربية', cls: 'official', tag: 'إقليمي', site: 'https://www.leagueofarabstates.net', feed: 'https://www.leagueofarabstates.net/rss', cors: false }
];

const clean = s => String(s == null ? '' : s)
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'")
  .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
  .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const CATS = [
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
const category = t => { for (const [n, re] of CATS) if (re.test(t || '')) return n; return 'أخرى'; };

function parseFeed(xml) {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  const out = [];
  for (const b of blocks) {
    const t = (b.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
    const l = (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1];
    const p = (b.match(/<(pubDate|dc:date|published|updated)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    const d = (b.match(/<(description|summary)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    const media = (b.match(/<media:content[^>]+url="([^"]+)"/i) || b.match(/<enclosure[^>]+url="([^"]+)"/i) || [])[1] || '';
    const title = clean(t), link = clean(l);
    if (!title || !/^https?:\/\//.test(link)) continue;
    const ts = Date.parse(clean(p));
    out.push({ title, link, ts: isFinite(ts) ? ts : Date.now(), desc: clean(d).slice(0, 240), img: media || null, cat: category(title) });
  }
  return out;
}

async function one(src) {
  const rec = { id: src.id, name: src.name, ok: false, http: 0, items: [] };
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 6500);
  try {
    const r = await fetch(src.feed, {
      signal: c.signal, redirect: 'follow',
      headers: { 'user-agent': UA, accept: 'application/rss+xml,application/xml,text/xml,*/*', 'accept-language': 'ar,en;q=0.8' }
    });
    rec.http = r.status;
    const text = await r.text();
    if (!r.ok) { rec.note = 'http ' + r.status; return rec; }
    if (!/<rss|<rdf:RDF|<feed|<channel/i.test(text)) { rec.note = 'ليس feed'; return rec; }
    rec.items = parseFeed(text).slice(0, 10);
    rec.ok = rec.items.length > 0;
    if (!rec.ok) rec.note = 'feed بلا عناصر';
  } catch (e) {
    rec.note = String((e && e.message) || e).slice(0, 60);
  } finally { clearTimeout(t); }
  return rec;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const url = new URL(req.url, 'https://x');
  if (url.searchParams.get('list')) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json({ sources: SOURCES.map(s => ({ id: s.id, name: s.name, feed: s.feed, site: s.site, cors: !!s.cors })) });
  }

  const only = (url.searchParams.get('sources') || '').split(',').map(s => s.trim()).filter(Boolean);
  const list = only.length ? SOURCES.filter(s => only.includes(s.id)) : SOURCES;
  const results = await Promise.all(list.map(one));
  res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=90');
  return res.status(200).json({ at: new Date().toISOString(), sources: results });
}
