import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonStatus, LESSON_KINDS } from '../lib/lesson-status.js';

test('درس كامل', () => {
  const kinds = {};
  for (const k of LESSON_KINDS) kinds[k.key] = { ready: true, count: 5 };
  const s = lessonStatus({ kinds, media: 2, hasTool: true, toolLabel: 'محاكي علوم' });
  assert.equal(s.complete, true);
  assert.equal(s.percent, 100);
  assert.match(s.headline, /كامل/);
});

test('درس فاضي: الناقص بالاسم والخطوة الجاية أول واحد', () => {
  const s = lessonStatus({ kinds: {}, media: 0, hasTool: false });
  assert.equal(s.complete, false);
  assert.equal(s.readyCount, 0);
  assert.equal(s.next.key, 'lesson', 'الشرح أول خطوة');
  assert.equal(s.missing.length, s.total);
});

test('الخطة جاهزة والبنك ناقص: الخطوة الجاية البنك', () => {
  const s = lessonStatus({ kinds: { lesson: { ready: true, count: 1 } }, media: 1, hasTool: true });
  assert.equal(s.next.key, 'bank');
  assert.ok(s.items.find((i) => i.key === 'media').ready);
  assert.ok(s.items.find((i) => i.key === 'tool').ready);
});

test('العدد والوحدة بيوصلوا', () => {
  const s = lessonStatus({ kinds: { exam: { ready: true, count: 12 } } });
  const exam = s.items.find((i) => i.key === 'exam');
  assert.equal(exam.count, 12);
  assert.equal(exam.unit, 'سؤال');
  assert.equal(s.percent, Math.round((1 / s.total) * 100));
});

test('أداة المادة باسمها', () => {
  const s = lessonStatus({ kinds: {}, hasTool: true, toolLabel: 'لوحة GeoGebra' });
  assert.equal(s.items.find((i) => i.key === 'tool').label, 'لوحة GeoGebra');
});
