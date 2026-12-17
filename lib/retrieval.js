// ===========================================================
// الاسترجاع: Postgres Full-Text Search جوه Supabase
// مفيش embeddings ومفيش خدمة مدفوعة
// ===========================================================

// بيدوّر على المنهج المناسب لو المستخدم مختارش منهج معيّن
export async function resolveCurriculum(supabase, { subject, grade, curriculumId }) {
  if (curriculumId) {
    const { data } = await supabase
      .from('curricula')
      .select('id, title, subject, grade, status')
      .eq('id', curriculumId)
      .maybeSingle();
    if (data) return data;
  }
  if (!subject) return null;
  const pick = async (indexedOnly) => {
    let q = supabase
      .from('curricula')
      .select('id, title, subject, grade, status')
      .eq('subject', subject);
    if (indexedOnly) q = q.eq('status', 'indexed');
    if (grade) q = q.eq('grade', grade);
    const { data } = await q.order('created_at', { ascending: false }).limit(1);
    return data?.[0] || null;
  };
  // المفهرس الأول. ولو مفيش، بناخد أي كتاب مرفوع لنفس المادة والصف:
  // الكتاب ممكن يكون مرفوع ولسه بيتفهرس، وصفحاته موجودة
  const indexed = await pick(true);
  if (indexed) return indexed;
  return await pick(false);
}

// المناهج المفهرسة فعلًا: قراءة واحدة، ومنها الافتراضي ورسالة الخطأ مع بعض
export async function listIndexedCurricula(supabase) {
  const { data, error } = await supabase
    .from('curricula')
    .select('subject, grade')
    .eq('status', 'indexed');
  if (error) {
    console.error('listIndexedCurricula failed:', error.message);
    return [];
  }
  const seen = new Set();
  const out = [];
  for (const r of data || []) {
    if (!r?.subject || !r?.grade) continue;
    const k = `${r.subject}|${r.grade}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ subject: r.subject, grade: r.grade });
  }
  return out;
}

// سطر واحد يقول المتاح بالاسم، من غير أي قائمة مكتوبة بالإيد
export function availableLine(available) {
  const list = (available || []).map((a) => `${a.subject} — ${a.grade}`);
  if (!list.length) return 'مفيش أي منهج مفهرس على المنصة لحد دلوقتي.';
  const head = list.slice(0, 6).join('، ');
  const more = list.length > 6 ? `، وغيرها (${list.length - 6} كمان)` : '';
  return `المناهج المفهرسة دلوقتي: ${head}${more}.`;
}

// نداء دالة SQL المباشر (مطابقة كلمة بكلمة)
export async function rpcSearch(supabase, { curriculumId, query, limit = 6, pageFrom = null, pageTo = null }) {
  if (!curriculumId || !query) return [];
  const { data, error } = await supabase.rpc('search_curriculum', {
    p_curriculum_id: curriculumId,
    p_query: query,
    p_limit: limit,
    p_page_from: pageFrom || null,
    p_page_to: pageTo || null,
  });
  if (error) {
    console.error('search_curriculum failed:', error.message);
    return [];
  }
  return (data || []).map((row) => ({
    page_number: row.page_number,
    content: row.content,
    rank: row.rank,
  }));
}

// ===========================================================
// بحث نصي في JS — مش بيعتمد على مطابقة الكلمة بالحرف
// سبب الإضافة: search_curriculum في SQL بيطابق الكلمة زي ما هي، فـ«مناخ»
// مش بيلاقي «والمناخ» اللي في الكتاب، و«طقس» مش بيلاقي «الطقس» لو الـ«ال»
// اتلزقت بحرف قبله (و/ب/ل/ف/ك). النتيجة كانت إن أسئلة إجابتها في الكتاب
// بترجع «مفيش مصادر». الدالة دي بتطبّع الاتجاهين وبتقبل السوابق واللواحق.
// ===========================================================

const AR_STOP = new Set([
  'ازاي', 'ازاى', 'ايه', 'ليه', 'امتي', 'فين', 'مين', 'كام', 'هو', 'هي', 'ده', 'دي',
  'دول', 'علي', 'على', 'عن', 'من', 'في', 'الي', 'الى', 'او', 'ان', 'اللي', 'بس', 'كده',
  'يعني', 'يعنى', 'مع', 'عشان', 'لما', 'بعد', 'قبل', 'كل', 'حاجه', 'حاجات', 'اكون', 'اعمل',
  'مش', 'فيه', 'فيها', 'بين', 'بينهم', 'الفرق', 'وضح', 'اشرح', 'قولي', 'عرفني', 'فرق',
]);

// نفس منطق afaq_norm في SQL: تشكيل وتطويل، أ/إ/آ ← ا، ى ← ي، ة ← ه،
// أرقام عربي-هندي ← لاتيني، وأي رمز يبقى مسافة
export function normAr(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// شيل «ال» وسوابقها (وال/بال/كال/فال) من أول الكلمة، وبعدها حرف واحد
// (و/ف/ب/ل/ك) بس لو الكلمة لسه طويلة — عشان «كتاب» ماتبقاش «تاب»
export function bareWord(w) {
  const word = String(w || '');
  const withAl = word.replace(/^[وفبلك]?ال/, '');
  if (withAl !== word) return withAl;
  return word.replace(/^[وفبلك](?=.{4,})/, '');
}

// كلمات السؤال اللي تستاهل البحث (بعد شيل «ال» من أول الكلمة وكلمات الوقف)
export function queryTokens(query) {
  const words = normAr(query).split(' ').filter(Boolean);
  const out = [];
  for (const w of words) {
    if (w.length < 3) continue;
    const bare = bareWord(w);
    if (bare.length < 3) continue;
    if (AR_STOP.has(bare) || AR_STOP.has(w)) continue;
    if (!out.includes(bare)) out.push(bare);
  }
  return out;
}

// كلمة الكتاب تطابق كلمة السؤال لو هي هي، أو السؤال جوه الكلمة بسوابق
// (والمناخ ← مناخ)، أو الكلمة جوه كلمة السؤال بلواحق (مناخية ← مناخ)
export function wordMatches(bookWord, token) {
  if (!bookWord || !token) return false;
  if (bookWord === token) return true;
  const bare = bareWord(bookWord);
  if (bare === token) return true;
  if (token.length >= 3 && bare.startsWith(token)) return true;
  if (token.length >= 4 && token.startsWith(bare) && bare.length >= token.length - 2) return true;
  return false;
}

// ترتيب الصفحات: عدد كلمات السؤال اللي لقيناها، ووزن أعلى لو الصفحة فيها
// السؤال كامل زي ما هو مكتوب
export function rankPages(pages, query, { limit = 6 } = {}) {
  const tokens = queryTokens(query);
  if (!tokens.length) return [];
  const phrase = normAr(query);
  const scored = [];
  for (const page of pages) {
    const text = normAr(page.content);
    if (!text) continue;
    const words = text.split(' ');
    let score = 0;
    let hit = 0;
    for (const token of tokens) {
      let best = 0;
      for (const w of words) {
        if (w === token) { best = 1; break; }
        if (wordMatches(w, token)) best = Math.max(best, 0.7);
      }
      if (best) { hit += 1; score += best; }
    }
    if (!hit) continue;
    // كل كلمات السؤال موجودة = صفحة الدرس على الأرجح
    score += hit === tokens.length ? 1.5 : 0;
    if (phrase.length >= 6 && text.includes(phrase)) score += 1.5;
    // صفحات التمارين (نقاط كتير) تيجي بعد النص الدراسي
    const dots = (String(page.content).match(/\.{3,}/g) || []).length;
    score -= Math.min(dots, 3) * 0.15;
    scored.push({ page_number: page.page_number, content: page.content, rank: Number(score.toFixed(3)) });
  }
  scored.sort((a, b) => b.rank - a.rank || a.page_number - b.page_number);
  return scored.slice(0, limit);
}

// قراءة صفحات المنهج من الداتابيز (دفعات، عشان المنهج الكبير مايتقطعش)
export async function loadPages(supabase, { curriculumId, pageFrom = null, pageTo = null, max = 2000 }) {
  const out = [];
  const step = 500;
  for (let start = 0; start < max; start += step) {
    let q = supabase
      .from('curriculum_pages')
      .select('page_number, content')
      .eq('curriculum_id', curriculumId)
      .order('page_number', { ascending: true })
      .range(start, start + step - 1);
    if (pageFrom) q = q.gte('page_number', pageFrom);
    if (pageTo) q = q.lte('page_number', pageTo);
    const { data, error } = await q;
    if (error) {
      console.error('[afaq] loadPages:', error.message);
      break;
    }
    const rows = data || [];
    out.push(...rows);
    if (rows.length < step) break;
  }
  return out;
}

// البحث الكامل اللي كل الصفحات بتستخدمه: RPC الأول (سريع ومرتّب في
// الداتابيز)، ولو رجّع صفر بنقرا الصفحات ونرتّبها في JS بمطابقة بتقبل
// السوابق واللواحق العربية — ده اللي بيمنع «مفيش مصادر» لسؤال إجابته
// في الكتاب بالنص
export async function searchCurriculum(supabase, opts = {}) {
  const { curriculumId, query, limit = 6, pageFrom = null, pageTo = null } = opts;
  if (!curriculumId || !query) return [];
  const rpc = await rpcSearch(supabase, { curriculumId, query, limit, pageFrom, pageTo });
  if (rpc.length) return rpc;
  const all = await loadPages(supabase, { curriculumId, pageFrom, pageTo });
  return rankPages(all, query, { limit });
}

// نفس البحث بس مع بيان الطريقة اللي رجّعت النتيجة (للتشخيص والتست)
export async function findPages(supabase, opts = {}) {
  const { curriculumId, query, limit = 6, pageFrom = null, pageTo = null } = opts;
  if (!curriculumId || !query) return { pages: [], how: 'none' };
  const rpc = await rpcSearch(supabase, { curriculumId, query, limit, pageFrom, pageTo });
  if (rpc.length) return { pages: rpc, how: 'fts' };
  const all = await loadPages(supabase, { curriculumId, pageFrom, pageTo });
  const ranked = rankPages(all, query, { limit });
  return { pages: ranked, how: ranked.length ? 'text' : 'none' };
}

// لو مفيش منهج للصف ده، بندوّر على نفس المادة في أي صف مفهرس
export async function resolveCurriculumLoose(supabase, { subject, grade }) {
  if (!subject) return null;
  const { data } = await supabase
    .from('curricula')
    .select('id, title, subject, grade, status')
    .eq('status', 'indexed')
    .eq('subject', subject)
    .order('created_at', { ascending: false })
    .limit(5);
  const rows = data || [];
  if (!rows.length) return null;
  return rows.find((r) => r.grade !== grade) || rows[0];
}
