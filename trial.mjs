import { readFile, writeFile, mkdir } from 'node:fs/promises';
const TOKEN = process.env.GITHUB_TOKEN;
const BASE = 'https://models.github.ai';
const out = { startedAt: new Date().toISOString(), steps: [] };

// 1) كتالوج النماذج — للتأكد من المعرّف فقط
let catalogIds = [];
try {
  const r = await fetch(BASE + '/catalog/models', { headers: { Authorization: 'Bearer ' + TOKEN, Accept: 'application/json', 'X-GitHub-Api-Version': '2022-11-28' } });
  const txt = await r.text();
  out.catalog = { status: r.status };
  if (r.ok) {
    const j = JSON.parse(txt);
    const arr = Array.isArray(j) ? j : (j.models || j.data || []);
    catalogIds = arr.map(m => m.id || m.name).filter(Boolean);
    out.catalog.count = catalogIds.length;
    out.catalog.sample = catalogIds.filter(id => /^(openai|meta|mistral|cohere|deepseek)\//.test(id)).slice(0, 40);
  } else out.catalog.body = txt.slice(0, 400);
} catch (e) { out.catalog = { error: String(e) }; }

const prefer = ['openai/gpt-4o-mini', 'openai/gpt-4.1-mini', 'openai/gpt-4o', 'meta/Llama-3.3-70B-Instruct', 'mistral-ai/Mistral-Small-2503'];
const model = prefer.find(m => catalogIds.includes(m)) || catalogIds.find(id => id.startsWith('openai/')) || 'openai/gpt-4o-mini';
out.model = model;
out.modelFoundInCatalog = catalogIds.includes(model);

// 2) عشرون مادة من بيانات الموقع، مع استثناء مواد الحياة اليومية والخدمات
const data = JSON.parse(await readFile('data/official.json', 'utf8'));
const skip = ['برج', 'أبراج', 'حظك', 'وصفات', 'طريقة عمل', 'مطبخ', 'تردد', 'بالصور', 'فيديو', 'كليب', 'أسعار اليوم', 'سعر اليوم', 'مواعيد', 'نتيجة', 'توقعات الأبراج', 'بالفيديو'];
const nameOf = id => (data.sources.find(s => s.id === id) || {}).name || id;
const picked = data.items
  .filter(it => it.title && !skip.some(w => it.title.includes(w)))
  .slice(0, 20)
  .map(it => ({ src: nameOf(it.src), title: it.title, pub: it.pub }));
out.picked = picked.length;
out.pickedSample = picked.slice(0, 3);

const list = picked.map((it, i) => (i + 1) + ') [' + it.src + '] ' + it.title).join('\n');
const system = 'أنت محرر أخبار عربي. مهمتك تجميع العناوين التي تتحدث عن الحدث نفسه في قصة واحدة. أعد JSON فقط بلا أي نص آخر.';
const user = `هذه ${picked.length} عنوانًا من صحف مختلفة:\n\n${list}\n\n` +
  'اجمع العناوين التي تغطي الحدث نفسه في قصة واحدة. أعد كائن JSON بالشكل التالي فقط:\n' +
  '{"stories":[{"story":"عنوان القصة","sources":["اسم المصدر"],"category":"سياسة|اقتصاد|أمن|خارجية|مجتمع|رياضة|أخرى","what_happened":"جملة واحدة","who_benefits_who_loses":"جملة واحدة","what_next":"جملة واحدة"}]}\n' +
  'شروط: بالعربية الفصحى المبسطة. جملة واحدة لكل حقل. لا تضف أي معلومة غير موجودة في العناوين. إن لم يتكرر حدث بين عنوانين، اجعله قصة مستقلة بمصدر واحد. لا تشرح ولا تكتب شيئًا خارج JSON.';

const t0 = Date.now();
let res, body = '';
try {
  res = await fetch(BASE + '/inference/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json', Accept: 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.2, max_tokens: 3000, response_format: { type: 'json_object' } })
  });
  body = await res.text();
  out.status = res.status;
} catch (e) { out.fetchError = String(e); }
out.durationMs = Date.now() - t0;
out.rawBody = body.slice(0, 12000);

if (res && res.ok) {
  try {
    const j = JSON.parse(body);
    out.content = j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : null;
    out.usage = j.usage || null;
    try { out.parsed = JSON.parse(out.content); out.parsedOk = true; } catch (e) { out.parsedOk = false; out.parseError = String(e).slice(0, 200); }
  } catch (e) { out.bodyParseError = String(e).slice(0, 200); }
}

await mkdir('data', { recursive: true });
await writeFile('data/models-trial.json', JSON.stringify(out, null, 1));
console.log('model', out.model, 'status', out.status, 'ms', out.durationMs, 'parsedOk', out.parsedOk);
