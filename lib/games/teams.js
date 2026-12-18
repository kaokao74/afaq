// ===========================================================
// فرق الألعاب: ٢–٦ فرق بأسماء وألوان، ونقاط بتتحرك بينهم.
// كلها دوال نقية — صفر موديل، وصفر شبكة، وقابلة للتست.
// ===========================================================

export const TEAM_COLORS = ['#B93263', '#2F6FD0', '#E08A1E', '#1F9D6B', '#7C4DD6', '#0E93A8'];
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 6;
export const DEFAULT_POINTS = 10;

// أسماء الفرق: بنشيل الفاضي، ونقصّل على ٦، ولو أقل من ٢ بنكمّل افتراضي
export function normalizeTeams(raw) {
  const list = (Array.isArray(raw) ? raw : [])
    .map((t, i) => {
      const name = typeof t === 'string' ? t : String(t?.name || '');
      const clean = name.trim();
      return clean ? { name: clean.slice(0, 24), color: (t && t.color) || TEAM_COLORS[i % TEAM_COLORS.length] } : null;
    })
    .filter(Boolean)
    .slice(0, MAX_TEAMS);
  while (list.length < MIN_TEAMS) {
    const i = list.length;
    list.push({ name: i === 0 ? 'الفريق الأول' : 'الفريق الثاني', color: TEAM_COLORS[i % TEAM_COLORS.length] });
  }
  return list;
}

export function emptyScores(teams) {
  return normalizeTeams(teams).map(() => 0);
}

// إضافة نقاط لفريق: بترجّع مصفوفة جديدة (مفيش تحويل في المكان)
export function addPoints(scores, turn, points) {
  const list = Array.isArray(scores) ? scores.slice() : [];
  const i = Number(turn) || 0;
  if (i < 0 || i >= list.length) return list;
  const p = Number(points);
  list[i] = (Number(list[i]) || 0) + (Number.isFinite(p) ? p : 0);
  return list;
}

export function nextTurn(turn, count) {
  const n = Math.max(1, Number(count) || 1);
  return ((Number(turn) || 0) + 1) % n;
}

// الفايز: أعلى نتيجة. التعادل بيرجّع كل المتعادلين
export function winnersOf(scores) {
  const list = Array.isArray(scores) ? scores.map((s) => Number(s) || 0) : [];
  if (!list.length) return { best: 0, indexes: [] };
  const best = Math.max(...list);
  const indexes = list.map((s, i) => (s === best ? i : -1)).filter((i) => i >= 0);
  return { best, indexes };
}

export function winnerLabel(teams, scores) {
  const names = normalizeTeams(teams).map((t) => t.name);
  const { best, indexes } = winnersOf(scores);
  if (!indexes.length) return { title: 'انتهت اللعبة', best, names: [] };
  const winners = indexes.map((i) => names[i]);
  return {
    title: winners.length > 1 ? `تعادل: ${winners.join(' و ')}` : `الفريق الفائز: ${winners[0]}`,
    best,
    names: winners,
    indexes,
  };
}

// نقاط السؤال: قيمة الخلية لو موجودة، وإلا النقاط الافتراضية
export function pointsFor(item, settings = {}) {
  const base = Number(settings.points) || DEFAULT_POINTS;
  const own = Number(item && item.points);
  return Number.isFinite(own) && own > 0 ? own : base;
}
