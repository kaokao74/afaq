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
  let q = supabase
    .from('curricula')
    .select('id, title, subject, grade, status')
    .eq('status', 'indexed')
    .eq('subject', subject);
  if (grade) q = q.eq('grade', grade);
  const { data } = await q.order('created_at', { ascending: false }).limit(1);
  return data?.[0] || null;
}

// بيرجّع أفضل الصفحات للسؤال. الدالة search_curriculum معرّفة في SQL
export async function searchCurriculum(supabase, { curriculumId, query, limit = 6, pageFrom = null, pageTo = null }) {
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
