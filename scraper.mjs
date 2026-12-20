/* مصر اليوم — تشغيل السكرابر: يكتب data/scraped.json
   node scraper.mjs            كل المصادر
   node scraper.mjs ahram mfa  مصادر محددة (للتشخيص) */

import { writeFile, mkdir } from 'node:fs/promises';
import { SOURCES } from './scraper/sources.mjs';
import { scrapeSource } from './scraper/engine.mjs';

const CONC = 5;
const only = process.argv.slice(2).filter(a => !a.startsWith('-'))
  .concat((process.env.SOURCES || '').split(/[\s,]+/).filter(Boolean));
const list = only.length ? SOURCES.filter(s => only.includes(s.id)) : SOURCES;

const t0 = Date.now();
const recs = [];
const items = [];
let cursor = 0;

async function worker() {
  while (cursor < list.length) {
    const src = list[cursor++];
    let out;
    try { out = await scrapeSource(src); }
    catch (e) { out = { rec: { id: src.id, name: src.name, cls: src.cls, tag: src.tag, stream: src.stream, site: src.site, ok: false, route: null, count: 0, tried: [{ route: 'all', ok: false, note: String((e && e.message) || e).slice(0, 90) }] }, items: [] }; }
    recs.push(out.rec);
    items.push(...out.items);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

/* لا تاريخ في المستقبل */
const nowMs = Date.now();
for (const it of items) if (it.ts && it.ts > nowMs) it.ts = nowMs;

/* ترتيب ثابت حسب ملف المصادر، وإزالة التكرار بالرابط */
const order = new Map(SOURCES.map((s, i) => [s.id, i]));
recs.sort((a, b) => order.get(a.id) - order.get(b.id));
const seen = new Set();
const uniq = [];
for (const it of items.sort((a, b) => (b.ts || 0) - (a.ts || 0))) {
  const key = it.link.replace(/[?#].*$/, '');
  if (seen.has(key)) continue;
  seen.add(key);
  uniq.push(it);
}

const payload = {
  generatedAt: new Date().toISOString(),
  tookMs: Date.now() - t0,
  counts: { sources: recs.length, ok: recs.filter(r => r.ok).length, items: uniq.length },
  sources: recs,
  items: uniq
};

await mkdir('data', { recursive: true });
await writeFile('data/scraped.json', JSON.stringify(payload, null, 1));

/* تقرير للتيرمنال / سجل GitHub Actions */
for (const r of recs) {
  const route = r.tried.map(t => `${t.route}:${t.ok ? t.count : (t.note || t.http || 'فشل')}`).join('  ');
  console.log(`${r.ok ? '✓' : '✗'} ${r.id.padEnd(12)} ${String(r.count).padStart(2)}  ${route}`);
}
const sample = uniq.slice(0, 6).map(it => `  · [${it.src}] ${it.title.slice(0, 70)} → ${it.link}`);
console.log(`\n${uniq.length} خبر من ${recs.filter(r => r.ok).length}/${recs.length} مصدر في ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(sample.join('\n'));
