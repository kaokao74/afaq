import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { uploadFileName, uploadErrorMessage } from '../lib/media.js';
import { headerText, schoolHeader } from '../lib/school.js';

// انحدار v108: الرفع كان بينادي uploadFileName من غير ما يستوردها،
// فالمستخدم شاف "uploadFileName is not defined" والمكتبة فضلت فاضية.
// الاختبار ده بيمنع أي دالة مساعدة تتنادى في الواجهة من غير استيراد.

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

// كل دالة مصدّرة من lib/ — أي واحدة منها بتتنادى في الواجهة لازم تكون مستوردة
function libExports() {
  const names = new Set();
  for (const lib of walk('lib')) {
    const s = readFileSync(lib, 'utf8');
    for (const m of s.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)) names.add(m[1]);
    for (const m of s.matchAll(/export\s+const\s+(\w+)\s*=/g)) names.add(m[1]);
  }
  return names;
}

// كل الأسماء المربوطة في الملف: استيراد، متغير، تفكيك، دالة
function boundNames(s) {
  const names = new Set();
  for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from/g)) {
    for (const part of m[1].split(',')) {
      const n = part.trim().split(' as ').pop().trim();
      if (n) names.add(n);
    }
  }
  for (const m of s.matchAll(/(?:const|let|var)\s+(\w+)\s*=/g)) names.add(m[1]);
  for (const m of s.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) {
    for (const part of m[1].split(',')) {
      const n = part.split(':').pop().trim();
      if (n) names.add(n);
    }
  }
  for (const m of s.matchAll(/(?:function|class)\s+(\w+)/g)) names.add(m[1]);
  return names;
}

// كل الأسماء اللي بتتنادى كدالة جوه الملف
function calledNames(s) {
  const names = new Set();
  for (const m of s.matchAll(/(?<![\w.])([\w$]+)\s*\(/g)) names.add(m[1]);
  return names;
}

test('كل دالة مساعدة مستخدمة في الواجهة متستوردة (مفيش ReferenceError وقت الرفع)', () => {
  const exports = libExports();
  const missing = [];
  for (const f of [...walk('app'), ...walk('components')]) {
    const s = readFileSync(f, 'utf8');
    const called = calledNames(s);
    const bound = boundNames(s);
    for (const name of called) {
      if (!exports.has(name)) continue;
      if (bound.has(name)) continue;
      missing.push(`${f}: ${name}`);
    }
  }
  assert.deepEqual(missing, [], `دوال مستخدمة من غير استيراد:\n${missing.join('\n')}`);
});

test('صفحة الميديا ورفع المنهج بيستوردوا uploadFileName', () => {
  for (const f of ['app/(app)/media/page.js', 'components/UploadCurriculum.js']) {
    const s = readFileSync(f, 'utf8');
    assert.match(s, /uploadFileName\s*\(/, `${f}: المفروض بتستخدم uploadFileName`);
    assert.match(s, /import\s*\{[^}]*uploadFileName[^}]*\}\s*from\s*'@\/lib\/media'/, `${f}: uploadFileName مش مستوردة`);
  }
  // ورسالة الخطأ العربية كمان، لأنها كانت ناقصة في نفس السطر
  const media = readFileSync('app/(app)/media/page.js', 'utf8');
  assert.match(media, /import\s*\{[^}]*uploadErrorMessage[^}]*\}\s*from\s*'@\/lib\/media'/);
});

test('اسم الملف اللي بيتبعت للتخزين ASCII مهما كان الاسم عربي', () => {
  const cases = [
    ['u1/1700000000-شرح-المناخ.pptx', '1700000000-___-______.pptx'],
    ['u1/1700000000-climate.mp4', '1700000000-climate.mp4'],
    ['u1/اسم-فيه-مسافات وعلامات!.pdf', '___-___-_______________.pdf'],
    ['', 'file'],
  ];
  for (const [input, expected] of cases) {
    const got = uploadFileName(input);
    assert.equal(got, expected, `${input} -> ${got}`);
    assert.match(got, /^[a-zA-Z0-9._-]+$/, 'الاسم الناتج لازم ASCII');
  }
  assert.match(uploadErrorMessage('Invalid key'), /[\u0600-\u06FF]/, 'رسالة الخطأ لازم تبقى عربي');
});

test('ترويسة المدرسة بتطلع أرقام عربي-هندي (السطر اللي بيتطبع في الورق)', () => {
  const text = headerText(schoolHeader({ school: 'مدرسة النور', teacher: 'أ. كيرلس', year: '2026/2027', term: 'الترم الأول' }));
  assert.match(text, /٢٠٢٦\/٢٠٢٧/, 'السنة لسه لاتيني في الترويسة');
  assert.doesNotMatch(text, /[0-9]/, 'فيه رقم لاتيني في الترويسة');
  // والمعاينة على الشاشة كمان
  const client = readFileSync('components/SchoolClient.js', 'utf8');
  assert.match(client, /ar\(\[header\.year, header\.term\]/, 'معاينة الترويسة مش بتعدّي على ar');
});

test('كل هوك React مستخدم متستورد (ده اللي كان بيوقع /prompts)', () => {
  const HOOKS = ['useState', 'useEffect', 'useRef', 'useMemo', 'useCallback', 'useLayoutEffect',
    'useRouter', 'usePathname', 'useSearchParams', 'createContext', 'useContext', 'useReducer'];
  const missing = [];
  for (const f of [...walk('app'), ...walk('components')]) {
    const s = readFileSync(f, 'utf8');
    const imported = new Set();
    for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from/g)) {
      for (const part of m[1].split(',')) {
        const name = part.trim().split(' as ').pop().trim();
        if (name) imported.add(name);
      }
    }
    for (const h of HOOKS) {
      if (!new RegExp(`(?<![\\w.])${h}\\s*\\(`).test(s)) continue;
      if (imported.has(h)) continue;
      if (new RegExp(`(?:function|const|let|var)\\s+${h}\\b`).test(s)) continue;
      missing.push(`${f}: ${h}`);
    }
  }
  assert.deepEqual(missing, [], `هوكات مستخدمة من غير استيراد:\n${missing.join('\n')}`);
});
