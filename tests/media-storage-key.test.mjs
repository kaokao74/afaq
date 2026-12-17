import test from 'node:test';
import assert from 'node:assert/strict';
import { storagePath, isStorageSafe, uploadFileName, uploadErrorMessage } from '../lib/media.js';

const UID = '11111111-2222-3333-4444-555555555555';
const build = (name) => storagePath({ userId: UID, curriculumId: 'منهج-الدراسات', lessonKey: 'موقع مصر الفلكي', fileName: name });

const NAMES = [
  'موقع-مصر-الفلكي-والجغرافي-بدون-لوجو.pptx',
  'موقع مصر الفلكي.pptx',
  'درس-astronomy-موقع.pptx',
  'report final.PPTX',
  'ملف مع مسافات  وشرطات.pptx',
  'ا'.repeat(180) + '.pdf',
  'فيديو.mp4',
];

test('أي اسم ملف — عربي أو مختلط — بيطلع مفتاح تخزين ASCII', () => {
  for (const name of NAMES) {
    const p = build(name);
    assert.equal(isStorageSafe(p), true, `${name} → ${p}`);
    assert.ok(!/[\u0600-\u06FF]/.test(p), `فيه عربي في ${p}`);
  }
});

test('الامتداد بيتحفظ (ويتصغّر)', () => {
  assert.ok(build('موقع مصر.pptx').endsWith('.pptx'));
  assert.ok(build('report final.PPTX').endsWith('.pptx'));
  assert.ok(build('فيديو.mp4').endsWith('.mp4'));
  assert.ok(build('ملف.pdf').endsWith('.pdf'));
});

test('اسمين لنفس الملف مبيتصادموش (جزء عشوائي)', () => {
  const a = build('موقع مصر.pptx');
  const b = build('موقع مصر.pptx');
  assert.notEqual(a, b);
  assert.equal(a.split('/').slice(0, 3).join('/'), b.split('/').slice(0, 3).join('/'));
});

test('اسم الملف اللي بيتبعت مع الرفع ASCII كمان', () => {
  const p = build('موقع مصر الفلكي.pptx');
  const up = uploadFileName(p);
  assert.equal(isStorageSafe(up), true, up);
  assert.ok(!up.includes('/'), up);
});

test('مفتاح فيه جزء غير ASCII بيتبني من الأول', () => {
  assert.equal(isStorageSafe('u/c/lesson/ملف.pptx'), false);
  const p = storagePath({ userId: 'مستخدم-عربي', curriculumId: 'منهج', lessonKey: 'درس', fileName: 'ملف.pptx' });
  assert.equal(isStorageSafe(p), true, p);
});

test('رسالة الفشل عربية ومفهومة، مش نص التخزين', () => {
  const m = uploadErrorMessage('Invalid key: media/.../موقع-مصر.pptx');
  assert.ok(m.includes('اسمه'));
  assert.ok(!m.includes('Invalid key'));
  assert.ok(uploadErrorMessage('Payload too large').includes('أكبر من الحد'));
  assert.ok(uploadErrorMessage('boom').includes('ابعت الرسالة'));
});
