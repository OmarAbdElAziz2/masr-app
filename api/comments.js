/* مصر اليوم — واجهة التعليقات (Vercel serverless)
   الموقع ستاتيك ولا يتصل بمونجو أبداً: هذا الملف وحده يعرف سلسلة الاتصال، من متغير بيئة.
   GET  /api/comments?slug=xxxx      آخر التعليقات على خبر
   POST /api/comments                {slug, name, body, hp}  (hp = فخ للبوتات، يجب أن يبقى فارغاً) */

import { MongoClient } from 'mongodb';

const URI = process.env.MONGODB_URI || '';
const DBNAME = process.env.MONGODB_DB || 'masr_comments';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://omarabdelaziz2.github.io').split(',').map(s => s.trim()).filter(Boolean);
const MAX_BODY = 1200, MAX_NAME = 40, MAX_PER_MIN = 4, MAX_PER_DAY = 40;

let clientPromise = null;
function db() {
  if (!URI) throw new Error('MONGODB_URI missing');
  if (!clientPromise) {
    const c = new MongoClient(URI, { maxPoolSize: 4, serverSelectionTimeoutMS: 8000 });
    clientPromise = c.connect().then(cl => cl.db(DBNAME));
  }
  return clientPromise;
}

function cors(req, res) {
  const origin = req.headers.origin || '';
  const ok = ORIGINS.includes(origin) || ORIGINS.includes('*');
  res.setHeader('Access-Control-Allow-Origin', ok ? origin : ORIGINS[0] || '');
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

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ipOf = req => String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket?.remoteAddress || '').trim();
const hashIp = ip => {
  let h = 5381;
  for (let i = 0; i < ip.length; i++) h = ((h * 33) ^ ip.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
const SLUG = /^[a-z0-9]{4,16}$/;

export default async function handler(req, res) {
  const allowed = cors(req, res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!allowed) return res.status(403).json({ error: 'origin' });

  try {
    const d = await db();
    const col = d.collection('comments');
    await col.createIndex({ slug: 1, createdAt: -1 }).catch(() => {});

    if (req.method === 'GET') {
      const slug = String(req.query.slug || '').toLowerCase();
      if (!SLUG.test(slug)) return res.status(400).json({ error: 'slug' });
      const rows = await col.find({ slug, hidden: { $ne: true } })
        .sort({ createdAt: -1 }).limit(50)
        .project({ _id: 0, name: 1, body: 1, createdAt: 1 }).toArray();
      return res.status(200).json({ count: rows.length, comments: rows });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

    let payload = req.body;
    if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch (e) { payload = {}; } }
    payload = payload || {};

    if (payload.hp) return res.status(200).json({ ok: true });  /* فخ البوتات: نرد بالنجاح ولا نخزن */

    const slug = String(payload.slug || '').toLowerCase();
    const name = clean(payload.name, MAX_NAME) || 'زائر';
    const body = clean(payload.body, MAX_BODY);
    if (!SLUG.test(slug)) return res.status(400).json({ error: 'slug' });
    if (body.length < 2) return res.status(400).json({ error: 'short' });

    /* حد المعدل: لكل IP، بالدقيقة وباليوم */
    const iph = hashIp(ipOf(req));
    const now = Date.now();
    const mine = await col.countDocuments({ iph, createdAt: { $gt: new Date(now - 86400000) } });
    if (mine >= MAX_PER_DAY) return res.status(429).json({ error: 'daily' });
    const lastMin = await col.countDocuments({ iph, createdAt: { $gt: new Date(now - 60000) } });
    if (lastMin >= MAX_PER_MIN) return res.status(429).json({ error: 'rate' });

    const doc = {
      slug, name, body,
      bodyHtml: escapeHtml(body),
      createdAt: new Date(now),
      iph,
      ua: clean(req.headers['user-agent'], 120),
      hidden: false
    };
    await col.insertOne(doc);
    return res.status(201).json({ ok: true, comment: { name: doc.name, body: doc.body, createdAt: doc.createdAt } });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
}
