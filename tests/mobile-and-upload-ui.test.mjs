import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// إصلاحات v108: الشريط السفلي والأرقام على الموبايل، زراير الرفع العربية،
// وسرعة أول تحميل للرئيسية. القياس الفعلي على ٣٦٠/٣٩٠px اتعمل بالمتصفح،
// والاختبارات دي بتحمي إن اللي اتقاس مايتغيّرش في الجولات الجاية.

const css = readFileSync('app/globals.css', 'utf8');

test('الشريط السفلي: كل التسع عناصر بيبانوا على ٣٦٠px (flex مش عرض ثابت)', () => {
  const media = css.slice(css.indexOf('@media (max-width: 899px)'));
  const navBlock = media.slice(0, media.indexOf('}', media.indexOf('.nav a {')));
  assert.match(navBlock, /\.nav a \{[^}]*flex: 1 1 0/, 'عناصر الشريط لازم تتمدد بالتساوي');
  assert.match(navBlock, /min-width: 0/, 'min-width:0 ضروري عشان العناصر تصغر');
  // ممنوع يرجع لعرض ثابت ٥٦/٥٨px اللي كان بيكسر الشاشة
  const navRule = media.slice(media.indexOf('.nav a {'), media.indexOf('}', media.indexOf('.nav a {')));
  assert.doesNotMatch(navRule, /flex: 0 0 auto/);
});

test('الشريط السفلي: سكرول أفقي كخطة بديلة للشاشات الأضيق من ٣٤٠px بس', () => {
  assert.match(css, /@media \(max-width: 340px\) \{\s*\.nav a \{ flex: 0 0 auto/, 'مفيش خطة بديلة للشاشات الضيقة جدًا');
});

test('جدول التغطية: قواعد الموبايل بعد القواعد الأصلية (نفس الأولوية)', () => {
  const base = css.indexOf('.cov-table { border-collapse: collapse;');
  const compact = css.lastIndexOf('.cov-table th:not(:first-child), .cov-table td:not(:first-child) { min-width: 40px; }');
  assert.ok(base > -1, 'قواعد الجدول الأصلية مش موجودة');
  assert.ok(compact > base, 'قواعد الموبايل لازم تيجي بعد الأصلية وإلا مش هتأثر');
  assert.match(css, /@media \(max-width: 430px\) \{\s*\.cov-table \{ font-size: 11\.5px/);
});

test('مفيش حقل ملف ظاهر بشكل المتصفح — كلها مخفية ورا زرار عربي', () => {
  const files = [
    'app/(app)/media/page.js',
    'app/(app)/shoot/page.js',
    'app/(app)/lesson/page.js',
    'app/(app)/bank/page.js',
    'components/UploadCurriculum.js',
    'components/ImportBundle.js',
  ];
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    const inputs = s.match(/<input[\s\S]*?type="file"[\s\S]*?\/>/g) || [];
    assert.ok(inputs.length > 0, `${f}: مفيش حقل ملف؟`);
    for (const tag of inputs) {
      const hidden = /display: 'none'|hidden/.test(tag);
      assert.ok(hidden, `${f}: حقل ملف ظاهر (هيظهر "Choose File"): ${tag.slice(0, 90)}`);
    }
    assert.match(s, /htmlFor=/, `${f}: مفيش label عربي مربوط بحقل الملف`);
  }
});

test('الرئيسية: قراءة المستخدم وقراءة آخر الأعمال بيمشوا مع بعض', () => {
  const s = readFileSync('app/(app)/home/page.js', 'utf8');
  assert.match(s, /Promise\.all\(\[/, 'الاستعلامات لسه بالتتابع');
  assert.match(s, /getCurrentUser\(\)/);
  assert.ok(s.indexOf('Promise.all') < s.indexOf("from('generations')"), 'الاستعلام لازم يبدأ جوه Promise.all');
});

test('getCurrentUser محفوظة في الكاش عشان الليّاوت والصفحة مايضربوش سوبابيز مرتين', () => {
  const s = readFileSync('lib/supabase/server.js', 'utf8');
  assert.match(s, /import \{ cache \} from 'react';/);
  assert.match(s, /export const getCurrentUser = cache\(async function getCurrentUser\(\)/);
  assert.match(s, /\}\);\s*$/m);
});

test('سطر مصدر خريطة الدرس عربي ومفيهوش رابط خام', () => {
  const s = readFileSync('lib/subject-tools.js', 'utf8');
  const line = s.split('\n').find((l) => l.includes("'egypt-map':"));
  assert.ok(line, 'سطر المصدر مش موجود');
  assert.doesNotMatch(line, /https?:\/\//, 'سطر المصدر فيه رابط خام');
  assert.match(line, /بيانات حدود المحافظات/);
});

test('الأرقام في الشاشات دي بتتكتب عربي-هندي مش لاتيني', () => {
  const school = readFileSync('components/SchoolClient.js', 'utf8');
  assert.match(school, /yearOptions\(\)\.map\(\(y\) => <option key=\{y\} value=\{y\}>\{ar\(y\)\}<\/option>\)/, 'سنين المدرسة لسه لاتيني');
  assert.doesNotMatch(school, /2026\/2027/, 'سنة لاتينية ظاهرة');

  const levels = readFileSync('app/(app)/levels/page.js', 'utf8');
  assert.match(levels, /صفحات الكتاب: \{data\.pages\.map\(\(n\) => ar\(n\)\)\.join\(' · '\)\}/, 'أرقام صفحات الكتاب لسه لاتيني');
  assert.match(levels, /\{ar\(st\.words\)\} كلمة/, 'عدّ الكلمات لسه لاتيني');

  const map = readFileSync('app/(app)/map-egypt/page.js', 'utf8');
  assert.match(map, /\{ar\(counts\[r\.key\]\)\}/, 'عدّ المحافظات لسه لاتيني');

  const video = readFileSync('components/VideoStudio.js', 'utf8');
  assert.match(video, /\{ar\(result\.mb\)\} ميجا/, 'حجم الفيديو لسه لاتيني');
  assert.match(video, /\{ar\(result\.seconds\)\} ثانية/, 'ثواني الفيديو لسه لاتيني');
});

test('مفيش نص إنجليزي في واجهة الألعاب والتصدير', () => {
  const games = readFileSync('app/(app)/games/page.js', 'utf8');
  assert.doesNotMatch(games, /Quiz Show/, 'Quiz Show لسه ظاهر');
  assert.doesNotMatch(games, />Excel</, 'Excel لسه ظاهر');
  const bar = readFileSync('components/ExportBar.js', 'utf8');
  assert.doesNotMatch(bar, />Word</, 'Word لسه ظاهر');
  assert.doesNotMatch(bar, />PowerPoint</, 'PowerPoint لسه ظاهر');
  assert.match(bar, /وورد/);
  assert.match(bar, /بوربوينت/);
});

test('رد الشات بيقول الصفحة اللي اتقرأ منها أو بيصرّح إنه مش من المنهج', () => {
  const client = readFileSync('app/(app)/chat/ChatClient.js', 'utf8');
  assert.match(client, /اتقرأ من الكتاب/, 'مفيش سطر صفحة الكتاب');
  assert.match(client, /مش من نص المنهج/, 'مفيش تنبيه إن الإجابة مش من المنهج');
  const route = readFileSync('app/api/chat/route.js', 'utf8');
  assert.match(route, /consulted/, 'المسار مش بيرجّع الصفحات المقروءة');
});
