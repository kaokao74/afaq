// ===========================================================
// تجهيز سلايدات الفيديو من نص الدرس + تقدير المدة
// (بدون موديل: بنشتغل على السلايدات المحفوظة في lesson_scripts)
// ===========================================================

export const CHARS_PER_SECOND = 13.5;   // معدل قراءة عربي هادي
export const MIN_SLIDE_SECONDS = 2.5;
export const GAP_SECONDS = 0.28;

export function slideText(slide) {
  const narration = String(slide?.narration || '').trim();
  if (narration) return narration;
  const points = Array.isArray(slide?.points) ? slide.points : [];
  const title = String(slide?.title || '').trim();
  return [title, ...points].filter(Boolean).join('. ');
}

export function estimateSeconds(text) {
  const chars = String(text || '').length;
  return Math.max(MIN_SLIDE_SECONDS, Math.round((chars / CHARS_PER_SECOND) * 10) / 10);
}

// السلايدات → manifest (كل سلايد: عنوان + نقاط + نص الصوت + مدة متوقعة)
export function buildManifest(slides, { subject = '', grade = '', lesson = '' } = {}) {
  const list = Array.isArray(slides) ? slides : [];
  return list
    .map((s, i) => {
      const text = slideText(s);
      if (!text) return null;
      return {
        idx: i,
        kind: s.kind === 'cover' ? 'cover' : 'content',
        title: String(s.title || lesson || '').trim(),
        points: (Array.isArray(s.points) ? s.points : []).map((p) => String(p)).filter(Boolean).slice(0, 4),
        text,
        page: Number(s.page) || null,
        expectedSeconds: estimateSeconds(text),
      };
    })
    .filter(Boolean)
    .slice(0, 12);
}

export function totalSeconds(manifest, durations = []) {
  const n = manifest.length;
  if (!n) return 0;
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    total += Number(durations[i]) > 0 ? Number(durations[i]) : manifest[i].expectedSeconds;
    if (i < n - 1) total += GAP_SECONDS;
  }
  return Math.round(total * 10) / 10;
}

export function progressOf(done, total) {
  if (!total) return 0;
  return Math.min(85, 10 + Math.round((done * 75) / total));
}
