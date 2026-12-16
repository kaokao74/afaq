import test from 'node:test';
import assert from 'node:assert/strict';
import { specFor, specHash, DEFAULT_SPECS } from '../lib/prebuild.js';
import { PACK_SPECS } from '../lib/pack.js';

test('specFor بترجّع الافتراضي لما الطلب ميبعتش حاجة', () => {
  assert.deepEqual(specFor('lesson', {}), { duration: 45, template: 'standard' });
  assert.deepEqual(specFor('exam', {}), { mcq: 10, tf: 5, essay: 2 });
  assert.deepEqual(specFor('game', {}), { count: 8, gameType: 'mcq' });
  assert.deepEqual(specFor('worksheet', {}), { count: 8 });
  assert.deepEqual(specFor('deck', {}), {});
});

test('طلب المعلم الافتراضي = بصمة المكتبة (صفر اختلاف)', () => {
  const fromPage = specFor('lesson', { duration: 45, template: 'standard', notes: '', templateSections: ['أ', 'ب'] });
  assert.equal(specHash(fromPage), specHash(DEFAULT_SPECS.lesson));
  const exam = specFor('exam', { mcq: 10, tf: 5, essay: 2, difficulty: { easy: 3 } });
  assert.equal(specHash(exam), specHash(DEFAULT_SPECS.exam), 'difficulty object مابيدخلش البصمة');
  const game = specFor('game', { count: 8, gameType: 'mcq' });
  assert.equal(specHash(game), specHash(DEFAULT_SPECS.game));
});

test('إعداد مختلف = بصمة مختلفة (التوليد بيتخصم)', () => {
  assert.notEqual(specHash(specFor('exam', { mcq: 20, tf: 5, essay: 2 })), specHash(DEFAULT_SPECS.exam));
  assert.notEqual(specHash(specFor('game', { count: 8, gameType: 'match' })), specHash(DEFAULT_SPECS.game));
  assert.notEqual(specHash(specFor('lesson', { duration: 60, template: 'standard' })), specHash(DEFAULT_SPECS.lesson));
});

test('الحزمة بتبعت نفس الافتراضي بالظبط', () => {
  for (const kind of ['lesson', 'exam', 'game', 'worksheet']) {
    assert.equal(specHash(PACK_SPECS[kind]), specHash(DEFAULT_SPECS[kind]), `الحزمة مختلفة عن المكتبة في ${kind}`);
  }
});

test('البصمات القديمة اتحوّلت في السكيما', () => {
  assert.equal(specHash(DEFAULT_SPECS.lesson), 'e03672a29696');
  assert.equal(specHash(DEFAULT_SPECS.game), 'c4d85cff8bb6');
  assert.equal(specHash({ count: 8 }), 'f5d6edfe0efd', 'بصمة اللعبة القديمة');
});
