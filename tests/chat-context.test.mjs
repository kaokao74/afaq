import test from 'node:test';
import assert from 'node:assert/strict';
import { gradesInText, contextHint } from '../lib/chat-context.js';

test('بيقرا الصف من السؤال بصيغ مختلفة', () => {
  assert.deepEqual(gradesInText('عايز شرح للخامس الابتدائي'), ['الخامس الابتدائي']);
  assert.deepEqual(gradesInText('درس خامس ابتدائي عن المناخ'), ['الخامس الابتدائي']);
  assert.deepEqual(gradesInText('شرح للصف السادس الابتدائي'), ['السادس الابتدائي']);
  assert.deepEqual(gradesInText('عايز شرح للمناخ'), []);
});

test('تحذير لما الصف مختلف عن المحادثة', () => {
  const h = contextHint({ question: 'اشرح مناخ مصر للخامس الابتدائي', curriculum: { grade: 'السادس الابتدائي', subject: 'دراسات اجتماعية' } });
  assert.ok(h);
  assert.equal(h.mismatch, true);
  assert.equal(h.askedGrade, 'الخامس الابتدائي');
  assert.ok(h.message.includes('السادس الابتدائي'));
  assert.ok(h.message.includes('الخامس الابتدائي'));
  assert.equal(h.action.grade, 'الخامس الابتدائي');
  assert.equal(h.action.subject, 'دراسات اجتماعية');
});

test('مفيش تحذير لما نفس الصف أو السؤال مش بيذكر صف', () => {
  assert.equal(contextHint({ question: 'اشرح مناخ مصر للخامس الابتدائي', curriculum: { grade: 'الخامس الابتدائي' } }), null);
  assert.equal(contextHint({ question: 'اشرح مناخ مصر', curriculum: { grade: 'السادس الابتدائي' } }), null);
  assert.equal(contextHint({ question: 'اشرح مناخ مصر للخامس', curriculum: null }), null);
  assert.equal(contextHint({}), null);
});
