import test from 'node:test';
import assert from 'node:assert/strict';
import { localSections } from '../lib/export/slides-local.js';

// البديل اللي بيشتغل لما الموديل يفشل: شرائح من محتوى الدرس المحفوظ نفسه
const lessonOutput = {
  objectives: ['يتعرف على مناخ مصر', 'يقارن بين الساحل والداخل'],
  steps: [
    { title: 'التهيئة', detail: 'أسأل الطلاب عن جو النهاردة', minutes: 5 },
    { title: 'الشرح', detail: 'أشرح الفرق بين مناخ الساحل والداخل', minutes: 20 },
  ],
  activity: { title: 'نشاط', detail: 'يرسم الطلاب خريطة لمناطق المناخ' },
  assessment: { title: 'تقييم سريع', items: ['اذكر خاصيتين لمناخ مصر'] },
  homework: 'اكتب فقرة عن مناخ مدينتك',
};

test('شرائح من محتوى الدرس المحفوظ، مش قالب عام', () => {
  const sections = localSections({ kind: 'lesson', output: lessonOutput, title: 'مناخ مصر', subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي' });
  assert.ok(sections.length >= 4, 'لازم يكون فيه شرائح');
  const text = JSON.stringify(sections);
  assert.match(text, /مناخ مصر/, 'فيه محتوى الدرس');
  assert.match(text, /خريطة لمناطق المناخ/);
  assert.match(text, /مناخ مدينتك/);
  assert.ok(sections.every((x) => x.title && x.bullets.length), 'كل شريحة ليها عنوان ونقاط');
});
