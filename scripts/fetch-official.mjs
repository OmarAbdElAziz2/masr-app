import { writeFile, mkdir } from 'node:fs/promises';
const S = [
  ['ahram','الأهرام','https://www.ahram.org.eg','egy','semi','https://www.ahram.org.eg/rss.aspx'],
  ['ahramen','Ahram Online','https://english.ahram.org.eg','egy','semi','https://english.ahram.org.eg/rss.aspx'],
  ['sis','هيئة الاستعلامات','https://www.sis.gov.eg','egy','state','https://www.sis.gov.eg/rss/news.xml'],
  ['mfa','وزارة الخارجية','https://www.mfa.gov.eg','egy','state','https://www.mfa.gov.eg/rss'],
  ['las','جامعة الدول العربية','https://www.leagueofarabstates.net','regional','official','https://www.leagueofarabstates.net/rss']
];
const UA = 'Mozilla/5.0 (compatible; masr-official/1.0)';
const clean = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function parse(xml, n = 12) {
  const b = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  const out = [];
  for (const x of b.slice(0, n)) {
    const t = (x.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
    let l = (x.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || (x.match(/<link[^>]*href="([^"]+)"/i) || [])[1];
    const p = (x.match(/<(pubDate|dc:date|published|updated)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || '';
    if (t && l) out.push({ title: clean(t), link: String(l).trim(), pub: clean(p) });
  }
  return out;
}
const sources = [], items = [];
for (const [id, name, site, tier, cls, url] of S) {
  const r = { id, name, site, tier, cls, ok: false, http: 0, count: 0 };
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 20000);
    const res = await fetch(url, { signal: c.signal, headers: { 'user-agent': UA, accept: 'application/rss+xml,application/xml,text/xml,*/*' } });
    clearTimeout(t); r.http = res.status;
    const text = await res.text();
    if (res.ok && /<rss|<rdf:RDF|<feed/i.test(text)) {
      const got = parse(text);
      r.ok = got.length > 0; r.count = got.length;
      for (const it of got) items.push({ src: id, ...it });
    } else r.note = res.ok ? 'not a feed' : 'http ' + res.status;
  } catch (e) { r.note = String(e && e.message || e).slice(0, 80); }
  sources.push(r);
}
await mkdir('data', { recursive: true });
await writeFile('data/official.json', JSON.stringify({ generatedAt: new Date().toISOString(), sources, items }, null, 1));
console.log(sources.map(s => s.id + ':' + (s.ok ? s.count : (s.note || s.http))).join(' '));
