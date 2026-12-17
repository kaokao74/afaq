import test from 'node:test';
import assert from 'node:assert/strict';
import {
  kindOf, checkFile, safeName, storagePath, titleFromFile, mediaLabel, maxBytesFor, MEDIA_MAX_BYTES,
} from '../lib/media.js';

test('نوع الملف من الامتداد أو الـmime', () => {
  assert.equal(kindOf('درس.mp4'), 'video');
  assert.equal(kindOf('عرض.PPTX'), 'slides');
  assert.equal(kindOf('x', 'video/webm'), 'video');
  assert.equal(kindOf('x.pdf'), 'slides');
  assert.equal(kindOf('notes.txt'), null);
});

test('الملف الغلط أو الكبير بيترفض برسالة', () => {
  assert.equal(checkFile({ name: 'a.txt', size: 10 }).ok, false);
  const big = checkFile({ name: 'a.mp4', size: MEDIA_MAX_BYTES.video + 1 });
  assert.equal(big.ok, false);
  assert.match(big.reason, /ميجا/);
  const fine = checkFile({ name: 'a.mp4', size: 1024 });
  assert.equal(fine.ok, true);
  assert.equal(fine.kind, 'video');
  assert.equal(checkFile({ name: 'a.mp4', size: 0 }).ok, false);
});

test('الحد الأقصى لكل نوع', () => {
  assert.equal(maxBytesFor('video'), MEDIA_MAX_BYTES.video);
  assert.equal(maxBytesFor('slides'), MEDIA_MAX_BYTES.slides);
  assert.equal(maxBytesFor('nope'), 0);
});

test('الاسم الآمن لاتيني، وبيحفظ الامتداد، وكل مرة بياخد جزء عشوائي', () => {
  const a = safeName('درس المناخ.pptx');
  assert.match(a, /^[a-zA-Z0-9-]+\.pptx$/);
  assert.match(safeName('ملف عربي.pdf'), /\.pdf$/);
  assert.notEqual(safeName('درس المناخ.pptx'), safeName('درس المناخ.pptx'), 'جزء عشوائي عشان مفيش تصادم');
  assert.equal(safeName('درس المناخ.pptx', () => 0.5), safeName('درس المناخ.pptx', () => 0.5));
});

test('مسار التخزين جوه فولدر المستخدم و ASCII بالكامل', () => {
  const p = storagePath({ userId: 'u-1', curriculumId: 'c-1', lessonKey: 'مناخ-مصر', fileName: 'a.mp4' });
  assert.match(p, /^u-1\/c-1\/lesson-[a-z0-9]+\/[a-z0-9-]+\.mp4$/);
  assert.equal(storagePath({ userId: '', curriculumId: 'c', lessonKey: 'l', fileName: 'a.mp4' }), null);
  assert.equal(/^[A-Za-z0-9._\/-]+$/.test(p), true, p);
});

test('العنوان والمصدر', () => {
  assert.equal(titleFromFile('شرح_المناخ.mp4'), 'شرح المناخ');
  assert.match(mediaLabel({ kind: 'video', uploader: 'مس ميرا' }), /فيديو.*مس ميرا/);
  assert.match(mediaLabel({ kind: 'slides' }), /عرض/);
});

test('الملف المرفوع بيتربط بالدرس ومصدره معروف', () => {
  assert.equal(checkFile({ name: 'x.pptx', size: 1024, type: 'application/pdf' }).kind, 'slides');
  assert.equal(checkFile({ name: 'x.mov', size: 1024 }).kind, 'video');
  const label = mediaLabel({ kind: 'video' });
  assert.match(label, /مكتبة المحتوى/);
  assert.ok(MEDIA_MAX_BYTES.video > MEDIA_MAX_BYTES.slides);
});
