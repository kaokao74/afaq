// ===========================================================
// كاش إجابات المساعد — نفس السؤال مايكلّفش نداء موديل تاني
// المفتاح: المادة + الصف + المنهج + نسخة المحتوى + نطاق الصفحات + السؤال المطبّع
// ===========================================================

const AR_DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g; // تشكيل + تطويل

// تطبيع السؤال: بيشيل التشكيل، ويوحّد الألف والياء والتاء المربوطة، ويوحّد المسافات
export function normalizeQuestion(text) {
  return String(text || '')
    .replace(AR_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[؟?！!.,،؛;:"'«»()\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// بصمة محتوى المنهج: بتتغير لو الصفحات اتغيرت أو الحالة اتغيرت
export async function curriculumVersion(supabase, curriculumId) {
  if (!curriculumId) return 'none';
  try {
    const [{ count }, { data: last }] = await Promise.all([
      supabase.from('curriculum_pages').select('id', { count: 'exact', head: true }).eq('curriculum_id', curriculumId),
      supabase.from('curriculum_pages').select('id').eq('curriculum_id', curriculumId).order('id', { ascending: false }).limit(1).maybeSingle(),
    ]);
    return `${count ?? 0}:${last?.id ?? 0}`;
  } catch {
    return 'unknown';
  }
}

export function scopeKey({ subject, grade, curriculumId, version, pageFrom, pageTo, question }) {
  return [
    subject || '-',
    grade || '-',
    curriculumId || 'none',
    version || 'v',
    pageFrom || 0,
    pageTo || 0,
    normalizeQuestion(question),
  ].join('|');
}

export async function getCached(supabase, key) {
  try {
    const { data, error } = await supabase.rpc('chat_cache_get', { p_scope_key: key });
    if (error || !data?.found) return null;
    return { answer: data.answer, sources: data.sources || [] };
  } catch {
    return null;
  }
}

export async function putCached(supabase, { key, question, subject, grade, curriculumId, version, answer, sources, model }) {
  try {
    await supabase.rpc('chat_cache_put', {
      p_scope_key: key,
      p_question: String(question).slice(0, 500),
      p_subject: subject || null,
      p_grade: grade || null,
      p_curriculum_id: curriculumId || null,
      p_version: version || null,
      p_answer: answer,
      p_sources: sources || [],
      p_model: model || null,
    });
  } catch {
    // الجدول مش موجود في نسخة قديمة من السكيما — بنكمل عادي
  }
}
