import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// كل مسار توليد لازم: (١) يلفّ نفسه في try/catch، (٢) يسترجع الحصة لو حصل انهيار،
// (٣) يرد JSON عربي بدل 500 صامت.
const ROUTES = [
  'app/api/generate/route.js',
  'app/api/stories/route.js',
  'app/api/presentations/route.js',
  'app/api/pack/route.js',
  'app/api/shoot/route.js',
  'app/api/bank/route.js',
  'app/api/docs/route.js',
  'app/api/levels/route.js',
  'app/api/lesson/paper/route.js',
  'app/api/bank/photo/route.js',
  'app/api/grade/route.js',
  'app/api/prep/route.js',
  'app/api/video/script/route.js',
];

for (const p of ROUTES) {
  test(`مسار محمي من الانهيار: ${p}`, () => {
    assert.equal(existsSync(p), true, `الملف مش موجود: ${p}`);
    const s = readFileSync(p, 'utf8');
    assert.match(s, /export async function POST\(request\) \{/, 'POST مش ملفوف');
    assert.match(s, /const box = \{ refund: null \};/, 'مفيش box للاسترجاع');
    assert.match(s, /return await handle\(request, box\);/, 'مفيش try حول التنفيذ');
    assert.match(s, /box\.refund = refund/, 'الاسترجاع مش مربوط');
    assert.match(s, /busyBody\(\{ timedOut: isTimeoutError\(e\), refunded \}\)/, 'مفيش رد عربي موحّد');
  });
}

test('صفحة الأوامر بتستورد useEffect (كانت بتقع بـReferenceError)', () => {
  const s = readFileSync('components/PromptLibrary.js', 'utf8');
  assert.match(s, /import \{[^}]*useEffect[^}]*\} from 'react';/);
  assert.match(s, /useEffect\(\(\) => \{/);
});
