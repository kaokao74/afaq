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
