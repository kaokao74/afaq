import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toolFor, simForLesson, phetUrl, geogebraUrl, allTools, PHET_SIMS, TOOL_LICENSE,
} from '../lib/subject-tools.js';

test('محاكي العلوم بيتختار من اسم الدرس', () => {
  assert.equal(simForLesson('انكسار الضوء').id, 'bending-light');
  assert.equal(simForLesson('الدائرة الكهربية').id, 'circuit-construction-kit-dc');
  assert.equal(simForLesson('حالات المادة').id, 'states-of-matter');
  assert.equal(simForLesson('المجموعة الشمسية').id, 'my-solar-system');
  assert.equal(simForLesson('درس ملهوش علاقة'), null);
});

test('كل محاكي له رابط عربي سليم', () => {
  for (const s of PHET_SIMS) {
    const url = phetUrl(s.id);
    assert.match(url, /^https:\/\/phet\.colorado\.edu\/sims\/html\/[a-z0-9-]+\/latest\/[a-z0-9-]+_ar\.html$/);
  }
  assert.equal(phetUrl('../../etc'), null);
});

test('العلوم: محاكي مطابق أو عام، ومفيش رابط فاضي', () => {
  const hit = toolFor({ subject: 'علوم', lesson: 'انكسار الضوء' });
  assert.equal(hit.id, 'phet');
  assert.match(hit.label, /انكسار الضوء/);
  assert.ok(hit.embedUrl && hit.canEmbed);
  const miss = toolFor({ subject: 'علوم', lesson: 'الخلية' });
  assert.ok(miss.embedUrl && miss.canEmbed);
  assert.match(miss.note, /مفيش محاكي/);
});

test('الرياضيات: GeoGebra بالعربي وكل اللوحات', () => {
  assert.equal(geogebraUrl('graphing'), 'https://www.geogebra.org/graphing?lang=ar');
  assert.equal(geogebraUrl('3d'), 'https://www.geogebra.org/3d?lang=ar');
  assert.equal(geogebraUrl('nope'), 'https://www.geogebra.org/graphing?lang=ar');
  const t = toolFor({ subject: 'رياضيات', lesson: 'الكسور' });
  assert.equal(t.id, 'geogebra');
  assert.match(t.embedUrl, /lang=ar/);
});

test('الدراسات: خريطة المحافظات جوه أفق، ولينك uMap جانبي', () => {
  const t = toolFor({ subject: 'دراسات اجتماعية', lesson: 'مناخ مصر' });
  assert.equal(t.id, 'egypt-map');
  assert.equal(t.canEmbed, true);
  assert.ok(t.html && t.html.includes('class="gov"'), 'map html');
  assert.equal(t.embedUrl, null);
  assert.match(t.linkUrl, /^https:\/\/umap\.openstreetmap\.fr\//);
});

test('كل أداة معاها إسناد ظاهر', () => {
  for (const t of allTools()) {
    assert.ok(t, 'أداة موجودة');
    assert.ok(t.attribution && t.attribution.length > 10, `إسناد: ${t.id}`);
    assert.ok(TOOL_LICENSE[t.id], `ترخيص مسجل: ${t.id}`);
  }
  assert.match(TOOL_LICENSE.phet, /CC BY-NC/);
});

test('مادة مش مدعومة بترجّع null', () => {
  assert.equal(toolFor({ subject: 'لغة عربية', lesson: 'النحو' }), null);
  assert.equal(toolFor({}), null);
});

test('الأداة بتظهر لصفحة الدرس بلغتها', () => {
  const { toolFor: t } = { toolFor };
  assert.equal(t({ subject: 'علوم', lesson: 'الضوء' }).id, 'phet');
  assert.equal(t({ subject: 'رياضيات', lesson: 'الكسور' }).id, 'geogebra');
  assert.equal(t({ subject: 'دراسات اجتماعية', lesson: 'مناخ مصر' }).id, 'egypt-map');
  assert.equal(t({ subject: 'لغة عربية', lesson: 'النحو' }), null, 'مفيش أداة للعربي فمافيش كارت');
});
