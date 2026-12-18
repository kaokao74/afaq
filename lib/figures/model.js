// ===========================================================
// رسمة لكل سلايد — من محتوى السلايد نفسه، من غير أي موديل ومن غير فلوس
//
// الفكرة: بدل ما السلايد تبقى نص وفراغ، بنقرا محتواها ونختار نوع رسمة
// يناسب نوع المحتوى:
//   مكان/جغرافيا  → خريطة مصر المبسّطة وعليها المحافظات المذكورة
//   أرقام         → رسم بياني بالأعمدة (أو رقم كبير لو رقم واحد)
//   خطوات/مراحل   → خط زمني بالأسهم
//   دورة/تكرار    → دائرة مغلقة
//   مقارنة        → لوحتين جنب بعض
//   تعريف/قائمة   → خريطة مفاهيم (المصطلح في النص، والبنود حواليه)
// كل حاجة بتتولّد بالكود: مجانية ١٠٠٪، فورية، ومفيش أي اختراع لمعلومة
// مش موجودة في نص السلايد.
// ===========================================================
import { GOVERNORATE_PINS, PLACE_ALIASES } from './egypt-shape.js';

export const FIGURE_KINDS = ['map', 'bars', 'stat', 'steps', 'cycle', 'compare', 'concept', 'motif'];

export const FIGURE_LABEL = {
  map: 'الخريطة',
  bars: 'أرقام الدرس',
  stat: 'رقم مهم',
  steps: 'الخطوات',
  cycle: 'دورة',
  compare: 'مقارنة',
  concept: 'خريطة المفاهيم',
  motif: '',
};

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const arDigits = (v) => String(v ?? '').replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

// الأرقام العربية-الهندية بتتحول لأرقام لاتينية عشان نقدر نحسبها
const AR = '٠١٢٣٤٥٦٧٨٩';
export const toLatinDigits = (v) => String(v ?? '').replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));

// تطبيع خفيف لأسماء الأماكن (ة/ه، أ/ا، ى/ي، تشكيل)
export function normPlace(v) {
  return clean(v)
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

// ===========================================================
// ١) الأرقام اللي في السلايد
// ===========================================================
const UNIT = '(?:٪|%|بالمية|في المية|مليون|مليار|ألف|آلاف|كيلومتر|كيلو|كم|متر|سنتيمتر|سم|كجم|كيلوجرام|لتر|درجة|سنة|سنوات|عام|أعوام|يوم|أيام|ساعة|ساعات|دقيقة|دقائق|نوع|أنواع|مرات|أضعاف)?';
const NUM_RE = new RegExp('([٠-٩0-9][٠-٩0-9.,٫٬]*)\\s*' + UNIT, 'g');

function shortLabel(text, max = 20) {
  const t = clean(text).replace(/^[-•\s]+/, '').replace(/[.،:؛]+$/, '');
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return (at > 8 ? cut.slice(0, at) : cut).trim() + '…';
}

// بنطلع الأرقام من البنود: كل بند فيه رقم واحد → عنصر واحد
export function numericItems(bullets = []) {
  const out = [];
  for (const raw of Array.isArray(bullets) ? bullets : []) {
    const text = clean(raw);
    if (!text) continue;
    NUM_RE.lastIndex = 0;
    const m = NUM_RE.exec(text);
    if (!m) continue;
    const token = m[0];
    const digits = toLatinDigits(m[1]).replace(/[٫٬,]/g, '.');
    const value = Number.parseFloat(digits);
    if (!Number.isFinite(value) || value <= 0) continue;
    const unit = clean(token.replace(m[1], '')).trim();
    const label = shortLabel(text.replace(token, ' '), 28);
    if (!label) continue;
    out.push({ label, value, display: clean(token) });
  }
  return out;
}

// ===========================================================
// ٢) الأماكن اللي في السلايد
// ===========================================================
const PLACE_KEYS = Object.keys(GOVERNORATE_PINS).map((k) => ({ key: k, norm: normPlace(k) }))
  .concat(Object.entries(PLACE_ALIASES).map(([alias, canonical]) => ({ key: canonical, norm: normPlace(alias) })));

export function placesIn(text) {
  const hay = normPlace(text);
  const found = [];
  for (const p of PLACE_KEYS) {
    if (!p.norm || p.norm.length < 4) continue;
    if (hay.includes(p.norm) && !found.includes(p.key)) found.push(p.key);
  }
  // الأطول الأول (عشان «شمال سيناء» تسبق «سيناء»)
  return found.sort((a, b) => b.length - a.length).slice(0, 4);
}

// ===========================================================
// ٣) اختيار نوع الرسمة من كلمات المحتوى
// ===========================================================
const RE = {
  map: /خريطة|خرايط|يقع|تقع|موقع|محافظ|حدود|يجاور|دلتا|وادي|نهر|بحر|قارة|دولة|مدن|مدينة|شمال|جنوب|شرق|غرب|جغراف/,
  mapHard: /خريطة|خرايط|محافظ|جغراف|موقع|دلتا|وادي/,
  cycle: /دورة|دائرة|دايره|يتكرر|بتتكرر|يعيد|بتعيد|تعود|بترجع|رحلة الماء|التبخر|النتح|تدور/,
  steps: /خطوات|مراحل|أولًا|اولا|ثانيا|ثانيًا|ثالثا|ثالثًا|ثم\b|بعد كده|بعد ذلك|نبدأ|يبدأ|تبدأ|عملية|طريقة|كيف/,
  stepStrong: /خطوات|مراحل|طريقة|كيف/,
  stepMark: /^(?:أولًا|اولا|أولا|ثانيًا|ثانيا|ثالثًا|ثالثا|رابعًا|رابعا|خامسًا|خامسا|ثم\b|بعد كده|بعد ذلك|أخيرًا|اخيرا)/,
  compare: /الفرق|مقارنة|مقارنه|يقارن|أما|اما|بينما|في حين|ميزات|عيوب|أوجه الشبه|اوجه الشبه|الاختلاف|مميزات/,
  numbers: /رسم بياني|أعمدة|اعمده|نسبة|نسب|إحصاء|احصاء|أرقام|ارقام|بيانات/,
};

const isContrast = (b) => /أما|اما|بينما|في حين|على عكس|بينما/.test(String(b || ''));

function splitContrast(text) {
  const parts = clean(text).split(/\s*(?:أما|اما|بينما|في حين|على عكس)\s*/);
  if (parts.length < 2) return null;
  const left = clean(parts[0]);
  const right = clean(parts.slice(1).join(' ')).replace(/^(?:ف|فهي|فهو|فإن|فان)\s+/, '');
  if (!left || !right) return null;
  return { left, right };
}

function sidesFromTitle(title) {
  const t = clean(title);
  const m = t.match(/بين\s+(.{2,30}?)\s+و\s*(.{2,30})$/);
  if (!m) return null;
  const a = clean(m[1]).replace(/[.،:؛]+$/, '');
  const b = clean(m[2]).replace(/[.،:؛]+$/, '');
  if (!a || !b || a.length > 26 || b.length > 26) return null;
  return [a, b];
}

// بند على شكل «العنوان: التفصيل» — شائع في المقارنات والجداول
function colonGroups(bullets) {
  const pairs = bullets.map((b) => {
    const i = b.search(/[:：]/);
    if (i < 3) return null;
    const head = clean(b.slice(0, i));
    const tail = clean(b.slice(i + 1));
    return head && tail ? { head, tail } : null;
  }).filter(Boolean);
  if (pairs.length < 2) return null;
  const heads = [...new Set(pairs.map((p) => p.head))];
  if (heads.length < 2) return null;
  const [a, b] = heads;
  const sideA = pairs.filter((p) => p.head === a).map((p) => shortLabel(p.tail, 22));
  const sideB = pairs.filter((p) => p.head === b).map((p) => shortLabel(p.tail, 22));
  if (!sideA.length || !sideB.length) return null;
  return [
    { name: shortLabel(a, 16), items: sideA.slice(0, 3) },
    { name: shortLabel(b, 16), items: sideB.slice(0, 3) },
  ];
}

// بنشيل اسم الجناح من أول البند عشان ميتكررش في اللوحة
// («السطحية موجودة في الأنهار» واللوحة اسمها «السطحية»)
function dropSubject(text, sideName) {
  const t = clean(text);
  const words = clean(sideName).split(' ').filter((w) => w.length > 3);
  for (const w of words.reverse()) {
    const stripped = t.replace(new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+'), '');
    if (stripped !== t && stripped.length > 8) return stripped;
  }
  return t;
}

// ===========================================================
// ٤) بناء الرسمة
// ===========================================================
function conceptFigure(title, bullets, center) {
  const nodes = bullets.slice(0, 5).map((b) => shortLabel(b, 40));
  return { kind: 'concept', title: FIGURE_LABEL.concept, center: shortLabel(center || title, 26), items: nodes };
}

export function figureForSlide(input = {}) {
  const layout = clean(input.layout) || 'bullets';
  const title = clean(input.title);
  const bullets = (Array.isArray(input.bullets) ? input.bullets : []).map(clean).filter(Boolean);
  const image = clean(input.image);

  // الغلاف والختام: زخرفة بس، مفيش محتوى يتحوّل لرسمة
  if (layout === 'cover' || layout === 'end') return { kind: 'motif', title: '' };

  if (!bullets.length) return { kind: 'motif', title: '' };

  const text = `${title} ${bullets.join(' ')} ${image}`;
  const places = placesIn(text);
  const nums = numericItems(bullets);

  // سلايد تقويم سريع: كارت فيه عدد الأسئلة وأول سؤالين — أوضح من رسمة مفاهيم
  if (layout === 'check') {
    return {
      kind: 'stat',
      title: FIGURE_LABEL.stat,
      value: arDigits(bullets.length),
      label: 'أسئلة سريعة',
      items: [],
    };
  }

  // (١) خريطة: محافظة أو مكان اتذكر بالاسم
  if (places.length && (RE.map.test(text) || RE.mapHard.test(title))) {
    return {
      kind: 'map',
      title: FIGURE_LABEL.map,
      caption: 'المحافظات المذكورة في السلايد',
      pins: places.map((name) => ({ name, at: GOVERNORATE_PINS[name] })),
    };
  }

  // (٢) خطوات: فيه ترتيب صريح في الكلام (أولًا/ثانيًا/خطوات) — ده أقوى من أي إشارة تانية
  const ordered = bullets.filter((b) => RE.stepMark.test(b)).length >= 2 || RE.stepStrong.test(title);
  if (ordered && bullets.length >= 2) {
    return { kind: 'steps', title: FIGURE_LABEL.steps, items: bullets.slice(0, 6).map((b, i) => ({ n: i + 1, label: shortLabel(b, 30) })) };
  }

  // (٣) دورة بتتكرر
  if (RE.cycle.test(text) && bullets.length >= 2) {
    return { kind: 'cycle', title: FIGURE_LABEL.cycle, center: shortLabel(title, 24), items: bullets.slice(0, 5).map((b) => shortLabel(b, 20)) };
  }

  // (٤) عملية أو طريقة من غير ترقيم صريح
  if (RE.steps.test(text) && bullets.length >= 2) {
    return { kind: 'steps', title: FIGURE_LABEL.steps, items: bullets.slice(0, 6).map((b, i) => ({ n: i + 1, label: shortLabel(b, 30) })) };
  }

  // (٥) مقارنة: لازم يكون فيه مقابلة صريحة في الكلام (أما/بينما) أو
  // بنود على شكل «عنوان: تفصيل». مفيش تقسيم عشوائي للنص على جنبين،
  // لأن ده بيخلي الرسمة تقول حاجة مش موجودة في السلايد.
  if (bullets.length >= 2) {
    const split = bullets.map(splitContrast);
    const names = sidesFromTitle(title) || ['الأول', 'الثاني'];
    if (split.filter(Boolean).length >= 2) {
      const lefts = split.filter(Boolean).slice(0, 3).map((p) => shortLabel(dropSubject(p.left, names[0]), 24));
      const rights = split.filter(Boolean).slice(0, 3).map((p) => shortLabel(dropSubject(p.right, names[1]), 24));
      return {
        kind: 'compare',
        title: FIGURE_LABEL.compare,
        sides: [{ name: names[0], items: lefts }, { name: names[1], items: rights }],
      };
    }
    const cols = colonGroups(bullets);
    if (cols && RE.compare.test(title)) {
      return { kind: 'compare', title: FIGURE_LABEL.compare, sides: [{ name: names[0], items: cols[0].items }, { name: names[1], items: cols[1].items }] };
    }
  }

  // (٥) أرقام: عمودين رقم على الأقل، أو رقم واحد كبير
  if (nums.length >= 2) {
    const max = Math.max(...nums.map((n) => n.value));
    return {
      kind: 'bars',
      title: FIGURE_LABEL.bars,
      items: nums.slice(0, 5).map((n) => ({ ...n, ratio: max > 0 ? n.value / max : 0 })),
    };
  }
  if (nums.length === 1) {
    const rest = bullets.filter((b) => !b.includes(nums[0].display)).slice(0, 3).map((b) => shortLabel(b, 30));
    return { kind: 'stat', title: FIGURE_LABEL.stat, value: nums[0].display, label: nums[0].label, items: rest };
  }

  // (٦) الافتراضي: خريطة مفاهيم من البنود نفسها
  const center = layout === 'term' && input.term ? clean(input.term) : title;
  return conceptFigure(title, bullets, center);
}

// زخرفة الغلاف والختام: نفس الشكل في الويب وفي الـpptx
export function motifFigure(seed = '') {
  const n = Math.abs(String(seed).split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % 3;
  return { kind: 'motif', title: '', variant: n };
}

// ===========================================================
// عنوان السلايد: لو طويل بنصغّره درجة بدل ما ياخد ٣ سطور أو يتقص
// القياس على عدد الحروف عشان النتيجة تبقى واحدة في الويب والـPDF
// ===========================================================
export function titleSizeClass(text) {
  const n = String(text || '').length;
  if (n > 48) return ' dk-title--xl';
  if (n > 30) return ' dk-title--l';
  return '';
}
