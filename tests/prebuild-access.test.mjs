import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPrepared } from '../lib/prebuild.js';

const stub = (result) => ({ rpc: async () => result });

test('مخرج جاهز بيرجع للمعلم العادي', async () => {
  const got = await getPrepared(stub({ data: { ok: true, payload: { title: 'مناخ مصر', steps: [] }, sources: [], title: 'مناخ مصر' }, error: null }),
    { curriculumId: 'c1', lessonKey: 'k1', kind: 'lesson', hash: 'h1', spec: 's1' });
  assert.equal(got?.payload?.title, 'مناخ مصر');
});

test('مخرج مرفوض (forbidden) بيرجع null — مش بيتقدّم كأنه موجود', async () => {
  const got = await getPrepared(stub({ data: { ok: false, reason: 'forbidden' }, error: null }),
    { curriculumId: 'c1', lessonKey: 'k1', kind: 'lesson', hash: 'h1' });
  assert.equal(got, null);
});

const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
const body = (name) => {
  const i = schema.indexOf(`create or replace function public.${name}`);
  assert.ok(i > 0, `الدالة ${name} مش موجودة`);
  const end = schema.indexOf('$$;', i);
  return schema.slice(i, end);
};

test('قراءة المكتبة مسموحة لأي مستخدم مسجّل (prebuild_get)', () => {
  const b = body('prebuild_get');
  assert.match(b, /auth\.uid\(\) is null/);
  assert.doesNotMatch(b, /prebuild_owns/);
  assert.match(b, /status = 'ready'/);
});

test('الخطة بتتعرض لأي مسجّل، وغير المالك بيشوف الجاهز بس', () => {
  const b = body('prebuild_plan');
  assert.match(b, /auth\.uid\(\) is null/);
  assert.match(b, /v_owner or i\.status = 'ready'/);
});

test('الكتابة لسه مقفولة على المالك (put / import / lessons)', () => {
  for (const name of ['prebuild_put', 'prebuild_import', 'prebuild_set_lessons', 'prebuild_begin', 'prebuild_fail', 'prebuild_delete_item']) {
    assert.match(body(name), /prebuild_owns/, `${name} لازم تفضل مقفولة`);
  }
});
