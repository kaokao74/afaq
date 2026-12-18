import { NextResponse } from 'next/server';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { requireJSON, unavailableBody } from '@/lib/ai/guard';
import { gradePrompt } from '@/lib/ai/prompts';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { paperInputs, normalizeGrade, MAX_PAPERS, MAX_BYTES } from '@/lib/grading';
import { maskStudentName, maskFileName } from '@/lib/grading/mask';

export const runtime = 'nodejs';
export const maxDuration = 300;

// نموذج الإجابة من امتحان محفوظ
function keyFromExam(output) {
  const qs = Array.isArray(output?.questions) ? output.questions : [];
  return qs.map((q, i) => {
    const opts = (q.options || []).join(' / ');
    return `${i + 1}) ${q.text || ''}${opts ? `\n   الاختيارات: ${opts}` : ''}\n   الإجابة: ${q.answer || '—'}`;
  }).join('\n');
}

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let form;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'ماحصلش قراءة الطلب.' }, { status: 400 }); }

  const supabase = await createClient();

  // ---------- نموذج الإجابة ----------
  let answerKey = String(form.get('answerKey') || '').trim();
  const generationId = String(form.get('generationId') || '').trim();
  let totalQuestions = Number(form.get('total')) || 0;

  if (!answerKey && generationId) {
    const { data: gen } = await supabase
      .from('generations')
      .select('id, kind, title, output')
      .eq('id', generationId)
      .maybeSingle();
    if (gen?.kind === 'exam') {
      answerKey = keyFromExam(gen.output || {});
      totalQuestions = (gen.output?.questions || []).length || totalQuestions;
    }
  }
  if (!answerKey) {
    return NextResponse.json({ error: 'اكتب نموذج الإجابة الأول (أو اختار امتحان محفوظ).' }, { status: 400 });
  }

  const keyFile = form.get('keyFile');
  if (keyFile && typeof keyFile !== 'string' && keyFile.size) {
    try {
      const kp = await paperInputs(keyFile);
      if (kp.text) answerKey = `${answerKey}\n\n${kp.text}`.slice(0, 9000);
    } catch {
      // ملف النموذج مش مقروء: بنكمل بالنص المكتوب
    }
  }

  const files = form.getAll('files').filter((f) => f && typeof f !== 'string' && f.size);
  if (!files.length) return NextResponse.json({ error: 'ارفع ورقة طالب واحدة على الأقل.' }, { status: 400 });
  if (files.length > MAX_PAPERS) {
    return NextResponse.json({ error: `الحد ${MAX_PAPERS} ورقة في المرة. قسّمهم على دفعتين.` }, { status: 400 });
  }
  const big = files.find((f) => f.size > MAX_BYTES);
  if (big) return NextResponse.json({ error: `الملف «${big.name}» أكبر من ٨ ميجا. صغّره وجرّب تاني.` }, { status: 413 });

  const papers = [];
  for (const file of files) {
    const name = file.name || 'ورقة';
    try {
      const inputs = await paperInputs(file);

      const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
      if (!quota.allowed) {
        papers.push({ fileName: name, error: quota.message, reason: quota.reason });
        continue;
      }

      let data;
      let warning = null;
      try {
        // الاسم ما يوصلش للموديل: بنشيله من اسم الملف ومن نص الورقة،
        // والمعلم لسه شايف الاسم الحقيقي في النتيجة.
        const safeName = maskFileName(name);
        const masked = maskStudentName(inputs.text || '');
        const studentText = masked.text || inputs.text || '';
        const r = await requireJSON({
          kind: 'grade',
          prompt: gradePrompt({ answerKey, studentText, fileName: safeName }),
          images: inputs.images,
          params: { file: safeName },
        });
        data = r.data;
        warning = r.warning || null;
      } catch (e) {
        await refund();
    if (e.code === 'ai_unavailable') {
          // مفيش تصحيح حقيقي: الورقة بتتعلّم كفشل، مش درجة صفر
          papers.push({ fileName: name, error: e.message, reason: 'quota_exhausted' });
          continue;
        }
        throw e;
      }

      if (!data || (data.readable === false && !(data.answers || []).length)) {
        papers.push({
          fileName: name,
          error: `مش قادر أقرا الورقة دي. ${String(data?.comment || '').trim() || 'جرّب صورة أوضح أو ملف PDF فيه نص.'}`,
        });
        continue;
      }

      const g = normalizeGrade(data, totalQuestions);
      if (!g.total) {
        papers.push({ fileName: name, error: 'الورقة اتقرت بس مفيش أسئلة أقدر أصححها. اتأكد إن نموذج الإجابة فيه أسئلة، أو ارفع صورة أوضح.', reason: 'no_questions' });
        continue;
      }
      papers.push({
        fileName: name,
        ...g,
        note: inputs.note || '',
        warning: warning || null,
      });
    } catch (e) {
      papers.push({ fileName: name, error: e.message || 'حصلت مشكلة في قراءة الملف.' });
    }
  }

  // كل الأوراق وقعت بسبب الحصة؟ ده فشل الخدمة، مش نتيجة تصحيح
  if (papers.length && papers.every((p) => p.reason === 'quota_exhausted')) {
    return NextResponse.json(unavailableBody({ message: papers[0].error }), { status: 503 });
  }

  const scored = papers.filter((p) => !p.error && p.total > 0);
  const average = scored.length
    ? Math.round((scored.reduce((s, p) => s + p.score / p.total, 0) / scored.length) * 1000) / 10
    : null;

  return NextResponse.json({ papers, average, count: papers.length });
}

// أي استثناء غير متوقع: استرجاع الحصة (لو اتخصمت) ورد عربي واضح — مش 500 صامت
export async function POST(request) {
  const box = { refund: null };
  try {
    return await handle(request, box);
  } catch (e) {
    console.error('[afaq] unhandled route error:', (e && e.stack) || (e && e.message) || e);
    let refunded = false;
    try {
      if (typeof box.refund === 'function') refunded = Boolean(await box.refund());
    } catch (re) {
      console.error('[afaq] refund after crash failed:', re && re.message);
    }
    return NextResponse.json({
      ...busyBody({ timedOut: isTimeoutError(e), refunded }),
      detail: String((e && e.message) || e).slice(0, 200),
    }, { status: 503 });
  }
}
