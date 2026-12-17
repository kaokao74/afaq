import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoardHtml, boardKey, BOARD_COLORS, BOARD_SIZES, BOARD_TOOLS, BOARD_W, BOARD_H } from '../lib/board/board-html.js';

test('مفتاح السبورة لكل درس، والاسم العربي بيتحول لمفتاح مقروء', () => {
  assert.equal(boardKey('مناخ مصر'), 'afaq-board:مناخ-مصر');
  assert.equal(boardKey(''), 'afaq-board:default');
  assert.equal(boardKey('  '), 'afaq-board:default');
  assert.notEqual(boardKey('درس أ'), boardKey('درس ب'));
});

test('الملف مستقل: مفيش أي طلب شبكة', () => {
  const html = buildBoardHtml({ lesson: 'مناخ مصر' }, { subject: 'دراسات', grade: 'الخامس' });
  assert.equal((html.match(/(src|href)=["']https?:/g) || []).length, 0);
  assert.match(html, /dir="rtl"/);
  assert.match(html, /window\.__BOARD__/);
});

test('كل أدوات الرسم موجودة', () => {
  const keys = BOARD_TOOLS.map((t) => t.key);
  for (const k of ['pen', 'eraser', 'line', 'arrow', 'rect', 'circle', 'text']) assert.ok(keys.includes(k), k);
  assert.equal(BOARD_COLORS.length, 6);
  assert.equal(BOARD_SIZES.length, 3);
});

test('الحفظ المحلي واللمس جوه الملف', () => {
  const html = buildBoardHtml({ lesson: 'س' }, {});
  assert.match(html, /localStorage\.setItem/);
  assert.match(html, /localStorage\.getItem/);
  assert.match(html, /pointerdown/);
  assert.match(html, /touch-action:none/);
  assert.match(html, /window\.AfaqBoard/);
  assert.equal(BOARD_W, 1600);
  assert.equal(BOARD_H, 1000);
});

test('العنوان والاسم بيوصلوا', () => {
  const html = buildBoardHtml({ lesson: 'مناخ مصر' }, { subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي', lesson: 'مناخ مصر' });
  assert.match(html, /مناخ مصر/);
  assert.match(html, /دراسات اجتماعية/);
  assert.match(html, /afaq-board:مناخ-مصر/);
});
