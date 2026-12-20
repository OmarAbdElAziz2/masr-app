# واجهة التعليقات (MongoDB)

هذا مجلد صغير يُنشر على Vercel كدالة واحدة. الموقع على GitHub Pages لا يلمس قاعدة البيانات أبداً؛
هو يكلّم هذا العنوان فقط. سلسلة اتصال مونجو تعيش في متغيّر بيئة على Vercel، ولا تظهر في أي ملف يقرأه المتصفح.

## ما الذي تفعله

- `GET /api/comments?slug=<id>` — آخر ٥٠ تعليقاً على خبر، الأحدث أولاً.
- `POST /api/comments` — `{slug, name, body, hp}`، و`hp` فخ للبوتات يجب أن يصل فارغاً.

الحماية: قائمة أصول مسموح بها (CORS)، حد ٤ تعليقات في الدقيقة و٤٠ في اليوم لكل عنوان IP،
تنظيف المدخلات وقصّها (الاسم ٤٠ حرفاً، النص ١٢٠٠)، وسم `hidden` لإخفاء أي تعليق دون حذفه.

## الخطوات (على حسابك)

1. على Vercel: Add New → Project → اختر مستودع `masr-app` → Framework: **Other**، وRoot Directory: `api`.
2. في Settings → Environment Variables أضف:
   - `MONGODB_URI` = سلسلة الاتصال من MongoDB Atlas (Connect → Drivers).
   - `MONGODB_DB` = `masr_comments` (اختياري).
   - `ALLOWED_ORIGINS` = `https://omarabdelaziz2.github.io`
3. Deploy، ثم انسخ العنوان (مثل `https://masr-comments.vercel.app`) وضعه في `CFG.commentsApi` داخل `app-v8.js`.

قبل وضع العنوان، التطبيق يعرض «التعليقات ستظهر بعد ربط الخادم» ولا يكسر الصفحة.
