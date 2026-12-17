import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePaste } from '../lib/games/paste.js';

test('لصق صحيح بيدّي عناصر بلا أخطاء', () => {
  const { items, errors } = parsePaste('إيه عاصمة مصر؟ | القاهرة | الجيزة\nإيه أطول نهر؟ | النيل | الأمازون', 'tap');
  assert.equal(errors.length, 0);
  assert.equal(items.length, 2);
  assert.equal(items[0].answer, 'القاهرة');
  assert.ok(items[0].options.length >= 2);
});

test('سطر ناقص بيقول السطر رقمه ومحتاج إيه', () => {
  const { items, errors } = parsePaste('سؤال كويس | صح | غلط\nسؤال ناقص | القاهرة', 'tap');
  assert.equal(items.length, 1);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 2);
  assert.match(errors[0].message, /اختيار خاطئ/);
});

test('الكروت: محتاج سؤال وإجابة', () => {
  const r = parsePaste('إيه المناخ؟', 'cards');
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0].message, /الإجابة/);
  const ok = parsePaste('إيه المناخ؟ | متوسط حالة الجو | افتكر الدرس', 'cards');
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.items[0].hint, 'افتكر الدرس');
});

test('غرفة الهروب: محتاج إجابة صح وخاطئين', () => {
  const r = parsePaste('سؤال | صح بس', 'escape');
  assert.equal(r.errors.length, 1);
  const ok = parsePaste('سؤال | الإجابة | خاطئ | خاطئ | تلميح', 'escape');
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.items[0].options[0], 'الإجابة');
  assert.equal(ok.items[0].hint, 'تلميح');
});

test('صح/خطأ: الجزء التاني لازم صح أو خطأ', () => {
  const bad = parsePaste('النيل بيصب في المتوسط | أيوه', 'tf');
  assert.equal(bad.errors.length, 1);
  assert.match(bad.errors[0].message, /صح/);
  const good = parsePaste('النيل بيصب في المتوسط | صح', 'tf');
  assert.equal(good.errors.length, 0);
  assert.equal(good.items[0].answer, 'صح');
});

test('سطر فاضي أو بلا سؤال بيتقال', () => {
  const r = parsePaste('| القاهرة | الجيزة', 'tap');
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0].message, /مفيهوش سؤال/);
});

test('كل ميكانيكية بتقرا صيغتها', () => {
  assert.equal(parsePaste('أ | ب\nج | د', 'match').items.length, 2);
  assert.equal(parsePaste('رتّب | خطوة، خطوة', 'order').items[0].steps.length, 2);
  assert.equal(parsePaste('سؤال | خطوة، خطوة', 'order').errors.length, 0);
  assert.equal(parsePaste('كوّن | الإجابة', 'build').items[0].answer, 'الإجابة');
  assert.equal(parsePaste('سؤال | صح | غلط', 'sort').items.length, 1);
});
