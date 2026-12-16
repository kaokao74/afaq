import test from 'node:test';
import assert from 'node:assert/strict';
import { resumeCard, resumeCards, packResume, KIND_AR_SHORT } from '../lib/home.js';

test('بطاقة العمل: نوع عربي + لينك + حالة الاعتماد', () => {
  const c = resumeCard({ id: 'g1', kind: 'exam', title: 'امتحان الكسور', subject: 'رياضيات', grade: 'الرابع', approved_at: null });
  assert.equal(c.kindAr, 'امتحان');
  assert.equal(c.href, '/works/g1');
  assert.equal(c.approved, false);
  assert.equal(resumeCard({ id: 'g2', kind: 'lesson', title: 'x', approved_at: '2026-12-16' }).approved, true);
  assert.equal(resumeCard(null), null);
});

test('آخر ٣ أعمال بالكتير', () => {
  const gens = [{ id: '1', kind: 'lesson' }, { id: '2', kind: 'exam' }, { id: '3', kind: 'game' }, { id: '4', kind: 'worksheet' }];
  assert.equal(resumeCards(gens).length, 3);
  assert.deepEqual(resumeCards(gens).map((c) => c.id), ['1', '2', '3']);
  assert.equal(resumeCards([]).length, 0);
  assert.equal(resumeCards(null).length, 0);
});

test('استكمال الحزمة: لينك فيه الدرس والبصمة', () => {
  const r = packResume({ id: 'g1', title: 'الكسور', subject: 'رياضيات', grade: 'الرابع', curriculum_id: 'c1', inputs: { pack: 'p1', lesson: 'الكسور' } });
  assert.ok(r);
  assert.ok(r.href.startsWith('/pack?'));
  assert.ok(r.href.includes('pack=p1'));
  assert.ok(r.href.includes('curriculumId=c1'));
});

test('مفيش حزمة: مفيش لينك', () => {
  assert.equal(packResume({ id: 'g1', inputs: {} }), null);
  assert.equal(packResume({ id: 'g1', inputs: { pack: 'p1' }, title: '' }), null);
  assert.equal(packResume(null), null);
});

test('أسماء الأنواع موجودة', () => {
  assert.equal(KIND_AR_SHORT.lesson, 'خطة درس');
  assert.equal(KIND_AR_SHORT.game, 'لعبة');
});
