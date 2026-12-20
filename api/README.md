# واجهة التعليقات (MongoDB + Vercel)

المسار: `api/comments.js` في جذر المستودع. Vercel يكتشف أي ملف في مجلد `api/` ويخدمه على `/api/<اسم الملف>`،
فالعنوان النهائي هو `https://<المشروع>.vercel.app/api/comments`. لا حاجة لأي إعداد إضافي للمسار.

## النشر (على حسابك، مرة واحدة)

1. Vercel → Add New → Project → اختر مستودع `masr-app`.
2. **Root Directory: اتركه كما هو (جذر المستودع)** — لا تكتب `api`. الكتابة `api` تجعل فيرسل يبحث عن دالة
   في `api/api/` ولن يجد شيئاً.
3. Framework Preset: **Other**. Build Command: اتركه فارغاً. Output Directory: اتركه فارغاً.
4. Environment Variables:
   - `MONGODB_URI` = سلسلة الاتصال من Atlas (Connect → Drivers)، بمستخدم `masr_comments_rw`.
   - `MONGODB_DB` = `masr_comments`
   - `ALLOWED_ORIGINS` = `https://omarabdelaziz2.github.io`
5. Deploy.
6. تحقق أن المسار موجود قبل أي شيء آخر:
   `curl https://<المشروع>.vercel.app/api/comments`
   يجب أن يرد `{"ok":true,"route":"/api/comments","configured":true,...}`.

## إعداد القاعدة مرة واحدة

```bash
MONGODB_URI="..." node api/setup.mjs
```

ينشئ مجموعة `comments` بمخطط `$jsonSchema` صارم (نوع وطول كل حقل)، وفهرسين للقراءة، ومجموعة `rate`
بفهرس TTL لتنظيف عدّادات الحد تلقائياً.

## المستخدم والقاعدة (أقل صلاحية ممكنة)

- في Atlas: Database Access → مستخدم جديد باسم `masr_comments_rw`، بصلاحية **Read and write to database `masr_comments` فقط**
  (Built-in Role: Read and write to a specific database). لا تستخدم مستخدم الأدمن ولا `readWriteAnyDatabase`.
- كل الكتابات محصورة في قاعدة `masr_comments` ومجموعتيها `comments` و`rate`، وكلها من هذا الملف وحده.
- السلسلة تعيش في متغير بيئة على Vercel فقط، ولا تدخل أي ملف يقرأه المتصفح.

## الحدود

- ٤ تعليقات في الدقيقة و٤٠ في اليوم لكل عنوان IP.
- العدّاد ذري: `findOneAndUpdate` بـ `$inc` على مستند واحد لكل (IP، نافذة زمنية)، فالتحديث والقراءة عملية واحدة.
- العنوان المأخوذ من `x-real-ip` (يضعه فيرسل)، وإلا آخر عنوان في `x-forwarded-for`، وليس أوله لأنه يكتبه العميل.
- المدخلات تُنظّف وتُقصّ (الاسم ٤٠ حرفاً، النص ١٢٠٠)، وفخ بوتات في الحقل `hp`، و`hidden` للإخفاء بلا حذف.
