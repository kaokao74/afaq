// ===========================================================
// عمق الحكاية: كل مشهد معاه سؤال تقييم وإجابته، وجملة راوي، وكلمة جديدة.
// الحكاية اللي من غير سؤال مش بتحقق حاجة — الطالب بيتفرج وخلاص.
// العدّ كله من المشاهد نفسها، والصفحة بتعرض نفس الأرقام.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

export const SCENES = ['sun', 'tree', 'river', 'house', 'bird', 'moon', 'school', 'market', 'mountain', 'sea', 'rain', 'star'];

// سؤال «إجابته نعم/لا» مش بيقيس فهم — بنرفضه ونطلب سؤال حقيقي
const YES_NO = /^(هل\s|ايه رأيك|ينفع|ممكن)/;

export function normalizeStory(story = {}) {
  const raw = Array.isArray(story.scenes) ? story.scenes : [];
  const scenes = raw
    .map((s, i) => ({
      index: i + 1,
      text: clean(s?.text),
      scene: SCENES.includes(String(s?.scene || '')) ? String(s.scene) : 'sun',
      ask: clean(s?.ask || s?.question),
      answer: clean(s?.answer),
      teacherLine: clean(s?.teacherLine || s?.narration),
      word: clean(s?.word),
      wordMeaning: clean(s?.wordMeaning || s?.meaning),
    }))
    .filter((s) => s.text);

  const withAsk = scenes.filter((s) => s.ask && s.answer && !YES_NO.test(s.ask)).length;
  const withNarration = scenes.filter((s) => s.teacherLine.length >= 30).length;
  const words = scenes.filter((s) => s.word && s.wordMeaning).length;

  return {
    title: clean(story.title),
    moral: clean(story.moral),
    scenes,
    total: scenes.length,
    withAsk,
    withNarration,
    words,
    complete: scenes.length > 0 && withAsk === scenes.length,
  };
}

// ===========================================================
// جاهزية الحكاية قبل الحصة: كل مشهد فيه كلام المعلم، سؤال، إجابة،
// وكلمة جديدة بمعناها. الناقص بيتقال بالاسم مشهد مشهد.
// ===========================================================
export function storyReadiness(story = {}) {
  const s = normalizeStory(story);
  const gaps = [];
  if (!s.title) gaps.push('الحكاية مفيهاش عنوان');
  if (!s.moral) gaps.push('مفيش درس مستفاد في الآخر');
  if (s.total < 5) gaps.push(`المشاهد ${s.total} — أقل من ٥`);

  const perScene = [];
  const words = new Map();
  s.scenes.forEach((sc) => {
    const missing = [];
    if (!sc.teacherLine || sc.teacherLine.length < 30) missing.push('كلام المعلم');
    if (!sc.ask) missing.push('سؤال');
    else if (!sc.answer) missing.push('إجابة السؤال');
    else if (YES_NO.test(sc.ask)) missing.push('سؤال بإجابة نعم/لا');
    if (!sc.word) missing.push('كلمة جديدة');
    else if (!sc.wordMeaning) missing.push('معنى الكلمة');
    if (sc.word) words.set(sc.word.trim(), (words.get(sc.word.trim()) || 0) + 1);
    if (missing.length) perScene.push({ index: sc.index, missing, text: sc.text.slice(0, 60) });
  });

  for (const { index, missing } of perScene) gaps.push(`مشهد ${index}: ناقص ${missing.join(' + ')}`);
  const repeated = [...words.entries()].filter(([, n]) => n > 1).map(([w]) => w);
  if (repeated.length) gaps.push(`كلمة جديدة متكررة: ${repeated.join(' · ')}`);

  return {
    ready: gaps.length === 0,
    gaps,
    perScene,
    summary: { scenes: s.total, withQuestion: s.withAsk, withTeacherLine: s.withNarration, words: s.words },
  };
}
