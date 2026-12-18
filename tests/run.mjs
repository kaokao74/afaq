// مشغّل الاختبارات: بيشتغل على ويندوز ولينكس زي ما هو.
// node tests/run.mjs
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

// أي استثناء غير متوقع أثناء تحميل ملف اختبار = فشل صريح.
process.on('uncaughtException', (e) => {
  console.error('اختبار فشل في التحميل:', e && e.message);
  process.exit(1);
});
process.on('unhandledRejection', (e) => {
  console.error('اختبار فشل في التحميل:', (e && e.message) || e);
  process.exit(1);
});

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort();
if (!files.length) {
  console.error('مفيش ملفات اختبار في tests/.');
  process.exit(1);
}
for (const f of files) {
  await import(pathToFileURL(path.join(dir, f)).href);
}
