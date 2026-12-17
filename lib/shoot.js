// ===========================================================
// «صوّر الدرس»: صور صفحات من الموبايل → نص → خطة درس.
// الحساب كله هنا نقي (من غير شبكة) عشان يتست بسهولة،
// والمسار بيستخدمه في التحقق والقص والتجميع.
// ===========================================================

export const MAX_PAGES = 6;      // أكتر من كده بيعدّي وقت الدالة
export const MAX_CHARS_PER_PAGE = 6000;

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// data:image/jpeg;base64,....  →  { mime, base64 }
export function parseDataUrl(value) {
  const s = String(value || '').trim();
  const m = s.match(/^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return null;
  const base64 = m[2].replace(/\s+/g, '');
  if (base64.length < 64) return null;
  return { mime: m[1].toLowerCase(), base64 };
}

// الصور اللي هتتبعت: صح، وبحد أقصى MAX_PAGES، ومن غير تكرار
export function pickImages(list, max = MAX_PAGES) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const img = parseDataUrl(raw);
    if (!img) continue;
    const key = img.base64.slice(0, 96) + ':' + img.base64.length;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(img);
    if (out.length >= max) break;
  }
  return out;
}

// النص اللي طلع من الصور: صفحة صفحة، وبنشيل الصفحات الفاضية
export function mergeTexts(texts = []) {
  const pages = texts
    .map((t, i) => ({ page_number: i + 1, content: clean(t).slice(0, MAX_CHARS_PER_PAGE) }))
    .filter((p) => p.content.length >= 40);
  return {
    pages,
    count: pages.length,
    chars: pages.reduce((n, p) => n + p.content.length, 0),
  };
}

// عنوان مبدئي من أول سطر معقول في النص
export function titleFromText(text, fallback = 'درس من صور') {
  const first = String(text || '')
    .split(/[\n.،]/)
    .map((s) => clean(s))
    .find((s) => s.length >= 6 && s.length <= 60);
  return first || fallback;
}
