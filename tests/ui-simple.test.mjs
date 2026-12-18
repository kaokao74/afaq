import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// v134 — طلب المستخدم (١٨ ديسمبر): «خلي الـUI بسيط على المعلم، والسبورة
// زرار تكبير يخليها بطول الشاشة». الاختبارات دي بتحمي اللي اتعمل.

const read = (f) => readFileSync(f, 'utf8');

test('زرار التكبير: مكوّن واحد بيستخدم Fullscreen API وبينزل لبديل بالـCSS', () => {
  const s = read('components/FullscreenBox.js');
  assert.match(s, /requestFullscreen/, 'ملء الشاشة الحقيقي مش موجود');
  assert.match(s, /webkitRequestFullscreen/, 'مفيش دعم سفاري');
  assert.match(s, /setMode\('fake'\)/, 'مفيش وضع بديل لما المتصفح يرفض');
  assert.match(s, /is-fake/, 'كلاس الوضع البديل مش موجود');
  assert.match(s, /fs-lock/, 'قفل سكرول الصفحة في الوضع البديل مش موجود');
  assert.match(s, /'Escape'/, 'Esc مش بيرجّع من الوضع البديل');
  assert.match(s, /fullscreenchange/, 'الحالة مش بتتزامن مع المتصفح');
});

test('السبورة فيها زرار تكبير واحد واضح وبيستخدم المكوّن', () => {
  const s = read('app/(app)/board/page.js');
  assert.match(s, /import FullscreenBox from '@\/components\/FullscreenBox'/);
  assert.match(s, /كبّر السبورة/);
  assert.match(s, /\bwide\b/, 'الزرار مش عريض على الموبايل');
  assert.match(s, /sandbox="allow-scripts allow-same-origin allow-downloads allow-modals"/, 'إعدادات أمان الإطار اتغيرت');
});

test('السبورة نفسها: شريط أدوات أبسط وزرار تكبير واحد بس', () => {
  const s = read('lib/board/board-html.js');
  assert.match(s, /PRIMARY_TOOLS = \['pen', 'eraser', 'text'\]/);
  assert.match(s, /id="shapes"/, 'الأشكال مش متجمعة');
  assert.match(s, /min-height:44px/, 'أزرار السبورة صغيرة على اللمس');
  assert.doesNotMatch(s, /id="bFull"/, 'زرار تكبير مكرر جوه السبورة');
  assert.match(s, /window\.AfaqBoard/, 'الـAPI بتاع السبورة اتكسر');
  assert.match(s, /localStorage\.setItem/, 'الحفظ التلقائي اتكسر');
});

test('العرض والمحاكاة بيستخدموا نفس زرار التكبير', () => {
  const pres = read('components/PresentationsClient.js');
  assert.match(pres, /import FullscreenBox/);
  assert.match(pres, /كبّر العرض/);
  const sim = read('app/(app)/sims/[id]/page.js');
  assert.match(sim, /import FullscreenBox/);
  assert.match(sim, /كبّر المحاكاة/);
});

test('الرئيسية: ستة أزرار كبيرة والباقي مقفول تحت «كل الأدوات»', () => {
  const s = read('app/(app)/home/HomeClient.js');
  const primary = s.slice(s.indexOf('const PRIMARY = ['), s.indexOf('/* كل الأدوات'));
  const hrefs = primary.match(/href: '([^']+)'/g) || [];
  assert.equal(hrefs.length, 6, 'مش ٦ أزرار أساسية');
  assert.match(s, /showAll/, 'كل الأدوات مش مقفولة');
  assert.match(s, /كل الأدوات/);
  // مفيش أداة ضاعت: كل مسارات الأدوات القديمة لسه موجودة في القايمة الكاملة
  for (const href of ['/shoot', '/map', '/plan', '/levels', '/simplify', '/bank', '/worksheet',
    '/grade', '/docs', '/video', '/stories', '/sims', '/classroom', '/game', '/games/cube',
    '/works', '/library', '/media', '/prompts', '/coverage', '/school', '/parents', '/lab', '/map-egypt']) {
    assert.ok(s.includes(`'${href}'`), 'أداة ضاعت: ' + href);
  }
});

test('الشريط الجانبي اتقصّر والتبويبات فيها السبورة', () => {
  const s = read('components/ds/AppShell.js');
  const nav = s.slice(s.indexOf('const GROUPS = ['), s.indexOf('const TABS = ['));
  const items = (nav.match(/\{ href: '[^']+', icon: '[^']+', label: '[^']+' \}/g) || []);
  assert.ok(items.length <= 14, 'الشريط لسه طويل: ' + items.length);
  const tabs = s.slice(s.indexOf('const TABS = ['), s.indexOf('function initials'));
  assert.match(tabs, /href: '\/board'/);
});

test('كل الأدوات: مجموعة واحدة مفتوحة في المرة، وعنوان وعدد لكل مجموعة', () => {
  const s = read('app/(app)/home/HomeClient.js');
  assert.match(s, /openGroup/, 'المجموعات مفتوحة كلها مرة واحدة');
  assert.match(s, /group-fold__head/);
  assert.match(s, /group-fold__meta/);
});

test('الوردي: البراند والشريط الجانبي بقوا وردي في الثيمين', () => {
  const t = read('app/ds/tokens.css');
  assert.match(t, /--brand: #D6336C;/);
  assert.match(t, /--chrome: #6E1737;/);
  assert.match(t, /--bg: #FDF5F8;/);
  const dark = t.slice(t.indexOf("[data-theme='dark']"));
  assert.match(dark, /--chrome: #120A0F;/);
});
