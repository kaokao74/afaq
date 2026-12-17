import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saveWork } from '../lib/save-work.js';

// بنك الأسئلة وتدرّج النص كانوا بيعرضوا النتيجة على الشاشة بس.
// الاختبار ده بيثبت إن الحفظ في «أعمالي» بيشتغل، وإن سكيما قديمة
// مابتكسرش الرد — بتقول للمعلم يشغّل خطوة SQL.

function fakeSupabase({ error = null, id = 'gen-1' } = {}) {
  const calls = [];
  const api = {
    insert(row) { calls.push(row); return api; },
    select() { return api; },
    single() { return Promise.resolve(error ? { data: null, error: { message: error } } : { data: { id }, error: null }); },
    then(res) { return Promise.resolve(error ? { data: null, error: { message: error } } : { data: { id }, error: null }).then(res); },
  };
  return { from: () => api, calls };
}

test('الحفظ بيكتب صف في generations ويرجّع الـid', async () => {
  const supabase = fakeSupabase({ id: 'gen-42' });
  const r = await saveWork(supabase, {
    user: { id: 'u1' }, kind: 'levels', title: 'الطقس والمناخ',
    subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي',
    inputs: { lesson: 'الطقس والمناخ' },
    output: { levels: [{ id: 'simple', label: 'مبسّط', text: 'نص' }] },
    sources: [12, 13], model: 'gemini',
  });
  assert.equal(r.saved, true);
  assert.equal(r.id, 'gen-42');
  assert.equal(r.note, null);
  const row = supabase.calls[0];
  assert.equal(row.kind, 'levels');
  assert.equal(row.user_id, 'u1');
  assert.equal(row.title, 'الطقس والمناخ');
  assert.deepEqual(row.sources, [12, 13]);
});

test('سكيما قديمة (check constraint) مابتكسرش الرد — بتقول خطوة SQL', async () => {
  const supabase = fakeSupabase({ error: 'new row for relation "generations" violates check constraint "generations_kind_check"' });
  const r = await saveWork(supabase, { user: { id: 'u1' }, kind: 'bank', title: 'بنك' });
  assert.equal(r.saved, false);
  assert.equal(r.id, null);
  assert.match(r.note, /SQL/);
  assert.match(r.note, /أعمالي/);
});

test('مفيش مستخدم: مفيش حفظ ومفيش استثناء', async () => {
  const r = await saveWork(fakeSupabase(), { user: null, kind: 'bank', title: 'x' });
  assert.equal(r.saved, false);
});

test('المسارين بينادوا saveWork وبيرجّعوا الحالة للواجهة', () => {
  const levels = readFileSync('app/api/levels/route.js', 'utf8');
  assert.match(levels, /saveWork\(supabase/);
  assert.match(levels, /kind: 'levels'/);
  assert.match(levels, /saved: save\.saved/);
  assert.match(levels, /saveNote: save\.note/);

  const bank = readFileSync('app/api/bank/route.js', 'utf8');
  assert.match(bank, /saveWork\(supabase/);
  assert.match(bank, /kind: 'bank'/);
  assert.match(bank, /savedWork: work\.saved/);

  // ومفيش لمس لمسار التصحيح (المستخدم قال سيبها زي ما هي)
  const grade = readFileSync('app/api/grade/route.js', 'utf8');
  assert.doesNotMatch(grade, /saveWork/);
});

test('السكيما بتوسّع أنواع الأعمال والنوعين الجداد موجودين في الواجهة', () => {
  const sql = readFileSync('supabase/schema.sql', 'utf8');
  assert.match(sql, /check \(kind in \('lesson', 'exam', 'game', 'worksheet', 'simplify', 'doc', 'bank', 'levels'\)\)/);
  assert.match(sql, /drop constraint if exists generations_kind_check/);

  const view = readFileSync('components/GenerationView.js', 'utf8');
  assert.match(view, /gen\.kind === 'bank' && <BankView/);
  assert.match(view, /gen\.kind === 'levels' && <LevelsView/);

  const labels = readFileSync('lib/format.js', 'utf8');
  assert.match(labels, /bank: 'بنك أسئلة'/);
  assert.match(labels, /levels: 'تدرّج النص'/);
});

test('الشات بقى بيشرح سبب «مفيش مصادر» بدل رسالة عامة', () => {
  const chat = readFileSync('app/api/chat/route.js', 'utf8');
  assert.match(chat, /resolveCurriculumLoose/);
  assert.match(chat, /availableLine/);
  assert.match(chat, /مفيش كتاب/);
  assert.match(chat, /مفهرس، بس مفيش صفحة فيها كلام السؤال/);
});
