import test from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY, GROUPS, fillPrompt, filterPrompts, groupLabel, FIELDS } from '../lib/prompt-library.js';

test('المكتبة فيها أوامر كفاية، وكل واحد له مجموعة معروفة ومعرف مميز', () => {
  assert.ok(LIBRARY.length >= 20, 'عدد الأوامر ' + LIBRARY.length);
  const ids = new Set();
  const groups = new Set(GROUPS.map((g) => g.id));
  for (const p of LIBRARY) {
    assert.ok(!ids.has(p.id), 'معرف مكرر: ' + p.id);
    ids.add(p.id);
    assert.ok(groups.has(p.group), 'مجموعة غريبة: ' + p.group);
    assert.ok(p.title.trim().length > 3);
    assert.ok(p.body.trim().length > 20);
  }
});

test('كل أمر فيه فراغ واحد على الأقل من الخانات المعروفة', () => {
  for (const p of LIBRARY) {
    const found = [...p.body.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
    assert.ok(found.length > 0, 'من غير فراغ: ' + p.id);
    for (const k of found) assert.ok(FIELDS.includes(k), 'فراغ مش معروف: ' + k + ' في ' + p.id);
  }
});

test('التعبئة بتحط اللي اتكتب وبس', () => {
  const out = fillPrompt('درس {{lesson}} لمادة {{subject}} لصف {{grade}}', { lesson: 'الكسور', subject: 'رياضيات', grade: 'الرابع' });
  assert.equal(out, 'درس الكسور لمادة رياضيات لصف الرابع');
  assert.equal(fillPrompt('درس {{lesson}}', {}), 'درس {{lesson}}');
  assert.equal(fillPrompt('درس {{lesson}}', { lesson: '   ' }), 'درس {{lesson}}');
  assert.equal(fillPrompt('درس {{lesson}}', { lesson: '  الكسور  ' }), 'درس الكسور');
  assert.equal(fillPrompt(null), '');
});

test('الفلترة: بالكلام وبالمجموعة مع بعض', () => {
  assert.equal(filterPrompts(LIBRARY, {}).length, LIBRARY.length);
  const parents = filterPrompts(LIBRARY, { group: 'parents' });
  assert.ok(parents.length >= 3);
  assert.ok(parents.every((p) => p.group === 'parents'));
  const found = filterPrompts(LIBRARY, { q: 'امتحان' });
  assert.ok(found.length >= 1);
  assert.ok(found.every((p) => `${p.title} ${p.body}`.includes('امتحان')));
  assert.equal(filterPrompts(LIBRARY, { q: 'امتحان', group: 'plan' }).length, 0);
  assert.equal(filterPrompts(null, { q: 'x' }).length, 0);
});

test('أسماء المجموعات بالعربي', () => {
  assert.equal(groupLabel('plan'), 'تحضير');
  assert.equal(groupLabel('parents'), 'أولياء الأمور');
  assert.equal(groupLabel('nope'), '');
});
