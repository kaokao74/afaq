import test from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNORATES, EGYPT_MAP, REGIONS, buildEgyptMapHtml, countByRegion, governorateByName, regionColor } from '../lib/egypt-map.js';

test('٢٧ محافظة، كل واحدة باسم عربي وعاصمة ومنطقة ومسار', () => {
  assert.equal(GOVERNORATES.length, 27);
  const names = new Set(GOVERNORATES.map((g) => g.ar));
  assert.equal(names.size, 27);
  for (const g of GOVERNORATES) {
    assert.ok(g.ar && g.cap && g.reg, g.ar);
    assert.ok(g.d.startsWith('M'), g.ar);
    assert.ok(g.cx > 0 && g.cy > 0, g.ar);
  }
});

test('المناطق بتجمع ٢٧', () => {
  const c = countByRegion();
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  assert.equal(total, 27);
  assert.equal(c['حضر'], 4);
  assert.equal(c['الصعيد'], 9);
  assert.equal(c['الوجه البحري'], 9);
  assert.equal(c['محافظات حدودية'], 5);
  for (const r of REGIONS) assert.ok(r.color.startsWith('#'), r.key);
});

test('عواصم معروفة', () => {
  assert.equal(governorateByName('القاهرة').cap, 'القاهرة');
  assert.equal(governorateByName('الدقهلية').cap, 'المنصورة');
  assert.equal(governorateByName('البحر الأحمر').cap, 'الغردقة');
  assert.equal(governorateByName('الوادي الجديد').cap, 'الخارجة');
  assert.equal(governorateByName('مش موجود'), null);
});

test('الخريطة أوفلاين: مفيش أي طلب شبكة', () => {
  const html = buildEgyptMapHtml({});
  assert.equal((html.match(/(src|href)=["']https?:/g) || []).length, 0);
  assert.match(html, /dir="rtl"/);
  assert.match(html, /viewBox="0 0 /);
  assert.equal((html.match(/class="gov"/g) || []).length, 27);
  assert.match(html, /window\.AfaqMap/);
  assert.ok(EGYPT_MAP.w === 1000 && EGYPT_MAP.h > 800);
});

test('لون المنطقة ثابت', () => {
  assert.equal(regionColor('الصعيد'), regionColor('الصعيد'));
  assert.notEqual(regionColor('الصعيد'), regionColor('حضر'));
  assert.equal(regionColor('غير معروف').length, 7);
});
