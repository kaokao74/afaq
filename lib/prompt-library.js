// ===========================================================
// مكتبة الأوامر — جمل جاهزة المعلم ينسخها للمساعد
// مفيش أي توليد هنا: نصوص ثابتة + تعبئة الفراغات على الجهاز
// ===========================================================

// الفراغات اللي بتتملي من اللي المعلم كتبه فوق
export const FIELDS = ['lesson', 'subject', 'grade'];

export const GROUPS = [
  { id: 'plan', label: 'تحضير' },
  { id: 'questions', label: 'أسئلة وامتحانات' },
  { id: 'activity', label: 'أنشطة الفصل' },
  { id: 'students', label: 'التعامل مع الطلاب' },
  { id: 'parents', label: 'أولياء الأمور' },
  { id: 'manage', label: 'إدارة الفصل' },
];

export const LIBRARY = [
  {
    id: 'plan-5e', group: 'plan', title: 'خطة درس بنموذج 5E',
    body: 'اعمل لي خطة درس لمادة {{subject}} لصف {{grade}} عن «{{lesson}}» بنموذج 5E: تهيئة، استكشاف، شرح، تطبيق، تقييم. كل مرحلة بالدقايق وبأمثلة من الواقع المصري.',
  },
  {
    id: 'plan-terms', group: 'plan', title: 'توزيع المنهج على الترم',
    body: 'قسّم منهج {{subject}} لصف {{grade}} على أسابيع الترم الدراسي المصري، مع مراعاة الإجازات، واكتب لكل أسبوع الدرس وأهم هدف واحد.',
  },
  {
    id: 'plan-week', group: 'plan', title: 'تحضير أسبوع كامل',
    body: 'اعمل تحضير أسبوع كامل لمادة {{subject}} لصف {{grade}} عن وحدة «{{lesson}}»: خمس حصص، كل حصة بهدف وأسلوب شرح وواجب.',
  },
  {
    id: 'plan-slow', group: 'plan', title: 'تبسيط لنصف الفصل المتأخر',
    body: 'اشرح «{{lesson}}» في {{subject}} لصف {{grade}} بشرح مبسّط جدًا لطلاب مستواهم ضعيف: خطوة خطوة، بمثال محسوس، وبدون أي كلمة صعبة من غير تفسير.',
  },
  {
    id: 'plan-objectives', group: 'plan', title: 'أهداف الدرس بصيغة قابلة للقياس',
    body: 'اكتب أهداف درس «{{lesson}}» لمادة {{subject}} لصف {{grade}} بصيغة قابلة للقياس: كل هدف بفعل واضح ومعيار نجاح تعرف منه الطالب فهم ولا لأ.',
  },
  {
    id: 'q-mcq', group: 'questions', title: 'أسئلة اختيار من متعدد',
    body: 'اعمل ١٠ أسئلة اختيار من متعدد عن «{{lesson}}» في {{subject}} لصف {{grade}}، أربع اختيارات لكل سؤال، وأعلن الإجابة الصح، وخلي المشتتات من الأخطاء الشائعة الحقيقية.',
  },
  {
    id: 'q-tf', group: 'questions', title: 'صح وخطأ مع التصحيح',
    body: 'اعمل ١٠ عبارات صح وخطأ عن «{{lesson}}» في {{subject}} لصف {{grade}}، وللعبارة الخطأ اكتب الصياغة الصح.',
  },
  {
    id: 'q-exam', group: 'questions', title: 'امتحان قصير في الحصة',
    body: 'اعمل امتحان قصير عن «{{lesson}}» في {{subject}} لصف {{grade}} لمدة ١٥ دقيقة: ٥ اختيار من متعدد و٣ مقالي قصير، مع نموذج إجابة وتوزيع الدرجات.',
  },
  {
    id: 'q-levels', group: 'questions', title: 'أسئلة على ثلاث مستويات',
    body: 'اعمل أسئلة عن «{{lesson}}» في {{subject}} لصف {{grade}} على ثلاث مستويات: تذكّر، فهم، تطبيق. خمسة أسئلة لكل مستوى بالإجابات.',
  },
  {
    id: 'q-mistakes', group: 'questions', title: 'الأخطاء الشائعة وعلاجها',
    body: 'اكتب أشهر الأخطاء اللي بيعملها طلاب صف {{grade}} في «{{lesson}}» في مادة {{subject}}، وسبب كل خطأ، وسؤال قصير يكشفه.',
  },
  {
    id: 'q-homework', group: 'questions', title: 'واجب بيت متدرج',
    body: 'اعمل واجب بيت عن «{{lesson}}» في {{subject}} لصف {{grade}}: ٣ أسئلة سهلة، ٣ متوسطة، وسؤال تفكير واحد، مع الإجابات.',
  },
  {
    id: 'a-warmup', group: 'activity', title: 'تهيئة خمس دقايق',
    body: 'اعمل تهيئة خمس دقايق لحصة {{subject}} لصف {{grade}} عن «{{lesson}}»: سؤال يشد الانتباه، ونشاط سريع على السبورة.',
  },
  {
    id: 'a-group', group: 'activity', title: 'نشاط جماعي في مجموعات',
    body: 'اعمل نشاط جماعي عن «{{lesson}}» في {{subject}} لصف {{grade}}: تقسيم الأدوار، المطلوب من كل مجموعة، وطريقة تقييم الشغل في ١٠ دقايق.',
  },
  {
    id: 'a-game', group: 'activity', title: 'لعبة صفية على السبورة',
    body: 'اعمل لعبة صفية عن «{{lesson}}» في {{subject}} لصف {{grade}} تتلعب في ١٠ دقايق بقواعد بسيطة، وتخلي كل الطلاب يشاركوا.',
  },
  {
    id: 'a-exit', group: 'activity', title: 'تذكرة خروج آخر الحصة',
    body: 'اعمل تذكرة خروج عن «{{lesson}}» في {{subject}} لصف {{grade}}: ثلاثة أسئلة سريعة تعرف منها مين فهم ومين محتاج مراجعة.',
  },
  {
    id: 'a-real', group: 'activity', title: 'ربط الدرس بالحياة',
    body: 'اربط «{{lesson}}» في {{subject}} لصف {{grade}} بحياة الطالب اليومية في مصر: ثلاث أمثلة قريبة منهم، وسؤال يخليهم يفكروا.',
  },
  {
    id: 's-shy', group: 'students', title: 'طالب خجول مش بيشارك',
    body: 'عندي طالب في صف {{grade}} خجول ومش بيشارك في حصة {{subject}}. اعمل لي خطة أسبوعين تدريجية تخليني أدمجه من غير ما أحوجه، بأفعال أقدر أعملها في الحصة.',
  },
  {
    id: 's-weak', group: 'students', title: 'مجموعة متأخرة في القراءة',
    body: 'عندي مجموعة في صف {{grade}} متأخرة في القراءة. اعمل لي خطة علاج ٤ أسابيع، ١٠ دقايق كل حصة، بأنشطة بسيطة ومعيار تقدم واضح.',
  },
  {
    id: 's-talk', group: 'students', title: 'كلامي مع طالب مش مذاكر',
    body: 'اكتب لي كلام أقول لطالب في صف {{grade}} مش بيعمل الواجب: يبدأ بفهم مش بعقاب، ويخلص بخطوة واحدة متفق عليها معاه.',
  },
  {
    id: 's-praise', group: 'students', title: 'مدح محدد يفرق',
    body: 'اعمل لي ٥ جمل مدح محددة أقولها لطلاب صف {{grade}}، كل واحدة تذكر الفعل نفسه مش الطالب عمومًا.',
  },
  {
    id: 'p-weekly', group: 'parents', title: 'رسالة أسبوعية لأولياء الأمور',
    body: 'اكتب رسالة قصيرة لأولياء أمور صف {{grade}} عن أسبوع {{subject}}: اللي اتاخد، واللي جاي، وحاجة واحدة يعملوها في البيت. بلهجة محترمة وقصيرة.',
  },
  {
    id: 'p-concern', group: 'parents', title: 'رسالة بخصوص مستوى طالب',
    body: 'اكتب رسالة لولي أمر طالب في صف {{grade}} مستواه نزل في {{subject}}: بدون لوم، بثلاث ملاحظات محددة، وطلب تعاون واضح.',
  },
  {
    id: 'p-meeting', group: 'parents', title: 'دعوة اجتماع أولياء أمور',
    body: 'اكتب دعوة لاجتماع أولياء أمور صف {{grade}}: الموعد والسبب واللي هيتكلم فيه، وجملة تشجع الحضور.',
  },
  {
    id: 'm-rules', group: 'manage', title: 'قواعد الفصل في خمس جمل',
    body: 'اكتب خمس قواعد قصيرة لفصل {{grade}} بصياغة إيجابية (اعمل كذا) بدل (ما تعملش كذا)، وكل قاعدة بسببها في سطر.',
  },
  {
    id: 'm-plan-b', group: 'manage', title: 'خطة بديلة لو الحصة باظت',
    body: 'اعمل خطة بديلة لحصة {{subject}} لصف {{grade}} لو الشرح مالوش نتيجة: ثلاث خطوات أنفذها في آخر ١٠ دقايق وأنا واقف في الفصل.',
  },
  {
    id: 'm-reflect', group: 'manage', title: 'مراجعة الحصة بعد ما تخلص',
    body: 'اعمل لي قائمة أسئلة قصيرة أراجع بيها حصة {{subject}} بعد ما تخلص، تساعدني أقرر أعدّل إيه الحصة الجاية.',
  },
];

// تعبئة الفراغات — بتسيب اللي مكتوب لو الخانة فاضية
export function fillPrompt(body, values = {}) {
  return String(body || '').replace(/\{\{(\w+)\}\}/g, (m, key) => {
    const v = values[key];
    const clean = typeof v === 'string' ? v.trim() : '';
    return clean ? clean : m;
  });
}

export function filterPrompts(list = LIBRARY, { q = '', group = '' } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  return (Array.isArray(list) ? list : []).filter((p) => {
    if (group && p.group !== group) return false;
    if (!needle) return true;
    return `${p.title} ${p.body}`.toLowerCase().includes(needle);
  });
}

export function groupLabel(id) {
  const g = GROUPS.find((x) => x.id === id);
  return g ? g.label : '';
}
