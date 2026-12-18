// ===========================================================
// قراءة ورقة إجابات نصية + تصحيح محلي للسؤال الموضوعي
// الفكرة: الامتحان اللي إجاباته «ب» أو «صح» أو رقم بيتصحح في السيرفر
// من غير موديل — مجاني ومظبوط ١٠٠٪، والموديل بيتنادى للأسئلة المقالية بس.
// ===========================================================
import { normArabic, latinDigits, words } from './text.js';
import { stripBidi } from './mask.js';

const QNUM = /^[\s\)\]\.\-]*[\(\[]?\s*([0-9٠-٩]{1,3})\s*[\)\].\-–:]?\s*(.*)$/;

const OPTION_LETTERS = {
  'ا': 'ا', 'أ': 'ا', 'a': 'ا',
  'ب': 'ب', 'b': 'ب',
  'ج': 'ج', 'c': 'ج',
  'د': 'د', 'd': 'د',
  'ه': 'ه', 'e': 'ه',
};

const TRUE_WORDS = ['صح', 'صحيح', 'true', 'yes', 'نعم', 'صح?'];
const FALSE_WORDS = ['غلط', 'خطا', 'false', 'no', 'لا'];

// سطر الإجابة في الورق الحقيقي: «الإجابة: ب» (وممكن يطلع من PDF «اإلجابة»)
const ANSWER_LINE = /^(.*?)[:：]\s*(.*)$/;

function isAnswerLabel(before) {
  const n = normArabic(before);
  if (!n) return false;
  return n.endsWith('جابه') || n.includes('جواب') || n === 'answer' || n.endsWith('answer');
}

// بيقرا نص ورقة الطالب:
//   «الإجابة: ب» تحت كل سؤال (شكل الورق المطبوع) — أو «١) ب» في سطر واحد
export function parseAnswerSheet(text) {
  const rows = [];
  let currentQ = null;

  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = stripBidi(raw).trim();
    if (!line) continue;

    const m = line.match(QNUM);
    const qnum = m ? Number(latinDigits(m[1])) : null;
    if (Number.isFinite(qnum) && qnum >= 1 && qnum <= 200) {
      currentQ = qnum;
      const rest = String(m[2] || '').trim();
      // «١) ب» — سؤال وإجابته في نفس السطر (ومعاه اختيارات = مش إجابة)
      const restWords = rest.split(/\s+/).filter(Boolean);
      const looksLikeQuestion = /[؟?]\s*$/.test(rest) || rest.includes(':');
      if (restWords.length && restWords.length <= 3 && !looksLikeQuestion && answerKind(rest) !== 'long') {
        rows.push({ q: qnum, given: rest.slice(0, 300) });
      }
    }

    const am = line.match(ANSWER_LINE);
    if (am) {
      const before = am[1] || '';
      const after = String(am[2] || '').trim();
      const beforeNoDigits = before.replace(/[0-9٠-٩]+/g, ' ').trim();
      if (isAnswerLabel(beforeNoDigits)) {
        // استخراج PDF بيحط الرقم قبل النقطتين (عكس اتجاه) — بنلمّه
        const digits = (before.match(/[0-9٠-٩]+/g) || []).join('');
        const given = after || digits;
        if (given && currentQ) rows.push({ q: currentQ, given: given.slice(0, 300) });
      }
    }
  }
  // آخر إجابة لنفس السؤال هي الأصح (الطالب ممكن يشطب ويكتب تاني)
  const byQ = new Map();
  for (const r of rows) byQ.set(r.q, r);
  return [...byQ.values()].sort((a, b) => a.q - b.q);
}

// بيقرا نموذج إجابة المعلم: «١) ب» «2) صح» «3) 25» + الاختيارات لو مكتوبة
export function parseAnswerKey(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(QNUM);
    if (!m) continue;
    const q = Number(latinDigits(m[1]));
    const rest = String(m[2] || '').trim();
    if (!Number.isFinite(q) || q < 1 || q > 200) continue;
    const ans = (rest.match(/(?:الإجابة|الجواب|answer)\s*[:：]\s*(.+)$/i) || [])[1] || rest;
    if (!ans) continue;
    out.push({ q, answer: ans.replace(/^[-–:]\s*/, '').slice(0, 200) });
  }
  const byQ = new Map();
  for (const r of out) if (!byQ.has(r.q)) byQ.set(r.q, r);
  return [...byQ.values()].sort((a, b) => a.q - b.q);
}

// نوع الإجابة: اختيار من متعدد / صح وغلط / رقم / نص
export function answerKind(answer) {
  const a = normArabic(answer);
  if (!a) return 'empty';
  const first = a.split(' ')[0];
  if (OPTION_LETTERS[first] && a.split(' ').length === 1) return 'choice';
  if (TRUE_WORDS.includes(a) || FALSE_WORDS.includes(a)) return 'boolean';
  if (/^-?[0-9]+([.,][0-9]+)?$/.test(latinDigits(a).replace(/\s/g, ''))) return 'number';
  if (words(answer).length <= 4) return 'short';
  return 'long';
}

function scoreOne(keyAnswer, given) {
  if (!given) return { verdict: 'missing', points: 0 };
  const k = normArabic(keyAnswer);
  const g = normArabic(given);
  const kind = answerKind(keyAnswer);

  if (kind === 'choice') {
    const gl = OPTION_LETTERS[g.split(' ')[0]];
    const kl = OPTION_LETTERS[k.split(' ')[0]];
    if (!gl) return { verdict: 'wrong', points: 0 };
    return gl === kl ? { verdict: 'correct', points: 1 } : { verdict: 'wrong', points: 0 };
  }

  if (kind === 'boolean') {
    const kTrue = TRUE_WORDS.includes(k);
    const gTrue = TRUE_WORDS.includes(g);
    const gFalse = FALSE_WORDS.includes(g);
    if (!gTrue && !gFalse) return { verdict: 'wrong', points: 0 };
    return (kTrue && gTrue) || (!kTrue && gFalse) ? { verdict: 'correct', points: 1 } : { verdict: 'wrong', points: 0 };
  }

  if (kind === 'number') {
    const kn = Number(latinDigits(k).replace(/[^0-9.\-]/g, ''));
    const gn = Number(latinDigits(g).replace(/[^0-9.\-]/g, ''));
    if (!Number.isFinite(gn)) return { verdict: 'wrong', points: 0 };
    return Math.abs(kn - gn) < 1e-9 ? { verdict: 'correct', points: 1 } : { verdict: 'wrong', points: 0 };
  }

  // نص: مطابقة كاملة أو كل كلمات النموذج موجودة
  if (g === k) return { verdict: 'correct', points: 1 };
  const kw = words(keyAnswer).filter((w) => w.length > 2);
  const hit = kw.filter((w) => g.split(' ').includes(w)).length;
  if (kw.length && hit === kw.length) return { verdict: 'correct', points: 1 };
  if (kw.length && hit / kw.length >= 0.5) return { verdict: 'partial', points: 0.5 };
  if (g.includes(k) && k.length >= 3) return { verdict: 'correct', points: 1 };
  return { verdict: 'wrong', points: 0 };
}

// تصحيح محلي كامل. بيرجّع null لو فيه سؤال مش موضوعي (يبقى الموديل هو اللي يصحح)
export function localGrade({ key, sheet, maskGiven = true }) {
  if (!Array.isArray(key) || !key.length) return null;
  const kinds = key.map((k) => answerKind(k.answer));
  if (kinds.includes('long') || kinds.includes('empty')) return null;

  const byQ = new Map(sheet.map((s) => [s.q, s.given]));
  const answers = key.map((k) => {
    const given = byQ.get(k.q) || '';
    const s = scoreOne(k.answer, given);
    return {
      q: k.q,
      verdict: s.verdict,
      points: s.points,
      given: maskGiven ? given : given,
      note: '',
      why: s.verdict === 'correct' ? 'مطابق للنموذج' : s.verdict === 'missing' ? 'السؤال مش متجاوب' : 'مختلف عن النموذج',
      key: k.answer,
    };
  });

  const score = answers.reduce((a, x) => a + x.points, 0);
  return { answers, score, maxScore: key.length, engine: 'local' };
}
