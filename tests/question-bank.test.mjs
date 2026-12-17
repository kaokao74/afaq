import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBank, normalizeQuestion, orderBank, pickFromBank, bankStats, pickLabel, BANK_TYPES,
} from '../lib/question-bank.js';
import { specFor, specHash, DEFAULT_SPECS } from '../lib/prebuild.js';

const q = (over = {}) => ({ type: 'mcq', text: 'إيه عاصمة مصر؟', options: ['القاهرة', 'الجيزة'], answer: 'القاهرة', level: 2, page: 12, idea: 'عاصمة مصر', ...over });

test('البنك بيرفض السؤال اللي إجابته مش من الاختيارات', () => {
  assert.equal(normalizeQuestion(q({ answer: 'أسوان' })), null);
  assert.equal(normalizeQuestion(q({ options: ['القاهرة'] })), null);
  assert.ok(normalizeQuestion(q()));
});

test('البنك بيرفض صح وخطأ بإجابة مش صح/خطأ', () => {
  assert.equal(normalizeQuestion({ type: 'tf', text: 'النيل بيصب في البحر المتوسط', answer: 'أيوه' }), null);
  assert.equal(normalizeQuestion({ type: 'tf', text: 'النيل بيصب في البحر المتوسط', answer: 'صح' }).answer, 'صح');
});

test('التكميل والمقالي لازم لهم إجابة نموذجية', () => {
  assert.equal(normalizeQuestion({ type: 'fill', text: 'النيل بيصب في البحر ...' }), null);
  const f = normalizeQuestion({ type: 'fill', text: 'النيل بيصب في البحر ...', answer: 'المتوسط' });
  assert.equal(f.answer, 'المتوسط');
  assert.equal(f.marks, 1);
  assert.equal(normalizeQuestion({ type: 'essay', text: 'اكتب فقرة عن أهمية النيل لمصر', answer: 'المياه والزراعة والنقل' }).marks, 3);
});

test('مفيش تكرار فكرة ولا تكرار صياغة', () => {
  const r = normalizeBank({ questions: [q(), q({ page: 13 }), q({ text: 'إيه عاصمة جمهورية مصر العربية؟', idea: 'العاصمة' })] });
  assert.equal(r.questions.length, 1);
  assert.equal(r.dropped.length, 2);
  assert.ok(r.dropped.some((d) => d.reason.includes('فكرة')));
});

test('الترتيب من الأسهل للأصعب', () => {
  const list = [
    { type: 'essay', text: 'اشرح أثر المناخ على الزراعة في مصر', answer: 'الحرارة والأمطار', level: 5 },
    { type: 'mcq', text: 'إيه عاصمة مصر؟', options: ['القاهرة', 'الجيزة'], answer: 'القاهرة', level: 1 },
    { type: 'tf', text: 'المناخ بيتغير في اليوم الواحد', answer: 'خطأ', level: 3 },
  ];
  const r = normalizeBank({ questions: list });
  assert.deepEqual(r.questions.map((x) => x.level), [1, 3, 5]);
  assert.equal(orderBank(r.questions)[0].type, 'mcq');
});

test('الاختيار: عشوائي ثابت بالبذرة، ومرتّب، ونطاق', () => {
  const questions = Array.from({ length: 20 }, (_, i) => ({
    id: `q${i + 1}`, type: BANK_TYPES[i % 4], level: (i % 5) + 1,
    prompt: `سؤال رقم ${i + 1} عن الدرس`, options: [], answer: 'إجابة', idea: `فكرة ${i + 1}`,
  }));
  const a = pickFromBank(questions, { mode: 'random', count: 5, seed: 7 });
  const b = pickFromBank(questions, { mode: 'random', count: 5, seed: 7 });
  assert.deepEqual(a.map((x) => x.prompt), b.map((x) => x.prompt), 'نفس البذرة = نفس الاختيار');
  assert.equal(a.length, 5);
  const ordered = pickFromBank(questions, { mode: 'order', count: 4 });
  assert.deepEqual(ordered.map((x) => x.level), [...ordered.map((x) => x.level)].sort((x, y) => x - y));
  const ranged = pickFromBank(questions, { mode: 'range', count: 10, minLevel: 4, maxLevel: 5 });
  assert.ok(ranged.every((x) => x.level >= 4 && x.level <= 5));
  assert.ok(ranged.length > 0 && ranged.length < 20);
  const onlyTf = pickFromBank(questions, { mode: 'order', count: 10, types: ['tf'] });
  assert.ok(onlyTf.every((x) => x.type === 'tf'));
});

test('إحصائيات البنك ووصف الاختيار', () => {
  const r = normalizeBank({ questions: [q(), { type: 'tf', text: 'النيل أطول نهر في العالم', answer: 'صح', level: 4, idea: 'أطول نهر' }] });
  const s = bankStats(r.questions);
  assert.equal(s.total, 2);
  assert.equal(s.byType.mcq, 1);
  assert.equal(s.byType.tf, 1);
  assert.equal(s.byLevel[2], 1);
  assert.equal(s.byLevel[4], 1);
  assert.match(pickLabel({ mode: 'order', count: 10, minLevel: 2, maxLevel: 4 }), /10 سؤال/);
});

test('بنك الأسئلة في بصمة المواصفات', () => {
  assert.equal(specFor('bank', {}).count, 40);
  assert.notEqual(specHash(specFor('bank', { count: 30 })), specHash(DEFAULT_SPECS.bank));
  assert.equal(specHash(specFor('bank', { count: 40 })), specHash(DEFAULT_SPECS.bank));
});
