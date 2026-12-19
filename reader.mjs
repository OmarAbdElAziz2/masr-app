import { writeFile, mkdir } from 'node:fs/promises';
const F = `masryalyoum|المصري اليوم|egy|indep|مصرية خاصة|https://www.almasryalyoum.com/rss/rssfeed
youm7|اليوم السابع|egy|indep|مصرية خاصة|https://www.youm7.com/rss/SectionRss?SectionID=65
madamasr|مدى مصر|egy|indep|مصرية مستقلة|https://www.madamasr.com/feed/
shorouk|الشروق|egy|indep|مصرية مستقلة|https://www.shorouknews.com/rss
ahram|الأهرام|egy|semi|شبه رسمية|https://www.ahram.org.eg/rss.aspx
sis|هيئة الاستعلامات|egy|state|حكومية|https://www.sis.gov.eg/rss/news.xml
mfa|وزارة الخارجية|egy|state|حكومية|https://www.mfa.gov.eg/rss
cnnar|CNN بالعربية|arab|foreign|أجنبية|https://arabic.cnn.com/api/v1/rss/rss.xml
skyar|سكاي نيوز عربية|arab|arab|عربية|https://www.skynewsarabia.com/rss
aawsat|الشرق الأوسط|arab|arab|عربية|https://aawsat.com/feed
dw|DW عربية|arab|foreign|أجنبية|https://rss.dw.com/rdf/rss-ar-all
bbcar|بي بي سي عربية|arab|foreign|أجنبية|https://feeds.bbci.co.uk/arabic/rss.xml
aljazeera|الجزيرة|arab|arab|عربية|https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9
france24|فرانس 24 عربية|arab|foreign|أجنبية|https://www.france24.com/ar/rss
anadolu|وكالة أناضول|arab|foreign|أجنبية|https://www.aa.com.tr/ar/rss/default?cat=guncel
las|جامعة الدول العربية|arab|official|إقليمي|https://www.leagueofarabstates.net/rss`.split('\n').map(l => l.split('|'));
const UA = 'Mozilla/5.0 (compatible; masr-reader/1.0)';
const clean = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const parse = (x, n = 10) => (x.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || []).slice(0, n).map(b => {
  const t = (b.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const l = (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1];
  const p = (b.match(/<(pubDate|dc:date|published|updated)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
  return t && l ? { title: clean(t), link: String(l).trim(), pub: clean(p) } : null;
}).filter(o => o && o.pub);
const sources = [], items = [];
for (const [id, name, tier, cls, tag, url] of F) {
  const r = { id, name, tier, cls, tag, ok: false, http: 0, count: 0 };
  try {
    const c = new AbortController(), timer = setTimeout(() => c.abort(), 20000);
    const res = await fetch(url, { signal: c.signal, redirect: 'follow', headers: { 'user-agent': UA, accept: 'application/rss+xml,application/xml,text/xml,*/*' } });
    clearTimeout(timer);
    r.http = res.status;
    const text = await res.text();
    if (res.ok && /<rss|<rdf:RDF|<feed/i.test(text)) {
      const got = parse(text);
      r.ok = got.length > 0; r.count = got.length;
      for (const it of got) items.push({ src: id, ...it });
    } else r.note = res.ok ? 'not a feed' : 'http ' + res.status;
  } catch (e) { r.note = String((e && e.message) || e).slice(0, 70); }
  sources.push(r);
}
await mkdir('data', { recursive: true });
await writeFile('data/official.json', JSON.stringify({ generatedAt: new Date().toISOString(), sources, items }, null, 1));
console.log(sources.map(s => s.id + ':' + (s.ok ? s.count : (s.note || s.http))).join(' '));
