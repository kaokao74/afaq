import test from 'node:test';
import assert from 'node:assert/strict';
import {
  searchCurriculum, findPages, rankPages, queryTokens, wordMatches, normAr, bareWord,
  resolveCurriculumLoose, loadPages,
} from '../lib/retrieval.js';

// الحالة اللي المستخدم شافها على اللايف: مادة «دراسات اجتماعية» — «السادس
// الابتدائي»، سؤال «إيه الفرق بين الطقس والمناخ؟»، والرد قال «مفيش مصادر»
// رغم إن درس «الطقس والمناخ» في الكتاب المفهرس.
// السبب: دالة SQL بتطابق الكلمة بالحرف، فـ«مناخ» مش بتلاقي «والمناخ».

// عميل سوبابيز مزيّف: سلسلة استعلام حقيقية الشكل من غير شبكة
function fakeSupabase({ pages = [], curricula = [], rpcRows = [] } = {}) {
  const builder = (table) => {
    const st = { table, filters: [], order: null, range: null };
    const api = {
      select() { return api; },
      eq(col, val) { st.filters.push(['eq', col, val]); return api; },
      gte(col, val) { st.filters.push(['gte', col, val]); return api; },
      lte(col, val) { st.filters.push(['lte', col, val]); return api; },
      order(col, opts) { st.order = [col, opts]; return api; },
      limit() { return api; },
      range(a, b) { st.range = [a, b]; return api; },
      maybeSingle() { return Promise.resolve({ data: rows()[0] || null, error: null }); },
      single() { return Promise.resolve({ data: rows()[0] || null, error: null }); },
      then(res, rej) { return Promise.resolve({ data: rows(), error: null }).then(res, rej); },
    };
    function rows() {
      let out = table === 'curriculum_pages' ? pages.slice() : curricula.slice();
      for (const [op, col, val] of st.filters) {
        if (op === 'eq') out = out.filter((r) => r[col] === val);
        if (op === 'gte') out = out.filter((r) => Number(r[col]) >= Number(val));
        if (op === 'lte') out = out.filter((r) => Number(r[col]) <= Number(val));
      }
      if (st.order && st.order[0]) {
        const col = st.order[0];
        out.sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0));
      }
      if (st.range) out = out.slice(st.range[0], st.range[1] + 1);
      return out;
    }
    return api;
  };
  return {
    from: builder,
    rpc: async () => ({ data: rpcRows, error: null }),
  };
}

const BOOK = [
  { page_number: 8, curriculum_id: 'c1', content: 'الوحدة الأولى: الموارد الطبيعية في مصر. المياه والتربة والهواء.' },
  { page_number: 12, curriculum_id: 'c1', content: 'الطقس هو حالة الجو في مكان وزمان معين، أما المناخ فهو متوسط حالة الجو في منطقة ما على مدى سنين طويلة.' },
  { page_number: 13, curriculum_id: 'c1', content: 'من عناصر الطقس: الحرارة والضغط والرياح والأمطار. قارن بين الطقس والمناخ في الجدول.' },
];

test('تطبيع عربي: «ال» والسوابق واللواحق', () => {
  assert.equal(normAr('الطَّقْس'), 'الطقس', 'التطبيع بيشيل التشكيل وبس');
  assert.equal(bareWord(normAr('الطَّقْس')), 'طقس');
  assert.equal(normAr('إجابة'), 'اجابه');
  assert.equal(bareWord('والمناخ'), 'مناخ');
  assert.equal(bareWord('بالمناخ'), 'مناخ');
  assert.equal(bareWord('الطقس'), 'طقس');
  assert.equal(bareWord('كتاب'), 'كتاب', 'ممنوع نقص حرف من كلمة سليمة');
  assert.deepEqual(queryTokens('إيه الفرق بين الطقس والمناخ؟'), ['طقس', 'مناخ']);
  assert.equal(wordMatches('والمناخ', 'مناخ'), true);
  assert.equal(wordMatches('المناخية', 'مناخ'), true);
  assert.equal(wordMatches('الكسور', 'مناخ'), false);
});

test('سؤال درس موجود بيرجّع صفحات فعلية لما دالة SQL ترجّع صفر', async () => {
  const supabase = fakeSupabase({ pages: BOOK, rpcRows: [] });
  const pages = await searchCurriculum(supabase, {
    curriculumId: 'c1', query: 'إيه الفرق بين الطقس والمناخ؟', limit: 6,
  });
  assert.ok(pages.length >= 1, 'لازم صفحة واحدة على الأقل');
  assert.equal(pages[0].page_number, 12, 'صفحة الدرس هي اللي تيجي الأول');
  assert.ok(pages.some((p) => p.page_number === 13), 'صفحة المقارنة كمان تيجي');
  assert.ok(!pages.some((p) => p.page_number === 8), 'صفحة مالهاش علاقة بالسؤال ماتجيش');
});

test('findPages بيقول النتيجة جت من البحث النصي مش من SQL', async () => {
  const supabase = fakeSupabase({ pages: BOOK, rpcRows: [] });
  const r = await findPages(supabase, { curriculumId: 'c1', query: 'الفرق بين الطقس والمناخ' });
  assert.equal(r.how, 'text');
  assert.equal(r.pages[0].page_number, 12);
});

test('لو دالة SQL رجّعت نتايج، بنستعملها من غير ما نقرا كل الصفحات', async () => {
  const supabase = fakeSupabase({
    pages: BOOK,
    rpcRows: [{ page_number: 13, content: 'من عناصر الطقس', rank: 0.9 }],
  });
  const r = await findPages(supabase, { curriculumId: 'c1', query: 'عناصر الطقس' });
  assert.equal(r.how, 'fts');
  assert.deepEqual(r.pages.map((p) => p.page_number), [13]);
});

test('سؤال كله كلمات وقف مابيرجّعش صفحات عشوائية', async () => {
  const supabase = fakeSupabase({ pages: BOOK, rpcRows: [] });
  const pages = await searchCurriculum(supabase, { curriculumId: 'c1', query: 'إيه ده يعني ازاي؟' });
  assert.deepEqual(pages, []);
  assert.deepEqual(rankPages(BOOK, 'إيه ده يعني ازاي؟'), []);
});

test('مفيش كتاب للصف: بندوّر على نفس المادة في صف تاني', async () => {
  const supabase = fakeSupabase({
    curricula: [
      { id: 'c5', subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي', status: 'indexed', title: 'دراسات خامسة' },
    ],
  });
  const loose = await resolveCurriculumLoose(supabase, { subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي' });
  assert.equal(loose?.id, 'c5');
  assert.equal(loose?.grade, 'الخامس الابتدائي');
});

test('قراءة الصفحات بتحترم نطاق الصفحات اللي المستخدم محدده', async () => {
  const supabase = fakeSupabase({ pages: BOOK, rpcRows: [] });
  const rows = await loadPages(supabase, { curriculumId: 'c1', pageFrom: 10, pageTo: 12 });
  assert.deepEqual(rows.map((r) => r.page_number), [12]);
});

test('كتاب مرفوع ولسه بيتفهرس: بنستخدمه برضه بدل ما نقول مفيش منهج', async () => {
  const supabase = fakeSupabase({
    curricula: [
      { id: 'c9', subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي', status: 'processing', title: 'دراسات سادسة' },
    ],
    pages: [{ page_number: 12, curriculum_id: 'c9', content: 'الطقس والمناخ' }],
    rpcRows: [],
  });
  const { resolveCurriculum } = await import('../lib/retrieval.js');
  const cur = await resolveCurriculum(supabase, { subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي' });
  assert.equal(cur?.id, 'c9', 'الكتاب المرفوع لازم يتلاقى حتى لو لسه بيتفهرس');
  const pages = await searchCurriculum(supabase, { curriculumId: cur.id, query: 'الفرق بين الطقس والمناخ' });
  assert.ok(pages.length >= 1);
});
