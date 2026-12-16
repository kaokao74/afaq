import test from 'node:test';
import assert from 'node:assert/strict';
import { ar, GRADES, SUBJECTS } from '../lib/format.js';

test('الأرقام بتتحول عربي-هندي', () => {
  assert.equal(ar(5), '٥');
  assert.equal(ar(20), '٢٠');
  assert.equal(ar(0), '٠');
});

test('القوائم الأساسية موجودة ومفهاش فراغات', () => {
  assert.ok(GRADES.length >= 6);
  assert.ok(SUBJECTS.length >= 5);
  for (const g of GRADES) assert.equal(String(g).trim(), String(g));
});
