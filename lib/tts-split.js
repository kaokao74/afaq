// ===========================================================
// تقسيم صوت واحد لعدة مقاطع — بندوّر على فترات الصمت الطويلة
// الفكرة: نداء TTS واحد لكل فيديو، وبعدين نقصّه على عدد السلايدات
// ===========================================================

// بيرجّع فترات الصمت (بالبايت/العيّنة) في إشارة صوت
export function findSilences(data, sampleRate, { threshold = 0.012, minMs = 180 } = {}) {
  const minLen = Math.floor((sampleRate * minMs) / 1000);
  const out = [];
  let start = -1;
  for (let i = 0; i < data.length; i += 1) {
    const quiet = Math.abs(data[i]) < threshold;
    if (quiet && start === -1) start = i;
    else if (!quiet && start !== -1) {
      if (i - start >= minLen) out.push({ start, end: i, len: i - start });
      start = -1;
    }
  }
  if (start !== -1 && data.length - start >= minLen) {
    out.push({ start, end: data.length, len: data.length - start });
  }
  return out;
}

// بنختار n-1 فاصل من أطول فترات الصمت (مرتبين حسب المكان)
export function pickSplits(silences, parts) {
  const need = Math.max(0, parts - 1);
  if (!need) return [];
  const inner = silences.filter((s) => s.start > 0 && s.end < Infinity);
  const sorted = [...inner].sort((a, b) => b.len - a.len).slice(0, need);
  return sorted
    .map((s) => Math.round((s.start + s.end) / 2))
    .sort((a, b) => a - b);
}

// لو مفيش صمت كفاية: نقسم بالتساوي على طول الصوت
export function fallbackSplits(totalSamples, parts) {
  const out = [];
  for (let i = 1; i < parts; i += 1) out.push(Math.round((totalSamples * i) / parts));
  return out;
}

// بنحوّل نقاط التقسيم لمقاطع [start,end) مع هامش صغير
export function rangesFromSplits(totalSamples, splits, { padMs = 60, sampleRate = 24000 } = {}) {
  const pad = Math.floor((sampleRate * padMs) / 1000);
  const points = [0, ...splits, totalSamples];
  const ranges = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const start = Math.max(0, points[i] - (i === 0 ? 0 : pad));
    const end = Math.min(totalSamples, points[i + 1] + (i === points.length - 2 ? 0 : pad));
    if (end - start > sampleRate * 0.15) ranges.push([start, end]);
  }
  return ranges;
}

// الدالة الكاملة: من إشارة صوت واحدة لعدد مقاطع مطلوب
export function splitForSlides(data, sampleRate, parts, opts = {}) {
  const silences = findSilences(data, sampleRate, opts);
  let splits = pickSplits(silences, parts);
  let usedFallback = false;
  if (splits.length !== parts - 1) {
    splits = fallbackSplits(data.length, parts);
    usedFallback = true;
  }
  return { ranges: rangesFromSplits(data.length, splits, { sampleRate }), usedFallback, silences: silences.length };
}
