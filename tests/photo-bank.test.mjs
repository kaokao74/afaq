import test from 'node:test';
import assert from 'node:assert/strict';
import { readQuality, relatedQuestions, keyTermsOf, photoBankPrompt, MIN_ARABIC_RATIO } from '../lib/photo-bank.js';

const GOOD = 'مناخ مصر هو حالة الجو السائدة في منطقة ما على مدى فترة طويلة من الزمن. ويختلف المناخ عن الطقس الذي يعبر عن حالة الجو في مكان معين في وقت قصير. ويتأثر مناخ مصر بموقعها الجغرافي وقربها من البحر المتوسط، وبالرياح التجارية، وبالتضاريس. وتتميز محافظات الوجه البحري بمناخ معتدل الشتاء حار الصيف، أما الصعيد فشتاؤه دافئ وصيفه شديد الحرارة.';

test('نص مقروء كويس بيعدي', () => {
  const q = readQuality(GOOD);
  assert.equal(q.ok, true, q.issues.join(' | '));
  assert.ok(q.stats.words > 40);
  assert.ok(q.stats.arabicRatio >= MIN_ARABIC_RATIO);
});

test('صورة وحشة أو نص قصير بيترفض بسبب واضح', () => {
  const short = readQuality('مناخ مصر');
  assert.equal(short.ok, false);
  assert.ok(short.issues.some((i) => i.includes('قصير')));
  const junk = readQuality('@@@@ #### %%%% ^^^^ &&&& **** ()() [[]] {} <> || // $$ ~~ مناخ');
  assert.equal(junk.ok, false);
  assert.ok(junk.issues.length > 0);
  assert.equal(readQuality('').ok, false);
});

test('الأسئلة اللي مش من النص بتتشال', () => {
  const qs = [
    { prompt: 'ما الفرق بين المناخ والطقس؟', answer: 'المناخ على مدى طويل والطقس وقت قصير' },
    { prompt: 'ما عاصمة فرنسا؟', answer: 'باريس' },
    { prompt: 'بم يتأثر مناخ مصر؟', answer: 'الموقع الجغرافي والبحر المتوسط' },
  ];
  const r = relatedQuestions(qs, GOOD);
  assert.equal(r.kept.length, 2);
  assert.equal(r.dropped.length, 1);
  assert.ok(r.dropped[0].prompt.includes('فرنسا'));
});

test('أهم كلمات النص', () => {
  const terms = keyTermsOf(GOOD, 8);
  assert.ok(terms.length > 3);
  assert.ok(terms.some((t) => t.indexOf('المناخ') >= 0 || t.indexOf('مناخ') >= 0), terms.join(','));
});

test('البرومبت بيمنع الأسئلة من بره النص', () => {
  const p = photoBankPrompt({ text: GOOD, subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي', count: 15 });
  assert.ok(p.includes('15 سؤال'));
  assert.ok(p.includes('ممنوع أي سؤال من بره النص'));
  assert.ok(p.includes('دراسات اجتماعية'));
  assert.ok(p.length > 200);
});
