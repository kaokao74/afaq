// ===========================================================
// فحوص جودة مخرجات أُفُق — كلها حتمية، مفيش موديل، مفيش شبكة.
// بتاخد أي مخرج JSON (قديم أو جديد) + صفحات الكتاب، وبترجّع
// درجة من ١٠٠ بالأوزان اللي في eval-pack/rubric.json، وقائمة عيوب بالعربي.
// ===========================================================

const AR2L = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
export const toLatin = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => AR2L[d] || d);
export const ar = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

export function normAr(s) {
  return String(s ?? '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => AR2L[d] || d)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}
export const words = (s) => { const n = normAr(s); return n ? n.split(' ') : []; };
export const sentences = (s) => String(s ?? '').split(/[.!؟\n]+/).map((x) => x.trim()).filter(Boolean);
export function windows(text, size = 4) {
  const w = words(text); const out = [];
  for (let i = 0; i + size <= w.length; i += 1) out.push(w.slice(i, i + size).join(' '));
  return out;
}
const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const len = (v) => clean(v).length;

// ---------- فهرس صفحات الكتاب ----------
export function pageIndex(pages) {
  const map = new Map();
  for (const p of Array.isArray(pages) ? pages : []) {
    const n = Number(toLatin(p?.page_number ?? p?.page));
    if (!Number.isFinite(n)) continue;
    map.set(n, ` ${normAr(p?.content ?? p?.text ?? '')} `);
  }
  return map;
}

const onPage = (index, page, text) => {
  const hay = index.get(Number(page));
  if (!hay) return false;
  const w = windows(text);
  if (!w.length) return false;
  return w.some((win) => hay.includes(` ${win} `));
};

// ---------- جمع النصوص من كائن المخرج ----------
const CLAIM_KEYS = ['evidence', 'text', 'q', 'title', 'answer', 'explain', 'why', 'detail', 'teacherScript',
  'studentAction', 'successCriteria', 'narration', 'points', 'bullets', 'ask', 'moral', 'idea', 'instruction', 'hint'];

function walk(node, path, visit) {
  if (Array.isArray(node)) { node.forEach((v, i) => walk(v, `${path}[${i}]`, visit)); return; }
  if (node && typeof node === 'object') {
    visit(node, path);
    for (const [k, v] of Object.entries(node)) {
      if (v && typeof v === 'object') walk(v, `${path}.${k}`, visit);
    }
  }
}

function claimText(obj) {
  const parts = [];
  for (const k of CLAIM_KEYS) {
    const v = obj?.[k];
    if (typeof v === 'string') parts.push(v);
    else if (Array.isArray(v)) parts.push(v.filter((x) => typeof x === 'string').join(' '));
  }
  return parts.join(' ');
}

// ---------- ٣. صحة الإحالة للصفحة ----------
export function verifyCitations(output, pages) {
  const index = pageIndex(pages);
  const bad = []; const uncited = []; const cited = [];
  walk(output, '$', (obj, path) => {
    const raw = obj?.page ?? obj?.page_number;
    if (raw === undefined || raw === null || raw === '') { if (obj?.text || obj?.q || obj?.ask) uncited.push(path); return; }
    const n = Number(toLatin(raw));
    if (!Number.isFinite(n)) { bad.push({ path, page: raw, claim: '', reason: 'رقم الصفحة مش رقم' }); return; }
    cited.push({ path, page: n });
    if (!index.size) return; // مفيش صفحات: مش بنقدر نتحقق، بنسجّل بس
    const evidence = clean(obj?.evidence);
    const claim = evidence || claimText(obj);
    if (!claim) { bad.push({ path, page: n, claim: '', reason: 'فيه صفحة من غير أي كلام منسوب لها' }); return; }
    if (!onPage(index, n, claim)) {
      bad.push({ path, page: n, claim: claim.slice(0, 90), reason: evidence ? 'الاقتباس مش موجود في الصفحة دي' : 'كلام العنصر مش موجود في الصفحة دي' });
    }
  });
  return { pages: index.size, cited: cited.length, bad, uncited };
}

// أرقام وإحصاءات مش موجودة في صفحات الدرس خالص
export function unsourcedNumbers(output, pages) {
  const all = normAr((Array.isArray(pages) ? pages : []).map((p) => p?.content ?? p?.text ?? '').join(' '));
  const text = claimText(output) + ' ' + JSON.stringify(output ?? {});
  const out = [];
  const seen = new Set();
  for (const m of toLatin(text).matchAll(/(\d{2,})(?:\s*[%٪])?/g)) {
    const n = m[1];
    if (seen.has(n)) continue;
    seen.add(n);
    if (all.includes(n)) continue;
    out.push(n);
  }
  return out;
}

// ---------- ٦. الحساب ----------
function evalExpr(expr) {
  const t = toLatin(expr).replace(/×/g, '*').replace(/[÷]/g, '/').replace(/[−–—]/g, '-').replace(/,/g, '');
  if (!/^[\d\s+\-*/.()]+$/.test(t)) return null;
  try {
    const v = Function(`"use strict";return (${t})`)();
    return Number.isFinite(v) ? v : null;
  } catch { return null; }
}
export function arithmeticErrors(output) {
  const out = [];
  walk(output, '$', (obj) => {
    const text = claimText(obj);
    if (!text) return;
    const answer = clean(obj?.answer);
    // نمط «٤ + ٥ = ٩»
    for (const m of toLatin(text).matchAll(/(\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)/g)) {
      const got = evalExpr(`${m[1]}${m[2]}${m[3]}`);
      const said = Number(m[4]);
      if (got !== null && Math.abs(got - said) > 1e-9) out.push({ expr: `${m[1]} ${m[2]} ${m[3]} = ${m[4]}`, should: got });
    }
    // تمرين فيه عملية وإجابته رقم
    if (answer && /^[\d.]+$/.test(toLatin(answer))) {
      const m = toLatin(text).match(/(\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(\d+(?:\.\d+)?)/);
      if (m && !/=\s*\d/.test(toLatin(text))) {
        const got = evalExpr(`${m[1]}${m[2]}${m[3]}`);
        if (got !== null && Math.abs(got - Number(toLatin(answer))) > 1e-9) {
          out.push({ expr: `${m[1]} ${m[2]} ${m[3]}`, said: toLatin(answer), should: got });
        }
      }
    }
  });
  return out;
}

// ---------- ٧. الجاهزية ----------
const PLACEHOLDERS = ['اكتب هنا', 'هنا', '...', '…', 'TODO', 'TBD', 'xxx', 'لorem'];
const META = ['ده عرض تقديمي', 'هذا العرض', 'العرض التقديمي ده', 'في هذا الدرس سوف', 'أهلاً بيكوا', 'مرحبا', 'نبدأ الدرس', 'عرض تقديمي'];
export function readinessIssues(output) {
  const text = JSON.stringify(output ?? {});
  const issues = [];
  for (const p of PLACEHOLDERS) {
    if (p === 'هنا') continue;
    if (text.includes(p)) issues.push(`فيه مكان فاضي أو نقط: «${p}»`);
  }
  const noEnums = text.replace(/"[A-Za-z_]+"\s*:/g, '').replace(/"[a-z_]{2,}"/g, '');
  if (/[a-zA-Z]{3,}/.test(noEnums)) {
    issues.push('فيه كلام إنجليزي في نص المخرج');
  }
  if (/[0-9]/.test(text.replace(/"(?:page|marks|minutes|points|time|level|teams|space|index|n|total|score)"\s*:\s*\d+/g, ''))) {
    issues.push('فيه أرقام لاتينية في نص المخرج (المطلوب أرقام عربي-هندي)');
  }
  for (const m of META) if (text.includes(m)) issues.push(`كلام عن المخرج نفسه: «${m}»`);
  return issues;
}

// ---------- ٥. ملاءمة الصف ----------
export function gradeIssues(output, { band, gradeNum, subject }) {
  const issues = [];
  const texts = [];
  walk(output, '$', (obj) => { const t = claimText(obj); if (t) texts.push(t); });
  if (band === 'lower') {
    for (const t of texts) {
      for (const s of sentences(t)) {
        const n = words(s).length;
        if (n > 14) { issues.push(`جملة طويلة للصف الصغير (${ar(n)} كلمة): «${s.slice(0, 50)}»`); break; }
      }
    }
  }
  if (subject === 'رياضيات' && band === 'lower') {
    for (const m of toLatin(texts.join(' ')).matchAll(/\b(\d{3,})\b/g)) {
      issues.push(`رقم كبير على الصف الصغير: ${m[1]}`);
    }
  }
  return issues.slice(0, 8);
}

// ---------- فحوص لكل نوع ----------
const isFilled = (v) => clean(v).length > 0;

export function checkLesson(o, ctx = {}) {
  const d = []; const st = [];
  const objectives = Array.isArray(o?.objectives) ? o.objectives : [];
  const sections = Array.isArray(o?.sections) ? o.sections : [];
  const minutes = sections.reduce((n, s) => n + (Number(s?.minutes) || 0), 0);
  if (objectives.length < 3) st.push(`أهداف ${ar(objectives.length)} — المطلوب ٣ على الأقل`);
  if (sections.length < 3) st.push(`أقسام ${ar(sections.length)} — المطلوب ٣ على الأقل`);
  for (const [i, s] of sections.entries()) {
    if (len(s?.teacherScript) < 40) st.push(`قسم ${ar(i + 1)} («${clean(s?.title).slice(0, 20)}») سكربت المعلم قصير أو فاضي`);
    if (!isFilled(s?.studentAction)) st.push(`قسم ${ar(i + 1)} من غير studentAction`);
    if (!isFilled(s?.successCriteria)) st.push(`قسم ${ar(i + 1)} من غير successCriteria`);
  }
  if (ctx.duration && minutes && Math.abs(minutes - ctx.duration) > 2) st.push(`مجموع الدقايق ${ar(minutes)} والمدة ${ar(ctx.duration)}`);
  if (!isFilled(o?.homework)) st.push('مفيش واجب');
  if ((o?.misconceptions || []).length < 2) st.push('أخطاء شائعة أقل من ٢');
  if (!(o?.differentiation?.weak || []).length) st.push('مفيش نشاط للمتعثرين');
  if (!(o?.differentiation?.advanced || []).length) st.push('مفيش مهمة للمتفوقين');
  if (!(o?.assessment?.items || []).length) st.push('مفيش تقييم ختامي');

  // عمق
  const depth = [];
  if (len(o?.concept?.idea) < 80) depth.push('شرح المفهوم أقل من ٨٠ حرف');
  if (!isFilled(o?.concept?.example)) depth.push('مفيش مثال محلي للمفهوم');
  if (!isFilled(o?.workedExample)) depth.push('مفيش مثال محلول خطوة خطوة');
  if ((o?.questionLadder || []).length < 3) depth.push('مفيش سلسلة أسئلة متدرجة (٣ على الأقل)');
  if ((o?.vocab || []).length < 3) depth.push('مفيش مفردات الدرس (٣ على الأقل)');
  if (!(o?.exitTicket?.items || []).length) depth.push('مفيش تذكرة خروج');
  if (!isFilled(o?.boardWork)) depth.push('مفيش تنظيم للسبورة');

  const goals = objectives.map((x) => (typeof x === 'string' ? x : x?.text || ''));
  const vague = goals.filter((g) => /^(أن\s+)?(يفهم|يعرف|يدرك)/.test(clean(g)));
  if (vague.length) d.push(`${ar(vague.length)} هدف بفعل مش قابل للقياس (يفهم/يعرف)`);
  const skills = new Set(objectives.map((x) => x?.skill).filter(Boolean));
  if (skills.size === 1 && skills.has('تذكر')) d.push('كل الأهداف على مستوى التذكر');
  return { structure: st, depth, defects: d };
}

export function checkExam(o, ctx = {}) {
  const qs = Array.isArray(o?.questions) ? o.questions : [];
  const st = []; const d = []; const ans = [];
  if (!qs.length) st.push('مفيش أسئلة');
  const want = ctx.want || {};
  for (const t of ['mcq', 'tf', 'essay']) {
    if (want[t] && qs.filter((q) => q.type === t).length !== Number(want[t])) {
      st.push(`عدد ${t} ${ar(qs.filter((q) => q.type === t).length)} والمطلوب ${ar(want[t])}`);
    }
  }
  const ideas = new Map(); const texts = [];
  qs.forEach((q, i) => {
    const n = ar(i + 1);
    const text = clean(q?.text || q?.q);
    if (!text) st.push(`سؤال ${n} نصه فاضي`);
    if (texts.some((t) => jaccard(t, text) > 0.8)) ans.push(`سؤال ${n} مكرر بنفس صياغة سؤال تاني`);
    texts.push(text);
    const idea = clean(q?.idea || q?.subIdea);
    if (idea) { ideas.set(idea, (ideas.get(idea) || 0) + 1); }
    const options = (q?.options || []).map(clean);
    const answer = clean(q?.answer);
    if (q?.type === 'mcq') {
      if (options.length !== 4) st.push(`سؤال ${n}: ${ar(options.length)} اختيارات مش ٤`);
      if (!options.includes(answer)) ans.push(`سؤال ${n}: الإجابة مش منقولة حرفيًا من الاختيارات`);
      if (new Set(options).size !== options.length) ans.push(`سؤال ${n}: اختيار مكرر`);
      if (options.some((op) => /كل ما سبق|لا شيء مم/i.test(op))) ans.push(`سؤال ${n}: اختيار «كل ما سبق» ممنوع`);
    }
    if (q?.type === 'tf' && !['صح', 'خطأ'].includes(answer)) ans.push(`سؤال ${n}: صح/خطأ بإجابة «${answer}»`);
    if (q?.type === 'essay' && len(answer) < 25) ans.push(`سؤال ${n}: إجابة مقالية قصيرة أو ناقصة`);
    if (!clean(q?.explain || q?.why)) d.push(`سؤال ${n}: مفيش تفسير للإجابة`);
    if (!Number(q?.marks)) st.push(`سؤال ${n}: مفيش درجة`);
  });
  const dup = [...ideas.entries()].filter(([, n]) => n > 1);
  if (dup.length) ans.push(`${ar(dup.length)} فكرة متكررة بين الأسئلة`);
  const tf = qs.filter((q) => q.type === 'tf').map((q) => clean(q.answer));
  if (tf.length >= 3 && tf.every((a) => a === 'صح')) d.push('كل أسئلة صح/خطأ إجابتها «صح»');
  if (qs.length && qs.every((q) => q.type === 'mcq')) d.push('كل الأسئلة اختيار من متعدد — مفيش تنويع');
  return { structure: st, depth: d, answer_key: ans };
}

function jaccard(a, b) {
  const A = new Set(words(a)); const B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  return inter / (A.size + B.size - inter);
}

export function checkWorksheet(o, ctx = {}) {
  const ex = Array.isArray(o?.exercises) ? o.exercises : [];
  const st = []; const d = []; const ans = [];
  if (ex.length < 6) st.push(`تمارين ${ar(ex.length)} — المطلوب ٦ على الأقل`);
  const rank = { easy: 0, medium: 1, hard: 2 };
  let drops = 0;
  ex.forEach((e, i) => {
    const n = ar(i + 1);
    if (!isFilled(e?.answer)) ans.push(`تمرين ${n}: مفيش إجابة`);
    if (!isFilled(e?.hint) && e?.level === 'hard') d.push(`تمرين ${n} صعب من غير تلميح`);
    if (i && rank[e?.level] < rank[ex[i - 1]?.level]) drops += 1;
    if (ctx.subject === 'رياضيات' && !(e?.answerSteps || []).length) d.push(`تمرين ${n}: مفيش خطوات حل`);
  });
  if (drops) st.push(`${ar(drops)} تمرين مش متدرّج من الأسهل للأصعب`);
  if (!isFilled(o?.workedExample)) d.push('مفيش مثال محلول في أول الورقة');
  if (!isFilled(o?.instructions) || clean(o.instructions).length < 25) d.push('التعليمة عامة أو ناقصة');
  return { structure: st, depth: d, answer_key: ans };
}

export function checkStory(o, ctx = {}) {
  const sc = Array.isArray(o?.scenes) ? o.scenes : [];
  const st = []; const d = [];
  if (sc.length < 5) st.push(`مشاهد ${ar(sc.length)} — المطلوب ٥ على الأقل`);
  if (sc.length > 8) st.push(`مشاهد ${ar(sc.length)} — أكتر من ٨`);
  if (!isFilled(o?.moral)) st.push('مفيش درس مستفاد');
  const wordsSeen = new Map();
  sc.forEach((s, i) => {
    const n = ar(i + 1);
    if (!isFilled(s?.ask)) st.push(`مشهد ${n}: مفيش سؤال`);
    else if (/^(هل|ينفع|ممكن)/.test(clean(s.ask))) d.push(`مشهد ${n}: سؤال بإجابة نعم/لا`);
    if (!isFilled(s?.answer)) st.push(`مشهد ${n}: مفيش إجابة`);
    if (len(s?.teacherLine) < 30) d.push(`مشهد ${n}: كلام المعلم قصير`);
    if (!isFilled(s?.word)) d.push(`مشهد ${n}: مفيش كلمة جديدة`);
    else wordsSeen.set(clean(s.word), (wordsSeen.get(clean(s.word)) || 0) + 1);
  });
  const rep = [...wordsSeen.entries()].filter(([, n]) => n > 1).map(([w]) => w);
  if (rep.length) d.push(`كلمة متكررة: ${rep.join(' · ')}`);
  return { structure: st, depth: d };
}

export function checkDeck(o) {
  const sl = Array.isArray(o?.slides) ? o.slides : [];
  const st = []; const d = [];
  if (sl.length < 4) st.push(`سلايدات ${ar(sl.length)} — المطلوب ٤ على الأقل`);
  sl.forEach((s, i) => {
    const n = ar(i + 1);
    if (len(s?.notes) < 80) st.push(`سلايد ${n}: ملاحظات المحاضر أقل من ٨٠ حرف`);
    if (!isFilled(s?.image)) d.push(`سلايد ${n}: مفيش وصف صورة`);
    for (const b of s?.bullets || []) if (words(b).length > 12) d.push(`سلايد ${n}: نقطة أطول من ١٢ كلمة`);
  });
  if (sl.length && /أهلا|مرحبا|نبدأ الدرس/.test(clean(sl[0]?.title))) d.push('أول سلايد ترحيب مش محتوى');
  return { structure: st, depth: d };
}

export function checkScript(o) {
  const sl = Array.isArray(o?.slides) ? o.slides : [];
  const st = []; const d = [];
  if (sl.length < 6) st.push(`سلايدات ${ar(sl.length)} — المطلوب ٦ على الأقل`);
  const BAD = /(اشرح للطلاب|اسأل الطلاب|قسّم الفصل|اعرض على الطلاب|اطلب من الطلاب)/;
  sl.forEach((s, i) => {
    const n = ar(i + 1);
    const w = words(s?.narration).length;
    if (w < 40) st.push(`سلايد ${n}: التعليق الصوتي ${ar(w)} كلمة (المطلوب ٤٠–٩٠)`);
    if (w > 90) d.push(`سلايد ${n}: التعليق الصوتي ${ar(w)} كلمة (أطول من ٩٠)`);
    if (BAD.test(clean(s?.narration))) d.push(`سلايد ${n}: التعليق بيوجّه المعلم مش الطالب`);
  });
  return { structure: st, depth: d };
}

export function checkGame(o, ctx = {}) {
  const qs = Array.isArray(o?.questions) ? o.questions : (Array.isArray(o?.pairs) ? o.pairs : []);
  const st = []; const d = []; const ans = [];
  if (!qs.length) st.push('مفيش عناصر في اللعبة');
  if (ctx.count && qs.length < Number(ctx.count)) st.push(`عناصر ${ar(qs.length)} والمطلوب ${ar(ctx.count)}`);
  qs.forEach((q, i) => {
    const n = ar(i + 1);
    if (o?.pairs) { if (!isFilled(q?.left) || !isFilled(q?.right)) st.push(`زوج ${n} ناقص`); return; }
    const options = (q?.options || []).map(clean);
    const ai = Number(q?.answer);
    if (options.length !== 4) st.push(`سؤال ${n}: مش ٤ اختيارات`);
    if (!(ai >= 0 && ai < options.length)) ans.push(`سؤال ${n}: مؤشر الإجابة ${ar(ai)} بره الاختيارات`);
    if (!isFilled(q?.why)) d.push(`سؤال ${n}: مفيش تفسير للإجابة`);
  });
  return { structure: st, depth: d, answer_key: ans };
}

// ---------- التجميع ----------
const W = { structure: 15, curriculum: 20, page_citation: 15, depth: 20, grade_fit: 10, answer_key: 10, readiness: 10 };

export function score(kind, output, ctx = {}) {
  const pages = ctx.pages || [];
  const base = { lesson: checkLesson, exam: checkExam, worksheet: checkWorksheet, story: checkStory, deck: checkDeck, script: checkScript, game: checkGame }[kind];
  const r = base ? base(output, ctx) : { structure: [], depth: [] };
  const cit = verifyCitations(output, pages);
  const nums = unsourcedNumbers(output, pages);
  const arith = arithmeticErrors(output);
  const ready = readinessIssues(output);
  const grade = gradeIssues(output, { band: ctx.band || 'upper', gradeNum: ctx.gradeNum, subject: ctx.subject });

  const defects = [];
  const C = {};
  // ١
  const sn = (r.structure || []).length;
  C.structure = { score: sn === 0 ? 3 : sn === 1 ? 2 : sn <= 3 ? 1 : 0, notes: r.structure || [] };
  // ٢ الارتباط: نسبة العناصر اللي ليها إحالة متحققة من إجمالي العناصر
  const total = cit.cited + cit.uncited.length;
  const cov = total ? cit.cited / total : 0;
  C.curriculum = {
    score: cov >= 0.9 ? 3 : cov >= 0.6 ? 2 : cov >= 0.3 ? 1 : 0,
    notes: [`${ar(cit.cited)} من ${ar(total)} عنصر ليه إحالة للكتاب`],
  };
  // ٣ صفر تسامح
  C.page_citation = {
    score: cit.bad.length ? 0 : cov >= 0.9 ? 3 : cov >= 0.6 ? 2 : 1,
    notes: [...cit.bad.map((b) => `صفحة ${ar(b.page)}: ${b.reason} — «${b.claim}»`), ...(nums.length ? [`أرقام مش في الكتاب: ${nums.slice(0, 6).join(' · ')}`] : [])],
  };
  // ٤
  const dnotes = [...(r.depth || []), ...(r.defects || [])];
  C.depth = { score: dnotes.length >= 4 ? 0 : dnotes.length >= 2 ? 1 : dnotes.length === 1 ? 2 : 3, notes: dnotes };
  // ٥
  C.grade_fit = { score: grade.length >= 3 ? 0 : grade.length === 2 ? 1 : grade.length === 1 ? 2 : 3, notes: grade };
  // ٦ صفر تسامح
  const akey = [...(r.answer_key || []), ...arith.map((a) => `حساب غلط: ${a.expr}${a.said ? ` والإجابة ${a.said}` : ''} — المفروض ${a.should}`)];
  C.answer_key = { score: akey.length ? 0 : 3, notes: akey };
  // ٧
  C.readiness = { score: ready.length >= 3 ? 0 : ready.length === 2 ? 1 : ready.length === 1 ? 2 : 3, notes: ready };

  let totalScore = 0;
  for (const [k, v] of Object.entries(C)) {
    totalScore += (W[k] * v.score) / 3;
    for (const n of v.notes) defects.push(n);
  }
  const zeroTol = C.page_citation.score === 0 || C.answer_key.score === 0;
  return {
    kind, score: Math.round(totalScore), pass: totalScore >= 85 && !zeroTol,
    zero_tolerance_failed: zeroTol, criteria: C, defects: [...new Set(defects)],
    citations: { cited: cit.cited, uncited: cit.uncited.length, bad: cit.bad.length, pages: cit.pages },
  };
}


// ===========================================================
// تطبيق إصلاحات الإحالة (اللي بيرجّعه pageRepairPrompt)
// بياخد المخرج + قائمة bad من verifyCitations + fixes، وبيرجّع مخرج مصحّح.
// اللي مالوش صفحة بتدعمه بيتشال بدل ما يتعرض برقم صفحة غلط.
// ===========================================================
function setAtPath(root, path, mutate) {
  const parts = String(path).replace(/^\$\.?/, '').split(/[.\[]/).map((x) => x.replace(/\]$/, '')).filter(Boolean);
  let node = root;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const k = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
    if (node == null) return;
    node = node[k];
  }
  const last = parts[parts.length - 1];
  const k = /^\d+$/.test(last) ? Number(last) : last;
  if (node && typeof node === 'object') mutate(node, k);
}

export function applyPageFixes(output, bad, fixes) {
  const out = JSON.parse(JSON.stringify(output ?? {}));
  let applied = 0;
  const unfixable = [];
  for (const [i, fix] of (fixes || []).entries()) {
    const target = bad?.[Number(fix?.index ? fix.index - 1 : i)];
    if (!target) continue;
    const page = Number(toLatin(fix?.page));
    if (Number.isFinite(page) && page > 0) {
      setAtPath(out, target.path, (node, k) => {
        node[k] = { ...(node[k] || {}), page, evidence: clean(fix?.evidence) };
      });
      applied += 1;
    } else {
      unfixable.push(target.path);
    }
  }
  return { output: out, applied, unfixable, dropped: stripUnverified(stripPaths(out, unfixable)) };
}

function stripPaths(root, paths) {
  for (const p of paths || []) {
    setAtPath(root, p, (node, k) => {
      if (Array.isArray(node)) node[k] = { _unverified: true };
      else delete node[k];
    });
  }
  return root;
}

// شيل أي عنصر متعلّم بـ_unverified من المصفوفات
export function stripUnverified(root) {
  const walkNode = (node) => {
    if (Array.isArray(node)) {
      const kept = node.map(walkNode).filter((x) => !(x && typeof x === 'object' && x._unverified));
      return kept;
    }
    if (node && typeof node === 'object') {
      for (const k of Object.keys(node)) node[k] = walkNode(node[k]);
    }
    return node;
  };
  return walkNode(root);
}

export { W as WEIGHTS, walk as _walk };
