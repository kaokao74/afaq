// ===========================================================
// نموذج العرض الواحد اللي المعاينة والـ.pptx بيقروا منه الاتنين.
// السلايدات بتتقسّم وبتتوزّع على أشكال مختلفة حسب المحتوى،
// عشان ميبقاش كل سلايد نفس الشكل ونفس الفراغ.
// ===========================================================
import { ar } from './format.js';
import { figureForSlide, motifFigure } from './figures/model.js';

export const MAX_BULLETS = 5;
const LONG = 95;
const MAX_CHARS = 230;

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// عناوين ممنوعة: تحية أو كلام عن العرض نفسه، مش محتوى الدرس
const BAD_TITLE = /^(أهلا|أهلاً|اهلا|اهلاً|مرحبا|مرحباً|السلام عليكم|هاي|hello|hi\b)|يا شباب|يا طلاب|أهلاً بيكوا|اهلا بيكوا|نبدأ الدرس|عرض تقديمي|سلايد|العرض ده/i;

function isBadTitle(t) {
  const s = clean(t);
  if (!s) return true;
  if (BAD_TITLE.test(s)) return true;
  // كلمة واحدة عادية زي «الملخص» أو «الواجب» عادي — بس مش كلمة تحية
  return s.length < 4;
}

// لو العنوان وحش، بنطلع عنوان من أول بند في المحتوى نفسه
function headingFrom(bullets, fallback = 'محتوى الدرس') {
  const first = clean(bullets[0] || '');
  if (!first) return fallback;
  const words = first.split(/\s+/).slice(0, 6).join(' ');
  return words.replace(/[.،:؛]+$/, '') || fallback;
}

// تصحيحات إملائية للعناوين اللي بتيجي من الموديل
const LABEL_FIXES = [
  [/تقيم/g, 'تقييم'],
  [/أهداف/g, 'أهداف'],
  [/المقارنه/g, 'المقارنة'],
  [/تطبيق عملى/g, 'تطبيق عملي'],
];
const fixLabels = (t) => LABEL_FIXES.reduce((acc, [re, to]) => acc.replace(re, to), clean(t));

const stripChatty = (t) => clean(t).replace(/يا شباب|يا طلاب|يا جماعة/g, '').replace(/\s{2,}/g, ' ').trim();


function bulletsOf(list) {
  return (Array.isArray(list) ? list : [])
    .map((b) => clean(b).replace(/^[-•\s]+/, ''))
    .filter(Boolean)
    .map((b) => (b.length > MAX_CHARS ? b.slice(0, MAX_CHARS - 1).trimEnd() + '…' : b));
}

// تقسيم البنود على سلايدات: أقصى ٥ بنود، وأقل لو البنود طويلة
function chunk(list) {
  const out = [];
  let cur = [];
  const limitFor = (arr) => (arr.some((b) => b.length > LONG) ? 3 : MAX_BULLETS);
  for (const b of list) {
    const lim = limitFor([...cur, b]);
    if (cur.length && cur.length >= lim) { out.push(cur); cur = []; }
    cur.push(b);
  }
  if (cur.length) out.push(cur);
  return out;
}

function has(list, words) {
  const t = list.join(' ').toLowerCase();
  return words.some((w) => t.includes(w));
}

// الشكل بيتحدد من المحتوى نفسه
function pickLayout(title, bullets) {
  const t = String(title || '').toLowerCase();
  const joined = bullets.join(' ');
  if (/نشاط|تجربة|تطبيق/.test(t)) return 'activity';
  if (/تقييم|اختبر|أسئلة سريعة|امتحان سريع/.test(t)) return 'check';
  if (/واجب/.test(t)) return 'homework';
  if (/ملخص|خلاصة|تقييم/.test(t)) return 'summary';
  if (bullets.length === 1 && /[:：]/.test(bullets[0])) return 'term';
  if (/مثال|أمثلة/.test(t) || /^مثال/.test(joined)) return 'example';
  if (bullets.length >= 5 && bullets.length <= 8 && bullets.every((b) => b.length <= 70)) return 'twoCol';
  return 'bullets';
}

function sectionSlides(title, bullets, notes, image) {
  const cleanBullets = bulletsOf(bullets).map(stripChatty);
  const safeTitle = isBadTitle(title) ? headingFrom(cleanBullets) : fixLabels(title);
  const parts = chunk(cleanBullets);
  return parts.map((group, i) => {
    const layout = pickLayout(title, group);
    const slide = {
      layout,
      title: safeTitle || 'محتوى الدرس',
      bullets: group,
      notes: clean(notes),
      image: clean(image),
    };
    if (layout === 'term') {
      const [head, ...rest] = group[0].split(/[:：]/);
      slide.term = clean(head);
      slide.definition = clean(rest.join(':'));
      slide.bullets = [];
    }
    // رسمة السلايد بتتولّد من محتواها هي — بالكود، من غير موديل ومن غير فلوس
    slide.figure = figureForSlide({
      layout,
      title: slide.title,
      bullets: slide.term ? [slide.term, slide.definition] : slide.bullets,
      image: slide.image,
      term: slide.term,
    });
    if (i > 0) slide.continued = true;
    return slide;
  });
}

// المدخل: { title, subject, grade, teacher, school, date, sections:[{title,bullets,notes}] }
export function buildDeck(input = {}) {
  const title = clean(input.title) || 'عرض الدرس';
  const subject = clean(input.subject);
  const grade = clean(input.grade);
  const teacher = clean(input.teacher);
  const school = clean(input.school);
  const date = clean(input.date);

  const sections = (input.sections || [])
    .map((s) => ({ title: clean(s.title), bullets: bulletsOf(s.bullets), notes: clean(s.notes), image: clean(s.image) }))
    .filter((s) => s.bullets.length);

  const agendaItems = sections.map((s) => (isBadTitle(s.title) ? headingFrom(s.bullets) : s.title)).filter(Boolean).slice(0, 8);

  // الغلاف والخطة والختام المعلم بيقف عليهم ويتكلم، فبياخدوا كلام معلم برضه
  const firstHeading = agendaItems[0] || title;
  const coverNotes = clean(
    `أبدأ الحصة بتحية سريعة وسؤال: «${title}» — إيه اللي تعرفه عنه من حياتك؟ وبعدين أقول للفصل: النهاردة هنتكلم عن ${title}${subject ? ` في مادة ${subject}` : ''}${grade ? `، الصف ${grade}` : ''}، وأول حاجة هنبدأ بيها: ${firstHeading}.`
  );
  const agendaNotes = clean(
    `أعرض خطة الحصة قبل ما نبدأ: ${agendaItems.join('، ')}. أقول سطر واحد عن كل عنصر، وأسأل الطلبة لو حابين نبدأ بحاجة منهم.`
  );
  const endNotes = clean(
    `أقفل الحصة بسؤالين: إيه أهم حاجة خدناها النهاردة في ${title}؟ وفين هنستخدمها في حياتنا؟ وأذكّر الفصل بالواجب وأشكرهم على المشاركة.`
  );

  const slides = [{ layout: 'cover', title, notes: coverNotes, figure: motifFigure(title) }];
  if (agendaItems.length >= 3) slides.push({ layout: 'agenda', title: 'الخطة', items: agendaItems, notes: agendaNotes });

  for (const s of sections) slides.push(...sectionSlides(s.title, s.bullets, s.notes, s.image));

  if (slides.length < 3) {
    // محتوى قليل: بنكبّر الخط بدل مانسيب سلايد فاضية
    slides.push({ layout: 'bullets', title: 'نفكر مع بعض', bullets: ['إيه أهم حاجة خدناها النهاردة؟', 'فين نستخدمها في حياتنا؟'], notes: endNotes });
  }

  slides.push({ layout: 'end', title: 'شكرًا', line: 'أسئلة؟', notes: endNotes, figure: motifFigure('end') });

  return {
    title,
    subject,
    grade,
    teacher,
    school,
    date,
    subtitle: [subject, grade].filter(Boolean).join(' · '),
    slides: slides.map((s, i) => ({ ...s, index: i + 1, total: slides.length })),
  };
}

export const slideFooter = (s) => (s.total ? `سلايد ${ar(s.index)} من ${ar(s.total)}` : '');
