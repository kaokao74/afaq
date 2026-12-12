import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { runJSON } from '@/lib/ai';
import {
  lessonPrompt, examPrompt, gamePrompt, worksheetPrompt, simplifyPrompt,
} from '@/lib/ai/prompts';
import { buildGameHtml } from '@/lib/game-html';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

const KINDS = ['lesson', 'exam', 'game', 'worksheet', 'simplify'];

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const kind = body.kind;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: 'نوع المخرج غير معروف' }, { status: 400 });

  const inputs = body.inputs || {};
  const subject = inputs.subject || null;
  const grade = inputs.grade || null;
  const topic = inputs.lesson || inputs.concept || '';

  if (kind !== 'exam' && !topic) {
    return NextResponse.json({ error: 'اكتب اسم الدرس أو المفهوم الأول' }, { status: 400 });
  }

  const supabase = await createClient();

  const quota = await checkRateLimit(supabase, 'generate');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
  }

  // ندوّر في المنهج على الدرس نفسه، عشان المخرج يبقى من الكتاب مش من فراغ
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: inputs.curriculumId });
  const pages = curriculum
    ? await searchCurriculum(supabase, { curriculumId: curriculum.id, query: topic, limit: 5 })
    : [];
  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum?.title })) };

  let prompt;
  switch (kind) {
    case 'lesson': prompt = lessonPrompt({ ...inputs, ctx }); break;
    case 'exam': prompt = examPrompt({ ...inputs, ctx }); break;
    case 'game': prompt = gamePrompt({ ...inputs, ctx }); break;
    case 'worksheet': prompt = worksheetPrompt({ ...inputs, ctx }); break;
    case 'simplify': prompt = simplifyPrompt({ ...inputs, ctx }); break;
  }

  const result = await runJSON({ kind, prompt, params: inputs });
  const output = result.data || {};

  // مخرج فاضي أو رفض؟ منحفظوش في «أعمالي» — بنرجّع خطأ واضح بدل صف بايظ
  const isEmpty =
    !output ||
    (kind === 'lesson' && !(output.steps?.length || output.objectives?.length)) ||
    (kind === 'exam' && !output.questions?.length) ||
    (kind === 'game' && !(output.questions?.length || output.pairs?.length)) ||
    (kind === 'worksheet' && !(output.exercises?.length || output.questions?.length)) ||
    (kind === 'simplify' && !(output.simple || output.plain || output.summary));

  if (result.model === 'demo-fallback' || isEmpty) {
    console.error('[afaq] المخرج مرفوض ومش هيتحفظ:', result.model, JSON.stringify(output).slice(0, 300));
    return NextResponse.json({
      error: result.warning
        || 'الموديل مرجّعش مخرج صالح، فمش هنحفظه في أعمالك. جرّب تاني.',
      warning: result.warning || null,
    }, { status: 502 });
  }

  const title = output.title || `${topic} — ${subject || ''}`;
  const sources = pages.slice(0, 3).map((p) => ({
    page: p.page_number,
    title: curriculum?.title || '',
    subject: curriculum?.subject || subject,
    grade: curriculum?.grade || grade,
  }));

  let html = null;
  if (kind === 'game') html = buildGameHtml(output, { subject, grade });

  const row = {
    user_id: user.id,
    kind,
    title,
    subject,
    grade,
    curriculum_id: curriculum?.id || null,
    inputs,
    output,
    html,
    sources,
    model: result.model,
    warning: result.warning || null,
  };

  let { data: saved, error } = await supabase.from('generations').insert(row).select('id').single();

  // قاعدة بيانات لسه ماشية على schema قديم من غير عمود warning
  if (error && /warning/i.test(error.message)) {
    const { warning, ...legacy } = row;
    ({ data: saved, error } = await supabase.from('generations').insert(legacy).select('id').single());
  }

  if (error) {
    console.error('generations insert failed:', error.message);
    return NextResponse.json({ error: 'المخرج اتولد بس ماقدرتش أحفظه: ' + error.message }, { status: 500 });
  }

  return NextResponse.json({
    id: saved?.id,
    title,
    provider: result.provider,
    warning: result.warning,
    sources,
    output,
  });
}
