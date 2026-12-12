// ===========================================================
// تحويل لينك الفيديو لنوع + مفتاح
// بندعم YouTube (عادي/مختصر/Shorts/Embed) ولينك MP4 مباشر
// ===========================================================

const YT = [
  /(?:youtube\.com\/watch\?[^#]*v=)([\w-]{6,})/i,
  /youtu\.be\/([\w-]{6,})/i,
  /youtube\.com\/embed\/([\w-]{6,})/i,
  /youtube\.com\/shorts\/([\w-]{6,})/i,
  /youtube\.com\/live\/([\w-]{6,})/i,
];

export function parseVideoUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return { error: 'الصق لينك الفيديو الأول' };
  if (!/^https?:\/\//i.test(url)) return { error: 'اللينك لازم يبدأ بـ https://' };

  for (const re of YT) {
    const m = url.match(re);
    if (m) return { provider: 'youtube', video_key: m[1] };
  }

  if (/^https?:\/\/[^\s]+\.mp4(\?[^\s]*)?$/i.test(url)) {
    return { provider: 'file', video_key: url };
  }

  return { error: 'مش عارف نوع اللينك. حط لينك YouTube أو لينك ملف .mp4 مباشر.' };
}

export function embedSrc(v) {
  if (!v) return '';
  if (v.provider === 'youtube') return `https://www.youtube-nocookie.com/embed/${v.video_key}`;
  return v.video_key;
}

export function providerLabel(provider) {
  return provider === 'youtube' ? 'YouTube' : 'ملف MP4';
}
