import test from 'node:test';
import assert from 'node:assert/strict';
import { DOC_TYPES, DOC_IDS, docSpec, normalizeDoc, docTitle, docPrompt, docsNote } from '../lib/docs.js';

test('أربع أنواع مستندات، لكل واحد معرف واسم', () => {
  assert.equal(DOC_TYPES.length, 4);
  assert.deepEqual(DOC_IDS, ['exit', 'parent', 'rubric', 'quick']);
  for (const d of DOC_TYPES) {
    assert.ok(d.label.length > 3);
    assert.equal(docSpec(d.id).label, d.label);
  }
  assert.equal(docSpec('nope'), null);
});

test('التطبيع: بيشيل الأقسام الفاضية والسطور الفاضية', () => {
  const out = normalizeDoc({
    title: 'تذكرة',
    sections: [
      { heading: 'الأسئلة', lines: ['١) سؤال', '  ', '٢) سؤال تاني'] },
      { heading: '', lines: ['مش هيتقبل'] },
      { heading: 'فاضي', lines: [] },
    ],
    answers: ['إجابة', ''],
  }, 'exit', { lesson: 'الكسور' });
  assert.equal(out.sections.length, 1);
  assert.deepEqual(out.sections[0].lines, ['١) سؤال', '٢) سؤال تاني']);
  assert.deepEqual(out.answers, ['إجابة']);
  assert.equal(out.docType, 'exit');
  assert.equal(out.title, 'تذكرة');
});

test('مخرج فاضي أو من غير أقسام = مفيش مستند (مش بنحفظ صف بايظ)', () => {
  assert.equal(normalizeDoc({}, 'exit'), null);
  assert.equal(normalizeDoc({ sections: [] }, 'exit'), null);
  assert.equal(normalizeDoc({ sections: [{ heading: 'x', lines: [] }] }, 'exit'), null);
  assert.equal(normalizeDoc({ sections: [{ heading: 'x', lines: ['y'] }] }, 'nope'), null);
  assert.equal(normalizeDoc(null, 'exit'), null);
});

test('العنوان الافتراضي بيقول نوع المستند والمادة والصف', () => {
  assert.equal(docTitle('exit', 'الكسور', 'رياضيات', 'الرابع الابتدائي'), 'تذكرة خروج: الكسور (رياضيات — الرابع الابتدائي)');
  assert.equal(docTitle('rubric', '', 'علوم', 'الخامس الابتدائي'), 'روبرك تقييم — علوم — الخامس الابتدائي');
  assert.equal(docTitle('parent'), 'رسالة لولي أمر');
  assert.equal(docTitle('nope', '', '', ''), 'مستند');
});

test('البرومبت: بيحط الدرس والمادة والصف، وبيضيف صفحات الكتاب لما تكون موجودة', () => {
  const p = docPrompt('exit', {
    lesson: 'الكسور', subject: 'رياضيات', grade: 'الرابع الابتدائي',
    ctx: { pages: [{ page_number: 12, content: 'نص الصفحة' }] },
    notes: 'خليها سهلة',
  });
  assert.match(p.system, /تذكرة خروج/);
  assert.match(p.user, /الكسور/);
  assert.match(p.user, /رياضيات/);
  assert.match(p.user, /صفحة 12/);
  assert.match(p.user, /خليها سهلة/);
  const bare = docPrompt('parent', { lesson: 'الكلام المهذب', subject: 'لغة عربية', grade: 'الثالث الابتدائي' });
  assert.match(bare.user, /مفيش صفحات من الكتاب/);
  assert.equal(docPrompt('nope', {}), null);
});

test('ملاحظة الصدق: بتظهر بس لما المستند مش مبني على الكتاب', () => {
  assert.equal(docsNote(true), null);
  assert.match(docsNote(false), /مش مبني على صفحات من الكتاب/);
});
