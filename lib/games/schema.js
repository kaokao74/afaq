// ===========================================================
// سكيما الألعاب: عنصر واحد بيخدم كل الميكانيكيات
// كل لعبة = spec { title, mechanic, settings, items[] }
// العنصر: { id, prompt, answer, options[{id,label,correct}], pairs[{left,right}], steps[] }
// ===========================================================

export const MECHANICS = {
  tap: { label: 'اختار الإجابة الصح', hint: 'سؤال و٤ اختيارات' },
  tf: { label: 'صح ولا خطأ', hint: 'جملة والطالب يحكم' },
  match: { label: 'وصّل الأزواج', hint: 'مصطلح ← تعريف' },
  sort: { label: 'رتّب في الصناديق', hint: 'كل عنصر يروح لصنفه' },
  order: { label: 'رتّب التسلسل', hint: 'الخطوات بالترتيب الصح' },
  memory: { label: 'اقلب وطابق', hint: 'ذاكرة بمصطلحاتها' },
  build: { label: 'كوّن القيمة', hint: 'رتّب القطع لتكوين الإجابة' },
  quiz: { label: 'برنامج المسابقات', hint: 'لوحة فئات وخلايا مضاعفة وفرق' },
  cards: { label: 'كروت الدرس', hint: 'لوحة كروت بمستويات ونقط' },
  race: { label: 'سباق المعرفة', hint: 'سباق 3D، الإجابة الصح = نيترو' },
  space: { label: 'إجابات الفضاء', hint: 'اضرب كويكب الإجابة الصح' },
  platformer: { label: 'مغامرة القفز', hint: 'منصّات وبوابات أسئلة' },
  map: { label: 'مستكشف الخرائط', hint: 'دوس على العلامة وجاوب' },
  escape3d: { label: 'غرفة الهروب 3D', hint: 'افتح الأقفال بالأسئلة' },
  tower: { label: 'دفاع البرج', hint: 'وقّع الأعداء بالإجابات' },
  escape: { label: 'غرفة الهروب', hint: '٣-٦ أقفال ومؤقّت وكود خروج' },
  words: { label: 'ألعاب الكلمات', hint: 'بحث وخمّن ومتقاطعة' },
};

export const THEMES = {
  pink: { label: 'وردي (أُفُق)', bg: '#FDF2F6', card: '#FFFFFF', accent: '#B93263', accent2: '#E24E7F', ink: '#191316' },
  teal: { label: 'أخضر مزرق', bg: '#EEF8F7', card: '#FFFFFF', accent: '#0E7C7B', accent2: '#17A2A0', ink: '#12201F' },
  sand: { label: 'رملي', bg: '#FDF6EC', card: '#FFFFFF', accent: '#9A5B13', accent2: '#C98128', ink: '#221A10' },
  navy: { label: 'كحلي', bg: '#EEF1F9', card: '#FFFFFF', accent: '#2B3A8F', accent2: '#4658C4', ink: '#141A33' },
};

export const DIFFICULTY = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

export const DEFAULT_SETTINGS = {
  count: 8,
  timer: 30,      // ثانية لكل سؤال (0 = بدون مؤقّت)
  attempts: 1,    // محاولات لكل سؤال
  difficulty: 'medium',
  theme: 'pink',
  lang: 'ar',
};

const uid = (i) => `i${i + 1}`;

// بنحوّل أي مصدر (لصق / خطة درس / Excel / موديل) لشكل واحد
export function normalizeItems(raw = []) {
  const out = [];
  raw.forEach((r, i) => {
    if (!r) return;
    const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
    if (!prompt) return;

    let options = [];
    const rawOpts = r.options || r.choices || [];
    if (Array.isArray(rawOpts)) {
      options = rawOpts
        .map((o, j) => (typeof o === 'string'
          ? { id: `o${j}`, label: o.trim(), correct: false }
          : { id: o.id || `o${j}`, label: String(o.label || o.text || '').trim(), correct: Boolean(o.correct) }))
        .filter((o) => o.label);
    }

    const answer = String(r.answer ?? r.correct ?? '').trim();
    if (answer) {
      // لو الإجابة نص موجود في الاختيارات، علّمها
      const hit = options.find((o) => o.label === answer);
      if (hit) hit.correct = true;
      else if (!options.length) options = [];
    }

    const pairs = Array.isArray(r.pairs)
      ? r.pairs.map((p) => ({ left: String(p.left || '').trim(), right: String(p.right || '').trim() })).filter((p) => p.left && p.right)
      : [];

    const steps = Array.isArray(r.steps)
      ? r.steps.map((s) => String(s).trim()).filter(Boolean)
      : [];

    out.push({
      id: r.id || uid(i),
      prompt,
      answer,
      options,
      pairs,
      steps,
      image: r.image || null,
      audio: r.audio || null,
    });
  });
  return out;
}

// بنجهز اللعبة حسب الميكانيكية: بنولّد الاختيارات/القطع اللي الشاشة محتاجاها
export function buildRound(spec) {
  const items = normalizeItems(spec.items || []);
  const s = { ...DEFAULT_SETTINGS, ...(spec.settings || {}) };
  const count = Math.max(3, Math.min(Number(s.count) || 8, items.length || 8));
  const picked = items.slice(0, count);

  if (spec.mechanic === 'match' || spec.mechanic === 'memory') {
    const pairs = [];
    picked.forEach((it) => {
      if (it.pairs.length) pairs.push(...it.pairs);
      else if (it.options.some((o) => o.correct)) {
        const right = it.options.find((o) => o.correct).label;
        pairs.push({ left: it.prompt, right });
      }
    });
    return { ...spec, settings: s, items: picked, pairs: pairs.slice(0, Math.max(4, Number(s.count) || 8)) };
  }

  if (spec.mechanic === 'order') {
    return { ...spec, settings: s, items: picked.filter((it) => it.steps.length >= 3) };
  }

  if (spec.mechanic === 'sort') {
    // الأصناف = الاختيارات الصح بتاعة العناصر (زي: نبات / حيوان)
    const bins = [...new Set(picked.map((it) => it.answer).filter(Boolean))];
    return { ...spec, settings: s, items: picked, bins };
  }

  return { ...spec, settings: s, items: picked };
}

// تصحيح: بترجّع true/false
export function isCorrect(item, answer, mechanic) {
  if (mechanic === 'tf') {
    const want = String(item.answer || '').trim();
    return String(answer).trim() === want;
  }
  if (mechanic === 'tap' || mechanic === 'quiz') {
    const correct = item.options.find((o) => o.correct);
    return Boolean(correct) && String(answer) === correct.id;
  }
  if (mechanic === 'build' || mechanic === 'order') {
    const want = item.steps.length ? item.steps : [item.answer];
    return JSON.stringify(answer) === JSON.stringify(want);
  }
  return String(answer).trim() === String(item.answer).trim();
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
