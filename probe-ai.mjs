import { writeFile, mkdir } from 'node:fs/promises';

const out = { startedAt: new Date().toISOString(), node: process.version, region: process.env.RUNNER_REGION || null, providers: [], winner: null, rateTest: null };

const HEADLINES = [
  'محاكمة 50 متهمًا بالانضمام لجماعة إرهابية بالتجمع الخامس اليوم',
  'وزير الخارجية يبحث مع نظيره القبرصي ترسيم الحدود البحرية',
  'ارتفاع أسعار الذهب في مصر اليوم الجمعة',
  'مجلس الأمن يعقد جلسة طارئة بشأن التطورات في غزة',
  'البنك المركزي يثبت أسعار الفائدة في اجتماعه الأخير'
];

const SYS = 'أنت محرر أخبار عربي. مهمتك تجميع العناوين التي تتحدث عن الحدث نفسه. أعد JSON فقط بدون أي نص خارجه.';
const USER = 'العناوين:\n' + HEADLINES.map((h, i) => (i + 1) + '. ' + h).join('\n') +
  '\n\nأعد JSON فقط بالشكل التالي: {"stories":[{"story":"عنوان مختصر للحدث","sources":["رقم العنوان"],"category":"سياسة|اقتصاد|أمن|خارجية|أخرى","what":"جملة واحدة عما حدث","benefit":"جملة واحدة من يستفيد ومن يخسر","next":"جملة واحدة ما المتوقع بعد ذلك"}]}';

function pick(body) {
  if (!body) return null;
  try {
    const j = JSON.parse(body);
    const ch = j.choices && j.choices[0];
    if (ch && ch.message && typeof ch.message.content === 'string') return ch.message.content;
    if (ch && typeof ch.text === 'string') return ch.text;
    if (typeof j === 'string') return j;
    return JSON.stringify(j).slice(0, 400);
  } catch (e) { return null; }
}

async function post(url, body, headers = {}, timeoutMs = 60000) {
  const t0 = Date.now();
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', signal: c.signal, headers: Object.assign({ 'content-type': 'application/json', accept: 'application/json' }, headers), body: JSON.stringify(body) });
    const text = await res.text();
    clearTimeout(timer);
    return { status: res.status, ms: Date.now() - t0, retryAfter: res.headers.get('retry-after') || null, ratelimit: res.headers.get('x-ratelimit-remaining') || res.headers.get('ratelimit-remaining') || null, body: text.slice(0, 1500), ok: res.ok };
  } catch (e) {
    clearTimeout(timer);
    return { status: 0, ms: Date.now() - t0, error: String((e && e.message) || e).slice(0, 200), ok: false };
  }
}

const PROVIDERS = [
  {
    id: 'ovh', label: 'OVHcloud anonymous (kepler)',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    body: () => ({ model: 'Meta-Llama-3_3-70B-Instruct', messages: [{ role: 'system', content: SYS }, { role: 'user', content: USER }], temperature: 0.2, max_tokens: 900 })
  },
  {
    id: 'llm7', label: 'llm7.io anonymous',
    url: 'https://api.llm7.io/v1/chat/completions',
    body: () => ({ model: 'gpt-4o-mini', messages: [{ role: 'system', content: SYS }, { role: 'user', content: USER }], temperature: 0.2, max_tokens: 900 })
  },
  {
    id: 'pollinations', label: 'Pollinations openai-compatible',
    url: 'https://text.pollinations.ai/openai',
    body: () => ({ model: 'openai', messages: [{ role: 'system', content: SYS }, { role: 'user', content: USER }], temperature: 0.2 })
  }
];

const BACKOFF = [0, 8000, 20000, 40000];
const sleep = ms => new Promise(r => setTimeout(r, ms));

for (const p of PROVIDERS) {
  const rec = { id: p.id, label: p.label, url: p.url, attempts: [], answered: false, content: null, firstAnswerMs: null };
  for (let i = 0; i < BACKOFF.length; i++) {
    if (BACKOFF[i]) await sleep(BACKOFF[i]);
    const a = await post(p.url, p.body());
    const content = a.ok ? pick(a.body) : null;
    rec.attempts.push({ n: i + 1, status: a.status, ms: a.ms, retryAfter: a.retryAfter, ratelimitRemaining: a.ratelimit, error: a.error || null, bodyHead: a.body ? a.body.slice(0, 300) : null, parsed: !!content });
    if (a.ok && content) { rec.answered = true; rec.content = content; rec.firstAnswerMs = a.ms; break; }
  }
  out.providers.push(rec);
  if (rec.answered) { out.winner = p.id; break; }
}

if (out.winner) {
  const p = PROVIDERS.find(x => x.id === out.winner);
  const seq = [];
  for (let i = 0; i < 4; i++) {
    const a = await post(p.url, p.body());
    seq.push({ n: i + 1, status: a.status, ms: a.ms, retryAfter: a.retryAfter, ok: a.ok });
    if (a.status === 429) break;
    await sleep(3000);
  }
  out.rateTest = { provider: out.winner, calls: seq, note: 'back-to-back calls 3s apart, stops at first 429' };
}

await mkdir('data', { recursive: true });
await writeFile('data/ai-probe.json', JSON.stringify(out, null, 1));
console.log('winner:', out.winner);
for (const p of out.providers) console.log(p.id, 'answered=' + p.answered, p.attempts.map(a => a.status + '@' + a.ms + 'ms').join(' '));
if (out.rateTest) console.log('rate:', out.rateTest.calls.map(c => c.status).join(','));
