# AFAQ content bundle v1

A JSON file that carries ready-made lesson artifacts for one curriculum, produced
outside the app and imported from the admin page. When a teacher asks for
something that is in the bundle, the app serves the stored artifact immediately
instead of calling the model.

- Machine contract: `docs/content-bundle.schema.json` (JSON Schema 2020-12).
- Format id: `afaq.content-bundle`, `version: 1`.
- The import refuses any other `format` or `version` value.

## Top level

```json
{
  "format": "afaq.content-bundle",
  "version": 1,
  "generated_at": "2026-12-13T18:00:00Z",
  "generator": "optional tool name",
  "curriculum": { "subject": "رياضيات", "grade": "الرابع الابتدائي", "title": "رياضيات — الصف الرابع" },
  "lessons": [ ... ]
}
```

The curriculum must already be uploaded and indexed in the app. The import is
attached to a curriculum the teacher picks on the admin page; the `curriculum`
block here is checked against it and a mismatch is an error, not a silent accept.

## Lessons

```json
{
  "title": "الكسور — الحصة الأولى",
  "page_from": 12,
  "page_to": 18,
  "items": {
    "lesson":    { "payload": { ... } },
    "prep":      { "payload": { ... } },
    "deck":      { "payload": { ... } },
    "exam":      { "spec": { "mcq": 6, "tf": 2, "essay": 2 }, "payload": { ... } },
    "game":      { "spec": { "gameType": "quiz", "count": 8 }, "payload": { ... } },
    "worksheet": { "spec": { "count": 6 }, "payload": { ... } },
    "story":     { "payload": { ... } }
  }
}
```

- `title` is the lookup key, and matching is deliberately tolerant. Both sides
  are normalised the same way before comparison: diacritics and tatweel removed,
  أ/إ/آ to ا, ة to ه, ى to ي, quotes «» " " ( ) and punctuation dropped, spaces
  collapsed, then a leading «الوحدة الأولى:» or «الدرس الثاني:» or «الدرس ٣» is
  stripped. So «موقع مصر الفلكي», «الدرس الأول: موقع مصر الفلكي» and
  «الوحدة الأولى — الدرس الأول: موقع مصر الفلكي» all resolve to one lesson.
  Write the bare title from the contents page; the app will find it either way.
  Two lessons whose titles normalise to the same key are an error.
- Every item needs a `payload`. `spec` is required for `exam`, `game` and
  `worksheet`, optional elsewhere.

## Spec, and why it matters

The stored artifact is keyed by curriculum + lesson + kind + content hash +
**spec hash**. The spec is the part of a request that changes the output. A
stored exam written for 6 multiple-choice questions is never served to a request
for 20: that request misses, generates, and stores under its own key.

The app hashes the spec itself, so you do not compute hashes. You only need the
spec object to equal what the request sends:

| kind | what the app sends by default | spec you should write |
| --- | --- | --- |
| lesson, prep, deck, story | no counts | omit `spec` entirely |
| exam | `mcq: 6, tf: 2, essay: 2` (the exam page defaults) | `{"mcq":6,"tf":2,"essay":2}` |
| game | `gameType: "quiz", count: 8` | `{"gameType":"quiz","count":8}` |
| worksheet | `count: 6` | `{"count":6}` |

Other counts are fine. Write the spec for the counts you actually generated, and
that exact request will hit. Keys `lesson`, `subject`, `grade`, `curriculumId`
and `title` are not part of the spec; everything else the request carries is.

If you generate an exam with 10/5/2 as well, add a second lesson entry is not
possible (one item per kind per lesson) — so pick the counts the teachers will
use, and let anything else generate normally.

## What the app computes, not you

- **Content hash.** Taken from the curriculum's own pages for that lesson at
  import time and at request time. Do not send hashes.
- **Spec hash.** From the `spec` object.
- **Sources.** Optional; the import leaves them empty.

If the book is re-uploaded and its pages change, the hash changes and imported
items stop matching. Re-import after a re-upload; the app tells you what it
overwrote.

## Rules the import enforces

1. `format` and `version` must match exactly.
2. The bundle is validated as a whole **before** anything is written. One invalid
   item rejects the whole import; nothing is half-applied.
3. Errors name the exact place, in Arabic: `الدرس ٣ (الكسور): الامتحان — السؤال ٢: لازم ٤ اختيارات على الأقل`.
4. Empty text is invalid. `""` or `"   "` fails; a bullet list with no items fails.
5. Exam question types are exactly `mcq`, `tf`, `essay`. `mcq` needs `options`
   (2 to 6). `tf` answers must be `صح` or `خطأ`.
6. Game `type` is `quiz`, `match`, `fastest` or `buzzer`. `match` needs `pairs`;
   everything else needs `questions` with `answer` as a 0-based option index.
7. Deck slides need a title and at least one bullet; 3 to 20 slides.
8. Story scenes use only these backdrops: `sun, tree, river, house, bird, moon,
   school, market, mountain, sea, rain, star`.
9. Nothing is invented on import: a kind you leave out stays missing, and the app
   generates it on demand as it does today.

## Minimal valid bundle

```json
{
  "format": "afaq.content-bundle",
  "version": 1,
  "curriculum": { "subject": "رياضيات", "grade": "الرابع الابتدائي", "title": "رياضيات — الصف الرابع" },
  "lessons": [
    {
      "title": "الكسور — الحصة الأولى",
      "page_from": 12,
      "page_to": 18,
      "items": {
        "lesson": {
          "payload": {
            "title": "خطة درس: الكسور",
            "objectives": ["يتعرف على مفهوم الكسر", "يقارن بين كسرين"],
            "steps": [
              { "title": "تهيئة", "minutes": 5, "detail": "سؤال عن تقسيم التورتة" },
              { "title": "شرح", "minutes": 20, "detail": "البسط والمقام" }
            ],
            "activity": { "title": "تقسيم الورقة", "detail": "كل مجموعة تقسم ورقة ٤ أجزاء" },
            "assessment": { "title": "تقييم سريع", "items": ["إيه البسط؟", "إيه المقام؟"] },
            "materials": ["ورق", "أقلام"],
            "homework": "حل صفحة ٢٤",
            "notes": ""
          }
        },
        "exam": {
          "spec": { "mcq": 6, "tf": 2, "essay": 2 },
          "payload": {
            "title": "امتحان: الكسور",
            "questions": [
              { "type": "mcq", "difficulty": "easy", "text": "١/٢ + ١/٢ = ؟", "options": ["١", "٢", "١/٤", "٣/٤"], "answer": "١", "explain": "نفس المقام", "page": 13 },
              { "type": "tf", "text": "المقام بيقول خدنا كام جزء", "answer": "خطأ", "page": 13 },
              { "type": "essay", "text": "اشرح الفرق بين البسط والمقام", "answer": "البسط عدد الأجزاء المأخوذة، والمقام عدد الأجزاء الكلية" }
            ]
          }
        }
      }
    }
  ]
}
```
