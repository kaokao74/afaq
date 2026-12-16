import test from 'node:test';
import assert from 'node:assert/strict';
import { isApproved, approvalLabel, packApproval, approvalLine, APPROVED_LABEL, DRAFT_LABEL } from '../lib/approval.js';

test('المخرج بيفضل مسودة لحد ما يتعتمد', () => {
  assert.equal(isApproved({ id: 'a', approved_at: null }), false);
  assert.equal(approvalLabel({ id: 'a', approved_at: null }), DRAFT_LABEL);
  assert.equal(isApproved({ id: 'a', approved_at: '2026-12-16T10:00:00Z' }), true);
  assert.equal(approvalLabel({ id: 'a', approved_at: '2026-12-16T10:00:00Z' }), APPROVED_LABEL);
  assert.equal(isApproved(null), false);
});

test('ملخص اعتماد الحزمة بيعد الجاهز بس', () => {
  const items = {
    lesson: { status: 'ready', approved: '2026-12-16T10:00:00Z' },
    exam: { status: 'ready', approved: null },
    game: { status: 'failed' },
    deck: { status: 'blocked' },
  };
  const a = packApproval(items);
  assert.equal(a.ready, 2);
  assert.equal(a.approved, 1);
  assert.equal(a.pending, 1);
  assert.match(approvalLine(items), /1 معتمد من 2/);
});

test('كل حاجة معتمدة: سطر مختلف، ومفيش جاهز: مفيش سطر', () => {
  assert.match(approvalLine({ a: { status: 'ready', approved: 'x' } }), /كل المخرجات الجاهزة معتمدة/);
  assert.equal(approvalLine({ a: { status: 'failed' } }), null);
  assert.equal(approvalLine({}), null);
});
