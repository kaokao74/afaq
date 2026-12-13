// ===========================================================
// عقد الحزمة الجاهزة: تحقق كامل قبل أي كتابة.
// أي عنصر بايظ بيرجّع خطأ بالعربي باسم الدرس والنوع والحقل،
// ومفيش أي كتابة خالص لو فيه خطأ واحد.
// نفس القواعد المكتوبة في docs/content-bundle.md
// ===========================================================
import { stripAr } from '@/lib/prebuild';

export const BUNDLE_FORMAT = 'afaq.content-bundle';
export const BUNDLE_VERSION = 1;
export const BUNDLE_KINDS = ['lesson', 'prep', 'deck', 'exam', 'game', 'worksheet', 'story'];
export const SCENES = ['sun', 'tree', 'river', 'house', 'bird', 'moon', 'school', 'market', 'mountain', 'sea', 'rain', 'star'];
const GAME_TYPES = ['quiz', 'match', 'fastest', 'buzzer'];
const Q_TYPES = ['mcq', 'tf', 'essay'];

const KIND_AR = {
  lesson: 'الشرح', prep: 'التحضير', deck: 'البوربوينت', exam: 'الامتحان',
  game: 'اللعبة', worksheet: 'ورقة العمل', story: 'الحكاية',
};

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const text = (v) => (typeof v === 'string' ? v.trim() : '');

// سطر خطأ واحد
function err(list, lessonIndex, lessonTitle, kind, field, message) {
  list.push({
    lesson_index: lessonIndex,
    lesson: lessonTitle || '',
    kind: kind || '',
    kind_ar: KIND_AR[kind] || '',
    field,
    message,
  });
}

function checkTextList(list, values, where, lessonIndex, title, kind, field, { min = 1, max = 12 } = {}) {
  if (!Array.isArray(values)) {
    err(list, lessonIndex, title, kind, field, `${where} لازم تكون قائمة.`);
    return;
  }
  if (values.length < min) {
    err(list, lessonIndex, title, kind, field, `${where} لازم فيها ${min} عنصر على الأقل.`);
    return;
  }
  if (values.length > max) {
    err(list, lessonIndex, title, kind, field, `${where} أقصاها ${max} عنصر.`);
    return;
  }
  values.forEach((v, i) => {
    if (!isText(v)) err(list, lessonIndex, title, kind, `${field}[${i}]`, `${where} — العنصر ${i + 1} فاضي.`);
  });
}

// ---------- كل نوع ----------
function checkLesson(list, p, i, t) {
  if (!isText(p?.title)) err(list, i, t, 'lesson', 'payload.title', 'الشرح: العنوان ناقص.');
  checkTextList(list, p?.objectives, 'الأهداف', i, t, 'lesson', 'payload.objectives');
  if (!Array.isArray(p?.steps) || !p.steps.length) {
    err(list, i, t, 'lesson', 'payload.steps', 'الشرح: لازم خطوة واحدة على الأقل.');
  } else {
    p.steps.forEach((s, j) => {
      if (!isText(s?.title)) err(list, i, t, 'lesson', `payload.steps[${j}].title`, `الشرح: الخطوة ${j + 1} من غير عنوان.`);
      if (!isText(s?.detail)) err(list, i, t, 'lesson', `payload.steps[${j}].detail`, `الشرح: الخطوة ${j + 1} من غير تفاصيل.`);
      if (s?.minutes !== undefined && (!isNum(s.minutes) || s.minutes < 0)) {
        err(list, i, t, 'lesson', `payload.steps[${j}].minutes`, `الشرح: دقايق الخطوة ${j + 1} مش رقم صحيح.`);
      }
    });
  }
  if (p?.activity) {
    if (!isText(p.activity.title)) err(list, i, t, 'lesson', 'payload.activity.title', 'الشرح: النشاط من غير عنوان.');
    if (!isText(p.activity.detail)) err(list, i, t, 'lesson', 'payload.activity.detail', 'الشرح: النشاط من غير تفاصيل.');
  }
  if (p?.assessment) {
    if (!isText(p.assessment.title)) err(list, i, t, 'lesson', 'payload.assessment.title', 'الشرح: التقييم من غير عنوان.');
    checkTextList(list, p.assessment.items, 'أسئلة التقييم', i, t, 'lesson', 'payload.assessment.items');
  }
  if (p?.materials !== undefined) checkTextList(list, p.materials, 'الأدوات', i, t, 'lesson', 'payload.materials');
}

function checkPrep(list, p, i, t) {
  const keys = ['objectives', 'keyPoints', 'mistakes', 'activities'];
  const anyList = keys.some((k) => Array.isArray(p?.[k]) && p[k].length);
  const anyPlan = Array.isArray(p?.timePlan) && p.timePlan.length;
  if (!anyList && !anyPlan) {
    err(list, i, t, 'prep', 'payload', 'التحضير فاضي: لازم أهداف أو نقاط أو أخطاء شائعة أو خطة وقت.');
  }
  for (const k of keys) {
    if (p?.[k] !== undefined) checkTextList(list, p[k], k === 'objectives' ? 'أهداف التحضير' : 'عناصر التحضير', i, t, 'prep', `payload.${k}`, { min: 1, max: 8 });
  }
  if (p?.timePlan !== undefined) {
    if (!Array.isArray(p.timePlan)) err(list, i, t, 'prep', 'payload.timePlan', 'خطة الوقت لازم تكون قائمة.');
    else p.timePlan.forEach((s, j) => {
      if (!isNum(s?.minutes) || s.minutes < 0) err(list, i, t, 'prep', `payload.timePlan[${j}].minutes`, `خطة الوقت — البند ${j + 1}: الدقايق مش رقم.`);
      if (!isText(s?.activity)) err(list, i, t, 'prep', `payload.timePlan[${j}].activity`, `خطة الوقت — البند ${j + 1} من غير نشاط.`);
    });
  }
}

function checkDeck(list, p, i, t) {
  if (!isText(p?.title)) err(list, i, t, 'deck', 'payload.title', 'البوربوينت: العنوان ناقص.');
  if (!Array.isArray(p?.slides) || p.slides.length < 3) {
    err(list, i, t, 'deck', 'payload.slides', 'البوربوينت: لازم ٣ سلايدات على الأقل.');
    return;
  }
  if (p.slides.length > 20) err(list, i, t, 'deck', 'payload.slides', 'البوربوينت: أقصاه ٢٠ سلايد.');
  p.slides.forEach((s, j) => {
    if (!isText(s?.title)) err(list, i, t, 'deck', `payload.slides[${j}].title`, `البوربوينت: السلايد ${j + 1} من غير عنوان.`);
    checkTextList(list, s?.bullets, `البوربوينت — نقط السلايد ${j + 1}`, i, t, 'deck', `payload.slides[${j}].bullets`, { min: 1, max: 6 });
  });
}

function checkExam(list, p, i, t) {
  if (!isText(p?.title)) err(list, i, t, 'exam', 'payload.title', 'الامتحان: العنوان ناقص.');
  if (!Array.isArray(p?.questions) || !p.questions.length) {
    err(list, i, t, 'exam', 'payload.questions', 'الامتحان: لازم سؤال واحد على الأقل.');
    return;
  }
  p.questions.forEach((q, j) => {
    const at = `payload.questions[${j}]`;
    if (!Q_TYPES.includes(q?.type)) {
      err(list, i, t, 'exam', `${at}.type`, `الامتحان — السؤال ${j + 1}: النوع لازم mcq أو tf أو essay.`);
    }
    if (!isText(q?.text)) err(list, i, t, 'exam', `${at}.text`, `الامتحان — السؤال ${j + 1}: نص السؤال ناقص.`);
    if (!isText(q?.answer)) err(list, i, t, 'exam', `${at}.answer`, `الامتحان — السؤال ${j + 1}: الإجابة النموذجية ناقصة.`);
    if (q?.type === 'mcq') {
      if (!Array.isArray(q?.options) || q.options.length < 2) {
        err(list, i, t, 'exam', `${at}.options`, `الامتحان — السؤال ${j + 1}: لازم اختيارين على الأقل.`);
      } else {
        q.options.forEach((o, k) => {
          if (!isText(o)) err(list, i, t, 'exam', `${at}.options[${k}]`, `الامتحان — السؤال ${j + 1}: الاختيار ${k + 1} فاضي.`);
        });
        if (isText(q.answer) && !q.options.some((o) => text(o) === text(q.answer))) {
          err(list, i, t, 'exam', `${at}.answer`, `الامتحان — السؤال ${j + 1}: الإجابة «${text(q.answer)}» مش من ضمن الاختيارات.`);
        }
      }
    }
    if (q?.type === 'tf' && isText(q.answer) && !['صح', 'خطأ'].includes(text(q.answer))) {
      err(list, i, t, 'exam', `${at}.answer`, `الامتحان — السؤال ${j + 1}: إجابة الصح والخطأ لازم تكون «صح» أو «خطأ».`);
    }
  });
}

function checkGame(list, p, i, t) {
  if (!isText(p?.title)) err(list, i, t, 'game', 'payload.title', 'اللعبة: العنوان ناقص.');
  if (!GAME_TYPES.includes(p?.type)) {
    err(list, i, t, 'game', 'payload.type', 'اللعبة: النوع لازم quiz أو match أو fastest أو buzzer.');
    return;
  }
  if (p.type === 'match') {
    if (!Array.isArray(p?.pairs) || !p.pairs.length) {
      err(list, i, t, 'game', 'payload.pairs', 'لعبة المطابقة: لازم أزواج.');
      return;
    }
    p.pairs.forEach((pr, j) => {
      if (!isText(pr?.left)) err(list, i, t, 'game', `payload.pairs[${j}].left`, `المطابقة — الزوج ${j + 1}: الطرف الأول فاضي.`);
      if (!isText(pr?.right)) err(list, i, t, 'game', `payload.pairs[${j}].right`, `المطابقة — الزوج ${j + 1}: الطرف الثاني فاضي.`);
    });
    return;
  }
  if (!Array.isArray(p?.questions) || !p.questions.length) {
    err(list, i, t, 'game', 'payload.questions', 'اللعبة: لازم سؤال واحد على الأقل.');
    return;
  }
  p.questions.forEach((q, j) => {
    if (!isText(q?.q)) err(list, i, t, 'game', `payload.questions[${j}].q`, `اللعبة — السؤال ${j + 1}: نص السؤال ناقص.`);
    if (!Array.isArray(q?.options) || q.options.length < 2) {
      err(list, i, t, 'game', `payload.questions[${j}].options`, `اللعبة — السؤال ${j + 1}: لازم اختيارين على الأقل.`);
    }
    if (!Number.isInteger(q?.answer) || q.answer < 0 || (Array.isArray(q?.options) && q.answer >= q.options.length)) {
      err(list, i, t, 'game', `payload.questions[${j}].answer`, `اللعبة — السؤال ${j + 1}: رقم الإجابة لازم يكون بين ٠ وعدد الاختيارات.`);
    }
  });
}

function checkWorksheet(list, p, i, t) {
  if (!isText(p?.title)) err(list, i, t, 'worksheet', 'payload.title', 'ورقة العمل: العنوان ناقص.');
  if (!Array.isArray(p?.exercises) || !p.exercises.length) {
    err(list, i, t, 'worksheet', 'payload.exercises', 'ورقة العمل: لازم تمرين واحد على الأقل.');
    return;
  }
  p.exercises.forEach((e, j) => {
    if (!isText(e?.text)) err(list, i, t, 'worksheet', `payload.exercises[${j}].text`, `ورقة العمل — التمرين ${j + 1}: النص ناقص.`);
    if (e?.space !== undefined && (!Number.isInteger(e.space) || e.space < 0)) {
      err(list, i, t, 'worksheet', `payload.exercises[${j}].space`, `ورقة العمل — التمرين ${j + 1}: عدد السطور لازم رقم صحيح.`);
    }
  });
  if (p?.answer_key !== undefined && !Array.isArray(p.answer_key)) {
    err(list, i, t, 'worksheet', 'payload.answer_key', 'ورقة العمل: نموذج الإجابة لازم يكون قائمة.');
  }
}

function checkStory(list, p, i, t) {
  if (!isText(p?.title)) err(list, i, t, 'story', 'payload.title', 'الحكاية: العنوان ناقص.');
  if (!Array.isArray(p?.scenes) || p.scenes.length < 3) {
    err(list, i, t, 'story', 'payload.scenes', 'الحكاية: لازم ٣ مشاهد على الأقل.');
    return;
  }
  p.scenes.forEach((s, j) => {
    if (!isText(s?.text)) err(list, i, t, 'story', `payload.scenes[${j}].text`, `الحكاية — المشهد ${j + 1}: النص ناقص.`);
    if (!SCENES.includes(s?.scene)) {
      err(list, i, t, 'story', `payload.scenes[${j}].scene`, `الحكاية — المشهد ${j + 1}: الخلفية لازم واحدة من: ${SCENES.join('، ')}.`);
    }
  });
}

const CHECKERS = {
  lesson: checkLesson, prep: checkPrep, deck: checkDeck,
  exam: checkExam, game: checkGame, worksheet: checkWorksheet, story: checkStory,
};

// ---------- التحقق الكامل ----------
export function validateBundle(bundle) {
  const errors = [];
  if (!bundle || typeof bundle !== 'object') {
    return { ok: false, errors: [{ message: 'الملف مش JSON صالح.' }], summary: null, normalized: null };
  }
  if (bundle.format !== BUNDLE_FORMAT) {
    errors.push({ message: `الملف مش حزمة محتوى: المتوقع "${BUNDLE_FORMAT}".` });
  }
  if (bundle.version !== BUNDLE_VERSION) {
    errors.push({ message: `نسخة الحزمة ${bundle.version ?? 'غير مذكورة'} — التطبيق بيفهم النسخة ${BUNDLE_VERSION} بس.` });
  }
  for (const k of ['subject', 'grade', 'title']) {
    if (!isText(bundle.curriculum?.[k])) {
      errors.push({ field: `curriculum.${k}`, message: `بيانات المنهج: ${k === 'subject' ? 'المادة' : k === 'grade' ? 'الصف' : 'العنوان'} ناقص.` });
    }
  }
  if (!Array.isArray(bundle.lessons) || !bundle.lessons.length) {
    errors.push({ field: 'lessons', message: 'الحزمة مفيهاش دروس.' });
    return { ok: false, errors, summary: null, normalized: null };
  }
  if (bundle.lessons.length > 200) {
    errors.push({ field: 'lessons', message: 'أقصى عدد دروس في الحزمة ٢٠٠.' });
  }

  const seen = new Map();
  const counts = { lessons: 0, items: 0, by_kind: {} };
  const normalized = [];

  bundle.lessons.forEach((lesson, i) => {
    const title = text(lesson?.title);
    if (!isText(title)) {
      err(errors, i, '', '', 'title', `الدرس رقم ${i + 1}: العنوان ناقص.`);
      return;
    }
    const key = stripAr(title).replace(/\s+/g, '-').slice(0, 120);
    if (seen.has(key)) {
      err(errors, i, title, '', 'title', `عنوان مكرر — نفس الدرس «${seen.get(key)}» موجود فوق.`);
      return;
    }
    seen.set(key, title);

    const items = lesson?.items;
    if (!items || typeof items !== 'object' || !Object.keys(items).length) {
      err(errors, i, title, '', 'items', `الدرس «${title}»: مفيهوش أي مخرج.`);
      return;
    }
    for (const kind of Object.keys(items)) {
      if (!BUNDLE_KINDS.includes(kind)) {
        err(errors, i, title, kind, `items.${kind}`, `الدرس «${title}»: نوع غير معروف "${kind}". الأنواع المسموحة: ${BUNDLE_KINDS.join('، ')}.`);
        continue;
      }
      const item = items[kind];
      if (!item || typeof item !== 'object' || !item.payload || typeof item.payload !== 'object') {
        err(errors, i, title, kind, `items.${kind}.payload`, `${KIND_AR[kind]} للدرس «${title}»: مفيش محتوى.`);
        continue;
      }
      if (['exam', 'game', 'worksheet'].includes(kind) && (!item.spec || typeof item.spec !== 'object')) {
        err(errors, i, title, kind, `items.${kind}.spec`, `${KIND_AR[kind]} للدرس «${title}»: المواصفات (spec) ناقصة.`);
      }
      if (item.spec && typeof item.spec === 'object') {
        for (const [sk, sv] of Object.entries(item.spec)) {
          if (sv !== null && typeof sv === 'object') {
            err(errors, i, title, kind, `items.${kind}.spec.${sk}`, `${KIND_AR[kind]} للدرس «${title}»: قيمة المواصفات «${sk}» لازم تكون نص أو رقم.`);
          }
        }
      }
      CHECKERS[kind](errors, item.payload, i, title);
      counts.items += 1;
      counts.by_kind[kind] = (counts.by_kind[kind] || 0) + 1;
    }

    counts.lessons += 1;
    normalized.push({
      title,
      lesson_key: key,
      page_from: Number.isInteger(lesson?.page_from) ? lesson.page_from : null,
      page_to: Number.isInteger(lesson?.page_to) ? lesson.page_to : null,
      items: Object.fromEntries(
        Object.entries(items)
          .filter(([k, v]) => BUNDLE_KINDS.includes(k) && v?.payload && typeof v.payload === 'object')
          .map(([k, v]) => [k, { spec: v.spec && typeof v.spec === 'object' ? v.spec : null, payload: v.payload }])
      ),
    });
  });

  return { ok: errors.length === 0, errors, summary: counts, normalized };
}

// نص الخطأ بالعربي للعرض
export function errorLine(e) {
  // رسايل الأنواع بتبدأ باسم النوع أصلاً، فمابنكررهوش في المقدمة
  const where = e.lesson ? `الدرس «${e.lesson}»` : (e.lesson_index !== undefined ? `الدرس رقم ${e.lesson_index + 1}` : '');
  return where ? `${where}: ${e.message}` : e.message;
}
