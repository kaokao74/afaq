// ===========================================================
// نص شرح الدرس — بيتولد مرة واحدة لكل درس وبيتخزن
// الفيديو والـPowerPoint بيستهلكوا نفس النص، فمفيش نداء موديل مكرر
// ===========================================================
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { requireJSON, looksLikeDemoPayload } from '@/lib/ai/guard';
import { teachingScriptPrompt } from '@/lib/ai/prompts';

export function normalizeScript(data, gen) {
  const raw = Array.isArray(data?.slides) ? data.slides : [];
  const slides = raw
    .map((s) => ({
      kind: 'content',
      title: String(s.title || '').trim(),
      points: (Array.isArray(s.points) ? s.points : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
        .slice(0, 4),
      narration: String(s.narration || '').trim(),
      image: String(s.image || s.imagePrompt || '').trim(),
      page: Number(s.page) || null,
    }))
    .filter((s) => s.title && (s.points.length || s.narration))
    .slice(0, 9);

  if (!slides.length) return null;

  const cover = {
    kind: 'cover',
    title: String(data?.title || gen.title || '').trim(),
    subtitle: [gen.subject, gen.grade].filter(Boolean).join(' · '),
    points: [],
    narration: `أهلاً بيكم. النهاردة هنشرح ${gen.title || 'الدرس'}.`,
  };

  return [cover, ...slides];
}

export async function getOrCreateScript(supabase, gen, { allowCache = true } = {}) {
  // ١) كاش
  if (allowCache) {
    const { data: cached, error } = await supabase
      .from('lesson_scripts')
      .select('slides, model')
      .eq('generation_id', gen.id)
      .maybeSingle();
    // كاش قديم فيه قالب تجريبي؟ بنتجاهله ونعيد التوليد
    if (!error && cached?.slides?.length && !looksLikeDemoPayload(cached.slides)) {
      return { slides: cached.slides, model: cached.model, cached: true };
    }
  }

  // ٢) توليد
  const subject = gen.subject || null;
  const grade = gen.grade || null;
  const topic = gen.title || '';

  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: gen.curriculum_id });
  const pages = curriculum
    ? await searchCurriculum(supabase, { curriculumId: curriculum.id, query: topic, limit: 4 })
    : [];
  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum?.title })) };

  // requireJSON بترمي ai_unavailable بدل ما ترجّع قالب — مفيش كاش لقالب
  const { data, model, warning } = await requireJSON({
    kind: 'script',
    prompt: teachingScriptPrompt({ lesson: topic, subject, grade, plan: gen.output || {}, ctx }),
    params: { lesson: topic, subject, grade },
  });

  const slides = normalizeScript(data, gen);
  if (!slides) return { slides: null, model, warning, cached: false };

  // ٣) تخزين (لو الجدول لسه مش موجود، منكسرش — بنكمل من غير كاش)
  if (allowCache && !looksLikeDemoPayload(slides)) {
    try {
      await supabase.from('lesson_scripts').insert({
        generation_id: gen.id,
        owner_id: gen.user_id || null,
        slides,
        model: model || null,
      });
    } catch {
      // الجدول مش موجود في نسخة قديمة من السكيما
    }
  }

  return { slides, model, warning, cached: false };
}
