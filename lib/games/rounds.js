// ===========================================================
// محرك الجولات للألعاب السريعة: صح/خطأ، وصّل، رتّب في الصناديق.
// دوال نقية: بتحوّل محتوى الدرس لجولة قابلة للعب + بتحكم على الإجابة.
// ===========================================================

export const ROUND_POINTS = 10;

const clean = (v) => String(v ?? '').trim();

export function tfValue(answer) {
  const a = clean(answer).toLowerCase();
  if (['صح', 'ص', 'true', 'نعم'].includes(a)) return 'صح';
  if (['خطأ', 'خطا', 'غلط', 'false', 'لا'].includes(a)) return 'خطأ';
  return '';
}

export function prepare(spec = {}) {
  const mechanic = spec.mechanic || 'tf';
  const settings = { count: 8, timer: 0, points: ROUND_POINTS, ...(spec.settings || {}) };
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const title = clean(spec.title) || 'لعبة الدرس';
  const points = Math.max(1, Number(settings.points) || ROUND_POINTS);
  const limit = Math.max(2, Number(settings.count) || 8);

  if (mechanic === 'match') {
    const pairs = [];
    raw.forEach((r) => {
      if (!r) return;
      if (Array.isArray(r.pairs) && r.pairs.length) {
        r.pairs.forEach((p) => { if (clean(p.left) && clean(p.right)) pairs.push({ left: clean(p.left), right: clean(p.right) }); });
        return;
      }
      const answer = clean(r.answer) || (Array.isArray(r.options) ? clean((r.options.find((o) => o && o.correct) || {}).label) : '');
      const prompt = clean(r.prompt || r.q || r.text);
      if (prompt && answer) pairs.push({ left: prompt, right: answer });
    });
    const picked = pairs.slice(0, Math.max(2, Math.min(limit, pairs.length)));
    return { mechanic, title, timer: Number(settings.timer) || 0, points, pairs: picked, total: picked.length * points };
  }

  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = clean(r.prompt || r.q || r.question || r.text);
      const answer = clean(r.answer) || (Array.isArray(r.options) ? clean((r.options.find((o) => o && o.correct) || {}).label) : '');
      if (!prompt || !answer) return null;
      return { id: String(r.id || `r${i + 1}`), prompt, answer, hint: clean(r.hint) };
    })
    .filter(Boolean);

  if (mechanic === 'tf') {
    const picked = items
      .map((it) => ({ ...it, value: tfValue(it.answer) }))
      .filter((it) => it.value)
      .slice(0, limit);
    return { mechanic, title, timer: Number(settings.timer) || 0, points, items: picked, total: picked.length * points };
  }

  // رتّب في الصناديق: الصناديق = التصنيفات المتكررة (أو كل التصنيفات لو قليلة)
  const all = items.slice(0, limit);
  const counts = new Map();
  all.forEach((it) => counts.set(it.answer, (counts.get(it.answer) || 0) + 1));
  let bins = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([b]) => b);
  if (bins.length < 2) bins = [...new Set(items.map((i) => i.answer))].slice(0, 4);
  return { mechanic: 'sort', title, timer: Number(settings.timer) || 0, points, items: all, bins, total: all.length * points };
}

export const judgeTf = (item, value) => tfValue(value) !== '' && tfValue(value) === item.value;
export const judgeSort = (item, bin) => clean(bin) === clean(item.answer);
export const judgePair = (pair, other) => Boolean(pair && other) && clean(pair.right) === clean(other.right);
