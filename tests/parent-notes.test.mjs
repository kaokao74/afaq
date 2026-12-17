import test from 'node:test';
import assert from 'node:assert/strict';
import { parentNotes, detailOf, NOTE_KINDS, HOMEWORK, ATTEND } from '../lib/parent-notes.js';

test('من غير تفصيلة مفيش رسائل — مفيش كلام عام', () => {
  const r = parentNotes({ student: 'يوسف' });
  assert.equal(r.ok, false);
  assert.equal(r.notes.length, 0);
  assert.ok(r.reason.includes('تفصيلة'));
});

test('تلات رسائل، كل واحدة فيها اسم الطالب والتفصيلة', () => {
  const r = parentNotes({ student: 'يوسف أحمد', subject: 'دراسات اجتماعية', lesson: 'مناخ مصر', homework: 'missing', outOf: 20, score: 11, attendance: 'late' });
  assert.equal(r.ok, true);
  assert.equal(r.notes.length, 3);
  assert.deepEqual(r.notes.map((n) => n.kind), NOTE_KINDS);
  for (const n of r.notes) {
    assert.ok(n.text.includes('يوسف أحمد'), n.kind);
    assert.ok(n.text.includes('مناخ مصر'), n.kind);
    assert.ok(n.text.includes('الواجب لسه ما اتسلمش'), n.kind);
    assert.ok(n.text.length > 60 && n.text.length < 280, `${n.kind}: ${n.text.length}`);
  }
});

test('الدرجة بتتحول لأرقام عربية', () => {
  const d = detailOf({ score: 11, outOf: 20, quiz: 'اختبار الوحدة' });
  assert.ok(d.includes('١١'), d);
  assert.ok(d.includes('٢٠'), d);
  assert.ok(d.includes('اختبار الوحدة'), d);
});

test('حضور وغياب وواجب بيتقالوا صح', () => {
  assert.ok(detailOf({ attendance: 'absent' }).includes('غايب'));
  assert.ok(detailOf({ attendance: 'late' }).includes('متأخر'));
  assert.ok(detailOf({ homework: 'partial' }).includes('ناقص'));
  assert.ok(detailOf({ homework: 'done' }).includes('كامل'));
  assert.equal(ATTEND.absent, 'غايب');
  assert.equal(HOMEWORK.done.length > 0, true);
});

test('ملاحظة السلوك لوحدها كفاية، ومن غير اسم بيقول «ابنك»', () => {
  const r = parentNotes({ behavior: 'شارك في النشاط' });
  assert.equal(r.ok, true);
  assert.ok(r.notes[0].text.startsWith('ابنك'));
  assert.ok(r.notes[0].text.includes('شارك في النشاط'));
});
