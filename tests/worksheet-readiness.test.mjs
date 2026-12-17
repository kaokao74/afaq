import test from 'node:test';
import assert from 'node:assert/strict';
import { worksheetReadiness } from '../lib/worksheet-depth.js';

const ok = {
  duration: '٢٠ دقيقة',
  exercises: [
    { text: 'اختار الإجابة الصح', level: 'easy', answer: 'الطقس', page: 22 },
    { text: 'اشرح أثر المناخ على الزراعة', level: 'medium', hint: 'افتكر درس مناخ مصر', answer: 'الحرارة والأمطار', page: 23 },
    { text: 'قارن بين مناخ الساحل والداخل', level: 'hard', hint: 'افتكر مثال الإسكندرية', answer: 'الساحل أدفأ وأكثر أمطارًا', page: 24 },
  ],
};

test('ورقة متدرّجة كاملة بتعدي', () => {
  const r = worksheetReadiness(ok);
  assert.equal(r.ready, true, r.gaps.join(' | '));
  assert.equal(r.summary.total, 3);
  assert.deepEqual(r.summary.pages, [22, 23, 24]);
  assert.match(r.teacherNote, /٣ تمرين/);
});

test('إجابة ناقصة وتدرّج مقلوب بيتقالوا', () => {
  const r = worksheetReadiness({ exercises: [
    { text: 'تمرين صعب', level: 'hard', hint: 'تلميح', answer: 'إجابة', page: 10 },
    { text: 'تمرين سهل', level: 'easy', answer: 'إجابة', page: 10 },
    { text: 'تمرين من غير إجابة', level: 'medium', page: 11 },
  ] });
  assert.equal(r.ready, false);
  assert.ok(r.gaps.some((g) => g.includes('من غير إجابة')));
  assert.ok(r.gaps.some((g) => g.includes('متدرّج')));
});

test('الترتيب المقترح من الأسهل للأصعب', () => {
  const r = worksheetReadiness({ exercises: [
    { text: 'ج', level: 'hard', hint: 'h', answer: 'a', page: 1 },
    { text: 'أ', level: 'easy', answer: 'a', page: 1 },
    { text: 'ب', level: 'medium', answer: 'a', page: 1 },
  ] });
  assert.deepEqual(r.ordered.map((x) => x.level), ['easy', 'medium', 'hard']);
  assert.deepEqual(r.ordered.map((x) => x.text), ['أ', 'ب', 'ج']);
});

test('تمرين صعب بلا تلميح وصفحة ناقصة', () => {
  const r = worksheetReadiness({ exercises: [
    { text: 'أ', level: 'easy', answer: 'a' },
    { text: 'ب', level: 'medium', answer: 'a' },
    { text: 'ج', level: 'hard', answer: 'a' },
  ] });
  assert.ok(r.gaps.some((g) => g.includes('من غير تلميح')));
  assert.ok(r.gaps.some((g) => g.includes('صفحة الكتاب')));
});

test('ورقة فاضية بتتقال', () => {
  const r = worksheetReadiness({});
  assert.equal(r.ready, false);
  assert.ok(r.gaps.some((g) => g.includes('مفيهاش تمارين')));
  assert.equal(r.teacherNote, '');
});
