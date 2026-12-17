import test from 'node:test';
import assert from 'node:assert/strict';
import { handwritingQuality, paperPrompt, paperObjectiveSources, UNREADABLE, MAX_UNREADABLE_SHARE } from '../lib/paper-lesson.js';

const GOOD = 'الدرس: مناخ مصر. الأهداف: يعرّف الطالب الفرق بين المناخ والطقس، ويذكر عوامل تأثر المناخ في مصر. الخطوات: تهيئة بخمس دقايق بسؤال عن الجو النهاردة، بعدها شرح المفهوم بعشر دقايق، ثم نشاط جماعي في المجموعات عشرين دقيقة، وآخر خمس دقايق تقويم بتذكرة خروج. الوسائل: خريطة مصر وصور من الكتاب. الواجب: أسئلة صفحة ٢٣.';

test('ورق مقروء بيعدي', () => {
  const q = handwritingQuality(GOOD);
  assert.equal(q.ok, true, q.issues.join(' | '));
  assert.ok(q.stats.words > 40);
});

test('ورق مش مقروء بيترفض بسبب واضح', () => {
  const bad = handwritingQuality('مناخ ⟨؟⟩ ⟨؟⟩ ⟨؟⟩ ⟨؟⟩ ⟨؟⟩ ⟨؟⟩ ⟨؟⟩ ⟨؟⟩');
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.some((i) => i.includes('مش مقروءة')), bad.issues.join('|'));
  assert.ok(bad.stats.unreadableShare > MAX_UNREADABLE_SHARE);
  assert.equal(handwritingQuality('').ok, false);
});

test('العلامات بتتشال من النص اللي رايح للموديل', () => {
  const q = handwritingQuality(GOOD + ' كلمة ⟨؟⟩ هنا');
  assert.equal(q.text.includes('⟨؟⟩'), false);
});

test('كل هدف بيتوسم «من ورقك»', () => {
  assert.deepEqual(paperObjectiveSources(['هدف ١', 'هدف ٢']), ['paper', 'paper']);
  assert.deepEqual(paperObjectiveSources(null), []);
});

test('البرومبت بيمنع الإضافة من بره الورق ويحسب الدقايق', () => {
  const p = paperPrompt({ text: GOOD, subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي', duration: 45 });
  assert.ok(p.includes('ممنوع تضيف'));
  assert.ok(p.includes('45'));
  assert.ok(p.includes('missing'));
  assert.equal(UNREADABLE.length > 0, true);
});
