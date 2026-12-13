// ===========================================================
// وضع تجريبي: مخرجات جاهزة عشان التطبيق يشتغل قبل ما تجيب مفتاح API
// كل الدوال بتحاول تلبس المخرجات على المدخلات، عشان التجربة تبقى واقعية
// ===========================================================

const L = (p) => p.lesson || p.concept || 'الدرس';
const S = (p) => p.subject || 'المادة';
const G = (p) => p.grade || 'الصف';

function lessonDemo(p) {
  const dur = Number(p.duration) || 45;
  const a = Math.round(dur * 0.1);
  const b = Math.round(dur * 0.35);
  const c = Math.round(dur * 0.3);
  const d = Math.max(dur - a - b - c, 5);
  return {
    title: `خطة درس: ${L(p)} — ${S(p)}، ${G(p)}`,
    objectives: [
      `يتعرّف الطالب مفهوم ${L(p)} بشكل واضح`,
      `يميّز ${L(p)} من خلال أمثلة من حياته`,
      `يحل ٣ مسائل على ${L(p)} لوحده`,
    ],
    steps: [
      { title: 'تهيئة', minutes: a, detail: `سؤال من حياتهم يفتح موضوع ${L(p)}، وربطه بحاجة شافوها.` },
      { title: 'شرح', minutes: b, detail: `اشرح ${L(p)} على السبورة بمثال واحد بسيط، خطوة خطوة، واسأل وسط الشرح.` },
      { title: 'نشاط ثنائي', minutes: c, detail: 'قسّم الفصل أزواج، كل زوج يحل تمرينين، وبعدها صحّحوا مع بعض.' },
      { title: 'تدريب وتقييم سريع', minutes: d, detail: '٣ أسئلة فردية على الورق، وتجميع الأخطاء الشائعة في آخر دقيقتين.' },
    ],
    activity: { title: 'نشاط: اشرح لزميلك', detail: 'كل طالب يشرح الفكرة لزميله في دقيقة، والزملاء يقيّمون الشرح بعلامة من ٣.' },
    assessment: {
      title: 'تقييم سريع',
      items: [`اسأل: إيه أهم فكرة في ${L(p)}؟`, 'مسألة واحدة قصيرة على السبورة', 'سؤال «فين ممكن نغلط؟»'],
    },
    materials: ['السبورة', 'ورق وقلم', 'أي أدوات بسيطة موجودة في الفصل'],
    homework: `٣ مسائل على ${L(p)}، ومسألة إضافية للتلاميذ اللي خلّصوا بدري.`,
    notes: 'ده مخرج تجريبي (demo). بعد ما تضيف مفتاح API الرد هيبقى مبني على منهجك الحقيقي.',
  };
}

function examDemo(p) {
  const mcq = Number(p.mcq) || 0;
  const tf = Number(p.tf) || 0;
  const essay = Number(p.essay) || 0;
  const qs = [];
  for (let i = 0; i < mcq; i++) {
    qs.push({
      type: 'mcq',
      difficulty: i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard',
      text: `سؤال ${i + 1}: أي العبارات دي صح بخصوص ${L(p)}؟`,
      options: ['العبارة الأولى', 'العبارة التانية', 'العبارة التالتة', 'العبارة الرابعة'],
      answer: 'العبارة الأولى',
      explain: `الإجابة النموذجية مبنية على تعريف ${L(p)} في الدرس. (مخرج تجريبي)`,
      page: 1,
    });
  }
  for (let i = 0; i < tf; i++) {
    qs.push({
      type: 'tf',
      difficulty: i % 2 === 0 ? 'easy' : 'medium',
      text: `عبارة ${i + 1}: ${L(p)} بيتغير حسب الحالة.`,
      options: ['صح', 'خطأ'],
      answer: 'صح',
      explain: 'شرح مختصر للإجابة. (مخرج تجريبي)',
      page: 1,
    });
  }
  for (let i = 0; i < essay; i++) {
    qs.push({
      type: 'essay',
      difficulty: 'hard',
      text: `اشرح ${L(p)} في فقرة، وضرب مثال من حياتك.`,
      answer: `العناصر المتوقعة: تعريف ${L(p)} + مثال صحيح + استخدام المصطلح بشكل سليم.`,
      explain: 'وزّع الدرجة على العناصر التلاتة.',
      page: 1,
    });
  }
  return {
    title: `امتحان: ${L(p)} — ${S(p)}، ${G(p)}`,
    questions: qs,
    notes: 'مخرج تجريبي (demo). الأسئلة الحقيقية هتتولد من نص منهجك.',
  };
}

function gameDemo(p) {
  const count = Number(p.count) || 8;
  if (p.gameType === 'match') {
    const pairs = Array.from({ length: Math.min(count, 6) }, (_, i) => ({
      left: `مصطلح ${i + 1} في ${L(p)}`,
      right: `تعريف المصطلح ${i + 1}`,
    }));
    return { title: `لعبة مطابقة: ${L(p)}`, type: 'match', pairs };
  }
  const questions = Array.from({ length: count }, (_, i) => ({
    q: `سؤال ${i + 1}: إيه الصح في ${L(p)}؟`,
    options: ['الاختيار الأول', 'الاختيار التاني', 'الاختيار التالت', 'الاختيار الرابع'],
    answer: i % 4,
  }));
  return { title: `لعبة ${L(p)}`, type: p.gameType || 'mcq', questions };
}

function worksheetDemo(p) {
  const count = Number(p.count) || 6;
  return {
    title: `ورقة عمل: ${L(p)} — ${G(p)}`,
    instructions: 'حل التمارين في المساحات الفاضية، واكتب خطواتك.',
    exercises: Array.from({ length: count }, (_, i) => ({
      text: `${i + 1}) تمرين على ${L(p)} رقم ${i + 1}.`,
      space: i < 3 ? 2 : 3,
    })),
    answer_key: Array.from({ length: count }, (_, i) => `إجابة التمرين ${i + 1}`),
  };
}

function simplifyDemo(p) {
  return {
    title: `تبسيط: ${L(p)}`,
    simple: `${L(p)} ببساطة هو فكرة بتشرح إزاي حاجة بتشتغل. خدها خطوة واحدة في المرة.`,
    analogy: 'زي ما بتقسّم بيتزا بين أصحابك — كل واحد بياخد جزء، والمجموع بيفضل نفس البيتزا.',
    example: `مثال: لو عندنا ٢ ونصيبنا ١، يبقى معانا نص. ولو قسّمناها ٤، خدنا ٢ من ٤ — نفس الكمية.`,
    check: { question: `إيه الفرق بين ${L(p)} والحاجة اللي شبهه؟`, answer: 'الإجابة في الفرق في التعريف نفسه.' },
  };
}


function slidesDemo(p) {
  const t = p.title || 'الدرس';
  return {
    title: t,
    slides: [
      { title: 'أهداف العرض', bullets: [`يفهم الطالب فكرة ${t}`, 'يميّز الأمثلة الصح من الغلط', 'يحل تمرين لوحده'] },
      { title: 'الفكرة الأساسية', bullets: [`تعريف ${t} بكلام بسيط`, 'مثال من حياة الطالب', 'الخطأ الشائع اللي بيتكرر'] },
      { title: 'مثال محلول', bullets: ['الخطوة الأولى: نحدد المعطيات', 'الخطوة التانية: نطبّق القاعدة', 'الخطوة التالتة: نتأكد من الإجابة'] },
      { title: 'نشاط سريع', bullets: ['كل طالب يحل تمرينين', 'نقارن الإجابات في مجموعات', 'نكتب الأخطاء الشائعة على السبورة'] },
      { title: 'ملخص وتقييم', bullets: ['أهم ٣ نقط في الدرس', 'سؤال تأكد سريع', 'الواجب: تمرين من الكتاب'] },
    ],
  };
}


function scriptDemo(p) {
  const topic = p.lesson || p.concept || 'الدرس';
  return {
    title: `فيديو شرح: ${topic}`,
    slides: [
      { title: `إيه هو ${topic}؟`, points: [`${topic} فكرة بنقابلها كل يوم`, 'هنفهمها بمثال بسيط', 'وفي الآخر هنعرف القاعدة'],
        narration: `أهلاً بيكم يا شباب. النهاردة هنشرح ${topic}. متقلقوش، الفكرة أبسط مما تتخيلوا، وهنبدأ بمثال من حياتنا اليومية.` },
      { title: 'التعريف', points: [`${topic} بنعرّفه بالكلام البسيط`, 'التعريف هو الأساس اللي هنبني عليه'],
        narration: `خلونا نبدأ بالتعريف. ${topic} هو فكرة أساسية في الدرس ده، ولما نفهمها صح، كل اللي جاي هيبقى سهل.` },
      { title: 'مثال محلول', points: ['الخطوة ١: نحدد المعطيات', 'الخطوة ٢: نطبّق القاعدة', 'الخطوة ٣: نتأكد من الإجابة'],
        narration: 'تعالوا نحل مثال مع بعض. أول حاجة بنشوف المعطيات، وبعدين نطبّق القاعدة خطوة خطوة، وفي الآخر بنراجع الإجابة عشان نتأكد إنها منطقية.' },
      { title: 'القاعدة', points: ['القاعدة في سطر واحد', 'بتنفع في كل المسائل'],
        narration: 'القاعدة ببساطة: بنطبّق نفس الخطوات كل مرة، ومهما اتغيرت المسألة، الطريقة واحدة.' },
      { title: 'خطأ شائع', points: ['أشهر غلطة في الدرس', 'إزاي نتجنبها'],
        narration: 'فيه غلطة كتير من الطلبة بيعملوها، وهي إنهم يستعجلوا في الخطوة التانية. خدوا وقتكم، وراجعوا كل خطوة.' },
      { title: 'تلخيص', points: ['أهم ٣ نقط', 'سؤال تأكيد سريع'],
        narration: 'خلاصة الدرس: فهمنا التعريف، حلّينا مثال، وعرفنا القاعدة والغلطة الشائعة. جرّبوا تحلوا سؤال لوحدكم دلوقتي.' },
    ],
  };
}

export function demoOutput(kind, params = {}) {
  switch (kind) {
    case 'lesson': return lessonDemo(params);
    case 'exam': return examDemo(params);
    case 'game': return gameDemo(params);
    case 'worksheet': return worksheetDemo(params);
    case 'simplify': return simplifyDemo(params);
    case 'slides': return slidesDemo(params);
    case 'script': return scriptDemo(params);
    default: return {};
  }
}

// رد الشات في الوضع التجريبي
export function demoChat({ question, ctx, subject, grade, curriculum }) {
  const first = ctx?.pages?.[0];
  const label = curriculum
    ? `${curriculum.subject || subject || ''} — ${curriculum.grade || grade || ''}`
    : null;

  if (first) {
    return `ده رد تجريبي (مفيش مفتاح API لسه).\n\nلقيت في ${label || 'المنهج'} نص قريب من سؤالك في صفحة ${first.page_number}:\n«${String(first.content).slice(0, 220)}…»`;
  }

  // مفيش منهج مفهرس أصلًا
  if (!curriculum) {
    return `مالقيتش ده في المنهج.\n\n(وضع تجريبي: مفيش منهج مفهرس للمادة «${subject || 'غير محددة'}» — «${grade || 'غير محدد'}» لسه. ارفع المنهج من لوحة الأدمن، أو ضيف مفتاح API في .env.local.)`;
  }

  // فيه منهج، بس مفيش صفحة فيها كلام يخص السؤال
  return `مالقيتش ده في المنهج.\n\nمنهج «${label}» مفهرس، بس مفيش صفحة فيها كلام يخص السؤال ده. جرّب صياغة تانية أو كلمة مفتاحية من الدرس.\n\n(وضع تجريبي: مفيش مفتاح API، فالرد مش بيتولّد من الموديل.)`;
}
