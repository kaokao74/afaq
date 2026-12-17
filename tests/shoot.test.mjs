import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDataUrl, pickImages, mergeTexts, titleFromText, MAX_PAGES } from '../lib/shoot.js';

const img = (n = 200) => 'data:image/jpeg;base64,' + 'A'.repeat(n);

test('بيفهم data url للصور', () => {
  const p = parseDataUrl(img());
  assert.equal(p.mime, 'image/jpeg');
  assert.ok(p.base64.length > 100);
  assert.equal(parseDataUrl('data:text/plain;base64,AAA'), null);
  assert.equal(parseDataUrl(''), null);
});

test('بيقص على أقصى عدد صفحات ويشيل التكرار', () => {
  const a = 'data:image/jpeg;base64,' + 'A'.repeat(200);
  const b = 'data:image/jpeg;base64,' + 'B'.repeat(200);
  const picked = pickImages([a, b, a, b, a, b]);
  assert.equal(picked.length, 2, 'الصورة المتكررة بتتحسب مرة واحدة');
  const many = Array.from({ length: 9 }, (_, i) => 'data:image/png;base64,' + String(i).repeat(120));
  assert.equal(pickImages(many).length, MAX_PAGES);
});

test('النص بيتجمع صفحة صفحة والصفحة الفاضية بتتشال', () => {
  const m = mergeTexts(['ا'.repeat(100), '   ', 'ب'.repeat(80)]);
  assert.equal(m.count, 2);
  assert.equal(m.pages[0].page_number, 1);
  assert.equal(m.pages[1].page_number, 3, 'الترقيم بيفضل زي الصور');
  assert.equal(m.chars, 180);
});

test('عنوان مبدئي من أول سطر معقول', () => {
  assert.equal(titleFromText('مناخ مصر\nالعوامل المؤثرة'), 'مناخ مصر');
  assert.equal(titleFromText(''), 'درس من صور');
  assert.equal(titleFromText('أ'), 'درس من صور');
});
