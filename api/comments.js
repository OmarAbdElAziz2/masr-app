/* مصر اليوم — واجهة التعليقات (Vercel serverless، Node 20)
   الموقع ستاتيك ولا يتصل بمونجو أبداً: هذا الملف وحده يعرف سلسلة الاتصال، من متغير بيئة.

   GET  /api/comments?slug=xxxx   آخر التعليقات على خبر
   POST /api/comments             {slug, name, body, hp}
   GET  /api/comments             بلا slug = فحص صحة: يثبت أن المسار موجود وأن الإعداد مكتمل

   الحدود: عدّادات ذرية في مونجو (تحديث مستند واحد بـ $inc)، لا عدّ ثم إدخال.
   العنوان: x-real-ip من فيرسل، وإلا آخر عنوان في x-forwarded-for (الذي يضيفه أقرب وكيل). */

import { MongoClient } from 'mongodb';

const URI = process.env.MONGODB_URI || '';
const DBNAME = process.env.MONGODB_DB || 'masr_comments';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://omarabdelaziz2.github.io')
  .split(',').map(s => s.trim()).filter(Boolean);
const MAX_BODY = 1200, MAX_NAME = 40;
const PER_MIN = 4, PER_DAY = 40;
const SLUG = /^[a-z0-9]{4,16}$/;

let cached = null;
function db() {
  if (!URI) return null;
  if (!cached) {
    const client = new MongoClient(URI, { maxPoolSize: 4, serverSelectionTimeoutMS: 8000 });
    cached = client.connect().then(c => c.db(DBNAME)).catch(e => { cached = null; throw e; });
  }
  return cached;
}

function cors(req, res) {
  const origin = req.headers.origin || '';
  const ok = ORIGINS.includes(origin);
  res.setHeader('Access-Control-Allow-Origin', ok ? origin : ORIGINS[0] || 'null');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Max-Age', '86400');
  return ok;
}

const clean = (s, max) => String(s == null ? '' : s)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

/* العنوان الحقيقي: فيرسل يضع x-real-ip. لا نثق بأول عنصر في x-forwarded-for لأنه يكتبه العميل. */
function clientIp(req) {
  const real = String(req.headers['x-real-ip'] || '').trim();
  if (real) return real;
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1] : String((req.socket && req.socket.remoteAddress) || '');
}
const hashIp = ip => {
  let h = 5381;
  for (let i = 0; i < ip.length; i++) h = ((h * 33) ^ ip.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

/* حد ذري: مستند واحد لكل (نوع، مفتاح، نافذة) و$inc يرجع القيمة بعد الزيادة.
   لو النتيجة أكبر من الحد نرفض. لا يوجد فاصل زمني بين القراءة والكتابة. */
async function takeToken(rate, kind, key, windowSec, limit) {
  const now = Date.now();
  const bucket = Math.floor(now / (windowSec * 1000));
  const id = kind + ':' + key + ':' + bucket;
  const r = await rate.findOneAndUpdate(
    { _id: id },
    { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowSec * 1000) } },
    { upsert: true, returnDocument: 'after' }
  );
  const doc = r && (r.value || r);
  const n = doc && typeof doc.n === 'number' ? doc.n : 1;
  return n <= limit;
}

export default async function handler(req, res) {
  const allowed = cors(req, res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!allowed) return res.status(403).json({ error: 'origin' });

  /* فحص صحة قبل أي سر: يثبت أن المسار موجود. */
  if (req.method === 'GET' && !req.query.slug) {
    return res.status(200).json({ ok: true, route: '/api/comments', configured: !!URI, db: DBNAME });
  }
  if (!URI) return res.status(503).json({ error: 'not_configured' });

  let d;
  try { d = await db(); } catch (e) { return res.status(500).json({ error: 'db' }); }
  const comments = d.collection('comments');
  const rate = d.collection('rate');

  try {
    if (req.method === 'GET') {
      const slug = String(req.query.slug || '').toLowerCase();
      if (!SLUG.test(slug)) return res.status(400).json({ error: 'slug' });
      const rows = await comments.find({ slug, hidden: { $ne: true } })
        .sort({ createdAt: -1 }).limit(50)
        .project({ _id: 0, name: 1, body: 1, createdAt: 1 }).toArray();
      return res.status(200).json({ count: rows.length, comments: rows });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

    let p = req.body;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = {}; } }
    p = p || {};
    if (p.hp) return res.status(200).json({ ok: true });          /* فخ البوتات: نجاح بلا تخزين */

    const slug = String(p.slug || '').toLowerCase();
    const name = clean(p.name, MAX_NAME) || 'زائر';
    const body = clean(p.body, MAX_BODY);
    if (!SLUG.test(slug)) return res.status(400).json({ error: 'slug' });
    if (body.length < 2) return res.status(400).json({ error: 'short' });

    const iph = hashIp(clientIp(req));
    if (!(await takeToken(rate, 'm', iph, 60, PER_MIN))) return res.status(429).json({ error: 'rate' });
    if (!(await takeToken(rate, 'd', iph, 86400, PER_DAY))) return res.status(429).json({ error: 'daily' });

    const doc = { slug, name, body, createdAt: new Date(), iph, ua: clean(req.headers['user-agent'], 120), hidden: false };
    await comments.insertOne(doc);
    return res.status(201).json({ ok: true, comment: { name: doc.name, body: doc.body, createdAt: doc.createdAt } });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
}
