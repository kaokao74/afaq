# دمج v113 — الباك إند (مكتبة + تقييم + فيديو)

**كل الملفات جديدة.** مفيش ملف موجود اتعدّل، إلا ملف الـSQL (بيضيف جداول/دوال/سياسات جديدة + بيوسّع `generations_kind_check` عشان الحكاية تتنشر).

## خطوات الدمج
1. انسخ الشجرة زي ما هي على جذر المشروع (نفس المسارات).
2. في Supabase SQL Editor: شغّل `supabase/migrations/2026-12-18_afaq_v113_backend.sql` (آمن لإعادة التشغيل).
3. `npm i ffmpeg-static` — عشان تركيب MP4 يحصل على السيرفر (بدونه الفيديو بيوقف عند `audio_ready` وكل الصوت محفوظ).
   - لو حبيت تستخدم ffmpeg موجود عندك: حط `FFMPEG_PATH`.
   - لو هتستخدم `ffmpeg-static` مع Next: ضيف في `next.config.mjs`:
     `serverExternalPackages: ['ffmpeg-static']`، و`experimental.outputFileTracingIncludes: { '/api/video/jobs/tick': ['./node_modules/ffmpeg-static/**'] }`.
4. متغيرات البيئة على Vercel: `CRON_SECRET`، `SUPABASE_SERVICE_ROLE_KEY` (للكروْن بس)، واختياري `GEMINI_TTS_MODEL` / `FFMPEG_PATH` / `AFAQ_FONT_NAME` / `AFAQ_FONT_DIR`.
5. GitHub Action: `.github/workflows/afaq-video-jobs.yml` (موجود في التسليم) + سيكرتين `AFAQ_BASE_URL` و`CRON_SECRET`.
   - Vercel Hobby مابيسمحش بكروْن كل دقيقة (كروْن يومي بس)، فالمحرّك هنا GitHub Actions.
6. الخط في لينكس عادةً فيه خط عربي (Noto Naskh Arabic) فـlibass بيرسم صح. لو الخط مش موجود على السيرفر: حط ملف `.ttf` عربي في الريبو وحط مساره في `AFAQ_FONT_DIR`.

## الملفات
```
supabase/migrations/2026-12-18_afaq_v113_backend.sql   ← الجداول والـRLS والدوال
lib/library/items.js, lib/library/render-html.js
app/api/library/route.js                               GET بحث/فلترة (بدون تسجيل)
app/api/library/publish/route.js                       POST نشر
app/api/library/copy/route.js                          POST نسخ
app/api/library/item/route.js                          GET عرض (json/html) + PATCH إخفاء + DELETE
lib/grading/{text,mask,answer-sheet,parse,csv}.js
app/api/grade/batch/route.js                           POST تصحيح (إخفاء أسماء + درجة لكل سؤال)
app/api/grade/csv/route.js                             GET/POST تصدير CSV
lib/video/{voices,tts,slides,ass,assemble}.js
app/api/video/jobs/route.js                            POST إنشاء + GET متابعة
app/api/video/jobs/tick/route.js                       POST محرّك (جلسة أو كروْن)
app/api/video/voices/route.js, .../sample/route.js     الأصوات الثلاثة + عيّنات
tests/*.test.mjs + tests/stubs/*                       اختبارات (node --test)
scripts/*.py, scripts/*.mjs                            اختبارات Postgres والتصحيح والفيديو
```

## تكامل الواجهة (شغل الـUI، مش الباك إند)
- **المكتبة:** صفحة `/library` بتقرا `GET /api/library` (بتشتغل من غير تسجيل)، وكارت كل عمل فيه زر «انسخه» بينادي `POST /api/library/copy` ويروح لـ`/works/<generationId>`. زر «انشره» في صفحة العمل بينادي `POST /api/library/publish`.
- **التقييم:** صفحة التصحيح تستخدم `POST /api/grade/batch` بدل `/api/grade` لما تحب الاسم يتشال والدرجة تبقى لكل سؤال، وزرار «نزّل CSV» يفتح `csvUrl`.
- **الفيديو:** زر «ولّد الفيديو» بينادي `POST /api/video/jobs` وبيعمل poll على `GET /api/video/jobs?id=` كل ٣–٥ ثواني وكل مرة ينادي `POST /api/video/jobs/tick {id}` (عشان يشتغل حتى من غير الكروْن). لو المستخدم قفل الصفحة، الكروْن بيكمّل. لما `status=ready` يظهر `videoUrl`. اختيار الصوت من `GET /api/video/voices`.

## ملاحظات للمراجعة
- `generations_kind_check` اتوسّع بـ`'story'` (عشان الحكاية تتنشر وتتناسخ). اتأكد إن مفيش كود بيقارن أنواع الأعمال بقايمة ثابتة قديمة.
- جدول `library_items` بيسمح لـanon بالقراءة (المنشور بس) — ده مطلوب للينك العام. الكتابة ممنوعة على anon تمامًا.
- عدّاد التحميلات بيتزوّد في `library_copy` بس (مش من العميل)، فمينفعش يتلاعب بيه.
