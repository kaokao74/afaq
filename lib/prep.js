// ===========================================================
// ملاحظات وأدوات تحضير المعلم — نداء واحد لكل درس، وبيتخزن مع الدرس
// ===========================================================
import { requireJSON } from '@/lib/ai/guard';
import { prepPrompt } from '@/lib/ai/prompts';

const LISTS = ['objectives', 'keyPoints', 'mistakes', 'activities'];

export function normalizePrep(data) {
  const out = {};
  for (const k of LISTS) {
    out[k] = (Array.isArray(data?.[k]) ? data[k] : []).map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8);
  }
  out.timePlan = (Array.isArray(data?.timePlan) ? data.timePlan : [])
    .map((t) => ({ minutes: Math.max(0, Number(t?.minutes) || 0), activity: String(t?.activity || '').trim() }))
    .filter((t) => t.activity)
    .slice(0, 10);
  const empty = !out.objectives.length && !out.keyPoints.length && !out.mistakes.length && !out.timePlan.length && !out.activities.length;
  return empty ? null : out;
}

export async function getOrCreatePrep(supabase, gen, { allowCache = true } = {}) {
  if (allowCache) {
    const { data, error } = await supabase
      .from('generations')
      .select('prep')
      .eq('id', gen.id)
      .maybeSingle();
    if (!error && data?.prep && Object.keys(data.prep).length) {
      return { prep: data.prep, cached: true };
    }
  }

  const { data, warning } = await requireJSON({
    kind: 'prep',
    prompt: prepPrompt({ title: gen.title, subject: gen.subject, grade: gen.grade, plan: gen.output || {} }),
    params: { title: gen.title, subject: gen.subject, grade: gen.grade },
  });

  const prep = normalizePrep(data);
  if (!prep) return { prep: null, cached: false, warning };

  if (allowCache) {
    try {
      await supabase.from('generations').update({ prep }).eq('id', gen.id);
    } catch {
      // العمود لسه مش موجود في نسخة قديمة من السكيما — بنكمل من غير تخزين
    }
  }
  return { prep, cached: false, warning };
}
