import test from 'node:test';
import assert from 'node:assert/strict';
import { pickNearby, exhaustedMessage, KIND_AR } from '../lib/nearby.js';

const rows = [
  { kind: 'exam', title: 'امتحان', status: 'ready' },
  { kind: 'prep', title: 'تحضير', status: 'ready' },
  { kind: 'prep', title: 'تحضير ٢', status: 'ready' },
  { kind: 'deck', title: 'عرض', status: 'ready' },
];

test('نفس النوع بيتاخد لوحده، والأنواع التانية من غير تكرار', () => {
  const out = pickNearby(rows, 'exam');
  assert.equal(out.exact.title, 'امتحان');
  assert.deepEqual(out.others.map((o) => o.kind), ['prep', 'deck']);
  assert.equal(out.others[0].kind_ar, KIND_AR.prep);
  assert.ok(out.others[0].path);
});

test('مفيش نفس النوع: exact فاضي بس الباقي موجود', () => {
  const out = pickNearby(rows, 'worksheet');
  assert.equal(out.exact, null);
  assert.equal(out.others.length, 3);
});

test('صفوف فاشلة أو فاضية بتتجاهل', () => {
  const out = pickNearby([{ kind: 'exam', status: 'failed' }, null, { kind: 'prep', status: 'ready' }], 'exam');
  assert.equal(out.exact, null);
  assert.deepEqual(out.others.map((o) => o.kind), ['prep']);
});

test('الرسالة بتقول الحصة خلصت وبتسمّي اللي جاهز', () => {
  const msg = exhaustedMessage([{ kind: 'prep', kind_ar: 'تحضير' }], ['gemini', 'groq']);
  assert.match(msg, /خلصت حصة الذكاء الاصطناعي/);
  assert.match(msg, /Gemini وGroq/);
  assert.match(msg, /تحضير/);
});

test('مفيش جاهز: الرسالة بتقول كده بصراحة', () => {
  const msg = exhaustedMessage([], ['gemini']);
  assert.match(msg, /مفيش مخرج جاهز/);
});
