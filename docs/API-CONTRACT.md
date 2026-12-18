# أُفُق v113 — عقد الـAPI (الباك إند: مكتبة المعلمين + التقييم + الفيديو)

كل المسارات تحت `app/api/`، وكلها `runtime = 'nodejs'`.
الأخطاء كلها JSON بالشكل `{ error: "رسالة عربي مفهومة", reason?: "code" }`،
والأكواد: 400 طلب غلط، 401 مش مسجل، 403 مش بتاعه، 404 مش موجود، 429 حصة، 500 خطأ سيرفر، 503 حاجة ناقصة (migration/مفتاح).

---

## ١) مكتبة المعلمين المشتركة

### `GET /api/library` — بحث وفلترة (بيشتغل من غير تسجيل)
Query: `q` نص، `subject`، `grade`، `kind` (lesson|exam|game|worksheet|bank|levels|simplify|doc|story)،
`gameType` (quiz|cards|words|escape|show)، `sort` (new|popular)، `page` (1..)، `limit` (1..60، افتراضي 24).

```json
{
  "items": [{
    "id": "uuid", "kind": "game", "kindAr": "لعبة", "title": "لعبة الكسور",
    "description": "", "subject": "رياضيات", "grade": "الخامس الابتدائي",
    "gameType": "quiz", "gameTypeAr": "اختيار من متعدد",
    "author": "معلم أُفُق", "downloads": 3, "views": 12, "mine": false,
    "createdAt": "2026-12-18T00:00:00Z"
  }],
  "total": 24, "page": 1, "limit": 24, "hasMore": false, "kinds": { "lesson": "تحضير درس", "...": "..." }
}
```
البحث عربي مطبّع (`afaq_strip`): «المناخ» = «مناخ»، والفلترة كلها على المنشور بس (`status='published'`).

### `POST /api/library/publish` — نشر عمل من «أعمالي»
Body: `{ "generationId": "uuid", "title"?: "…", "description"?: "…", "showAuthor"?: false }`
- لازم يكون العمل بتاع المعلم نفسه (RLS على `generations`).
- نفس المحتوى لو اتنشر تاني → بيتحدّث (مفتاح `owner_id + item_hash`)، مش بيتكرر.
- `showAuthor:false` (الافتراضي) → الكارت بيقول «معلم أُفُق» مش اسم المعلم.

```json
{ "ok": true, "id": "uuid", "title": "مناخ مصر", "kind": "lesson",
  "url": "/api/library/item?id=uuid&format=html" }
```

### `POST /api/library/copy` — نسخ عمل لـ«أعمالي»
Body: `{ "itemId": "uuid" }` → `{ ok, generationId, kind, title, url: "/works/<id>" }`
- النسخ + زيادة عدّاد التحميلات بيمشوا في معاملة واحدة جوه دالة `library_copy` (مفيش سباق).
- مستخدم غير مسجل → `{ ok:false, reason:"auth" }` (400).

### `GET /api/library/item?id=UUID` — عنصر واحد
- `format=json` (افتراضي): الكارت + `payload` + `html` + `sources` + `viewUrl`.
- `format=html`: صفحة HTML كاملة (RTL، جاهزة للطباعة) — **دي اللينك اللي يتبعت لأي حد من غير تسجيل**.
- `view=0` بيمنع زيادة عدّاد المشاهدات.
- عنصر مخفي: صاحبه أو الأدمن بس؛ لغيرهم 404.

### `PATCH /api/library/item` — إخفاء/إعادة نشر
Body: `{ "id": "uuid", "status": "hidden" | "published" }` (صاحب العمل أو الأدمن).

### `DELETE /api/library/item?id=UUID` — مسح (صاحب العمل أو الأدمن).

---

## ٢) التقييم التلقائي

### `POST /api/grade/batch` — تصحيح مجموعة أوراق
`multipart/form-data`:
| حقل | إلزامي | الوصف |
|---|---|---|
| `files` | ✅ | أوراق الطلبة (صورة أو PDF)، حتى `MAX_PAPERS` |
| `answerKey` | ✅ (أو `generationId`) | نموذج الإجابة نص: `١) ب` أو `الإجابة: صح` |
| `generationId` | — | امتحان محفوظ بدل النص |
| `title`, `subject`, `grade` | — | للعرض والحفظ |
| `save` | — | `0` يمنع الحفظ في السجل |

```json
{
  "ok": true, "runId": "uuid", "saved": true, "note": null,
  "engine": "local", "average": 77.5, "count": 4,
  "maskedNames": 4, "modelCalls": 0,
  "papers": [{
    "label": "ورقة 1", "status": "graded",
    "score": 10, "maxScore": 10, "percent": 100,
    "answers": [{ "q": 1, "verdict": "correct", "points": 1, "max": 1,
                  "given": "ب", "note": "", "why": "مطابق للنموذج", "key": "ب" }],
    "comment": "تصحيح محلي للأسئلة الموضوعية (من غير موديل).",
    "engine": "local",
    "masked": { "names": 1, "fileName": "ورقة 1.pdf" }
  }],
  "csvUrl": "/api/grade/csv?runId=uuid"
}
```
قواعد الخصوصية والدرجات:
1. **الاسم بيتشال قبل أي نداء موديل**: سطر «الاسم:/اسم الطالب:/Name:» + اسم في أول سطر + اسم الملف نفسه (بيتبدّل بـ«ورقة N») + محارف الاتجاه من PDF.
2. الامتحان **الموضوعي** (اختيار من متعدد/صح وغلط/رقم/نص قصير) بيتصحح **محليًا بدون موديل ولا حصة** (`engine:"local"`).
3. أي سؤال مقالي → الورقة كلها بتروح للموديل بنفس عقد التصحيح (`engine:"model"`)، والمجموع بيتحسب هنا من درجات الأسئلة، مش من رقم الموديل.
4. سؤال ناقص من رد الموديل = `missing` بصفر، لحد `totalQuestions`.

### `GET /api/grade/csv?runId=UUID` — تصدير CSV لتشغيل محفوظ
### `POST /api/grade/csv` — تصدير من نتيجة في الإيد
Body: `{ "papers": [...], "title": "…" }` (نفس شكل `papers` فوق، أو مخرج `/api/grade` القديم).
الرد: `text/csv; charset=utf-8` مع BOM + CRLF (يفتح في إكسل بالعربي)، وأعمدة:
`الورقة, الحالة, الدرجة, من, النسبة %, س 1..س N, ملاحظة` + صف «المتوسط» في الآخر.

---

## ٣) الفيديو المستمر (job على السيرفر)

### `POST /api/video/jobs` — ابدأ بناء فيديو
Body: `{ "generationId": "uuid", "voice": "salma|yasmin|hassan" }`
```json
{ "ok": true, "jobId": "uuid", "status": "queued", "steps": 5,
  "expectedSeconds": 96, "progress": 5, "statusUrl": "/api/video/jobs?id=uuid" }
```
- لو الدرس ليه وظيفة شغالة بالفعل → بيرجّعها بـ`resumed:true` بدل ما يبدأ واحدة تانية.
- بيتخصم من حصة `generate` مرة واحدة لكل فيديو. حد النص ٨٠٠٠ حرف.
- **كل سلايد = خطوة مستقلة** في `video_job_steps`، فلو الصفحة اتقفلت أو النت قطع، الشغل المحفوظ مش بيضيع.

### `GET /api/video/jobs?id=UUID` — متابعة
```json
{ "job": { "id": "uuid", "status": "running", "progress": 47, "stepDone": 2, "stepTotal": 5,
           "durationSeconds": null, "error": null, "note": "…", "slides": [{ "idx": 0, "title": "…", "page": null }] },
  "steps": [{ "idx": 0, "status": "done", "storage_path": "…", "duration_ms": 3200 }],
  "videoUrl": "https://…signed…", "active": true }
```
`GET /api/video/jobs` (بدون id) → آخر ٢٠ وظيفة للمعلم.
الحالات: `queued → running → ready` | `audio_ready` (الصوت جاهز ومحتاج ffmpeg) | `failed` | `canceled`.

### `POST /api/video/jobs/tick` — محرّك الوظيفة
- بجلسة المعلم: `{ "id": "uuid" }` → بينفّذ خطوة واحدة (سلايد) أو يركّب الفيديو، ويرجّع `{ ok, result, job, active }`.
- الكروْن: نفس المسار بدون body + هيدر `x-cron-secret: $CRON_SECRET` → بيلقط حتى ٣ وظايف واقفة. محتاج `SUPABASE_SERVICE_ROLE_KEY`.
- القفل في Postgres (`video_job_claim`) بيمنع تنفيذ نفس الخطوة مرتين لو اتنادا من الصفحة والكروْن في نفس اللحظة.

### `GET /api/video/voices` — الأصوات الثلاثة
```json
{ "voices": [{ "id": "salma", "label": "سلمى", "tagline": "هادية وواضحة", "sampleUrl": "/api/video/voices/sample?voice=salma" }],
  "default": "salma" }
```
### `GET /api/video/voices/sample?voice=salma` — عيّنة قصيرة (WAV)
بتتولد مرة واحدة وبتتخزن في `voice_samples` + bucket `media`؛ بعد كده بتتخدم من المخزن (مفيش تكلفة متكررة).

---

## اللي محتاج تشغيل مرة واحدة
1. `supabase/migrations/2026-12-18_afaq_v113_backend.sql` في SQL Editor (آمن لإعادة التشغيل).
2. `npm i ffmpeg-static` (أو `FFMPEG_PATH`) لتركيب MP4 على السيرفر.
3. `CRON_SECRET` + `SUPABASE_SERVICE_ROLE_KEY` في Vercel، وGitHub Action بينادي `/api/video/jobs/tick` كل ٥ دقايق.
4. `GEMINI_API_KEY` (موجود) لصوت الفيديو.
