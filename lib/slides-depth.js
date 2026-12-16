// ===========================================================
// عمق العرض: كل سلايد لازم يكون معاه كلام المعلم (ملاحظات المحاضر)
// وفكرة صورة توضيحية، والترتيب يبدأ بمحتوى الدرس.
// الحساب كله من السلايدات نفسها، والملخص اللي في الصفحة بياخد منه.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

export const MIN_NOTES_CHARS = 80;

export function normalizeSlides(deck = {}) {
  const slides = (Array.isArray(deck.slides) ? deck.slides : []).map((s, i) => ({
    index: i + 1,
    layout: s?.layout || 'bullets',
    title: clean(s?.title),
    bullets: (Array.isArray(s?.bullets) ? s.bullets : []).map(clean).filter(Boolean),
    notes: clean(s?.notes),
    image: clean(s?.image || s?.imagePrompt),
  }));

  const content = slides.filter((s) => !['cover', 'agenda', 'end'].includes(s.layout));
  const withNotes = content.filter((s) => s.notes.length >= MIN_NOTES_CHARS).length;
  const withNotesAll = slides.filter((s) => s.notes.length >= MIN_NOTES_CHARS).length;
  const withImages = content.filter((s) => s.image).length;
  const notesChars = content.reduce((n, s) => n + s.notes.length, 0);

  return {
    slides,
    content,
    total: slides.length,
    contentCount: content.length,
    withNotes,
    withNotesAll,
    withImages,
    avgNotesChars: content.length ? Math.round(notesChars / content.length) : 0,
    contentComplete: content.length > 0 && withNotes >= Math.ceil(content.length * 0.7),
    complete: slides.length > 0 && withNotesAll === slides.length,
  };
}
