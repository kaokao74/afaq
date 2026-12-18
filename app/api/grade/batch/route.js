import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { requireJSON, unavailableBody } from '@/lib/ai/guard';
import { gradePrompt } from '@/lib/ai/prompts';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { paperInputs, MAX_PAPERS, MAX_BYTES } from '@/lib/grading';
import { maskStudentName, maskFileName } from '@/lib/grading/mask';
import { parseAnswerKey, parseAnswerSheet, localGrade } from '@/lib/grading/answer-sheet';
import { normalizeGradeOutput, percentOf } from '@/lib/grading/parse';

export const runtime = 'nodejs';
export const maxDuration = 300;

// ===========================================================
// التصحيح التلقائي — النسخة اللي بتخفي الاسم وبتدي درجة لكل سؤال
// POST /api/grade/batch  (multipart/form-data)
//   files[]      أوراق الطلبة (صورة أو PDF)
//   answerKey    نموذج الإجابة كنص (أو generationId لامتحان محفوظ)
//   generationId اختياري
//   title/subject/grade اختياري
// ١) الاسم بيتشال من نص الورقة ومن اسم الملف قبل أي نداء موديل.
// ٢) الامتحان الموضوعي (اختيار من متعدد/صح وغلط/رقم) بيتصحح محليًا
//    من غير موديل ومن غير حصة.
// ٣) الباقي بيروح للموديل بنفس عقد التصحيح الموجود.
// ===========================================================

function keyFromExam(output) {
  const qs = Array.isArray(output?.questions) ? output.questions : [];
  return qs.map((q, i) => {
    const opts = (q.options || []).join(' / ');
    return `${i + 1}) ${q.text || ''}${opts ? `\n   الاختيارات: ${opts}` : ''}\n   الإجابة: ${q.answer || '—'}`;
  }).join('\n');
}

const sha = (s) => createHash('sha256').update(String(s || '')).digest('hex').slice(0, 32);

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let form;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'ماحصلش قراءة الطلب.' }, { status: 400 }); }

  const supabase = await createClient();

  let answerKey = String(form.get('answerKey') || '').trim();
  const generationId = String(form.get('generationId') || '').trim();
  let totalQuestions = Number(form.get('total')) || 0;
  const title = String(form.get('title') || '').trim() || 'تصحيح أوراق';

  if (!answerKey && generationId) {
    const { data: gen } = await supabase
      .from('generations')
      .select('id, kind, title, subject, grade, output')
      .eq('id', generationId)
      .maybeSingle();
    if (gen?.kind === 'exam') {
      answerKey = keyFromExam(gen.output || {});
      totalQuestions = (gen.output?.questions || []).length || totalQuestions;
    }
  }
  if (!answerKey) return NextResponse.json({ error: 'اكتب نموذج الإجابة الأول (أو اختار امتحان محفوظ).' }, { status: 400 });

  const key = parseAnswerKey(answerKey);
  if (!totalQuestions) totalQuestions = key.length;

  const files = form.getAll('files').filter((f) => f && typeof f !== 'string' && f.size);
  if (!files.length) return NextResponse.json({ error: 'ارفع ورقة طالب واحدة على الأقل.' }, { status: 400 });
  if (files.length > MAX_PAPERS) {
    return NextResponse.json({ error: `الحد ${MAX_PAPERS} ورقة في المرة. قسّمهم على دفعتين.` }, { status: 400 });
  }
  const big = files.find((f) => f.size > MAX_BYTES);
  if (big) return NextResponse.json({ error: `الملف «${maskFileName(big.name)}» أكبر من ٨ ميجا. صغّره وجرّب تاني.` }, { status: 413 });

  const papers = [];
  let maskedNames = 0;
  let modelCalls = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const label = `ورقة ${i + 1}`;
    const safeName = maskFileName(file.name, i + 1);   // الموديل مايشوفش اسم الملف

    try {
      const inputs = await paperInputs(file);
      const masked = maskStudentName(inputs.text || '');
      if (masked.hits) maskedNames += 1;

      // ---------- تصحيح محلي للامتحان الموضوعي ----------
      if (key.length && inputs.text) {
        const sheet = parseAnswerSheet(masked.text);
        const local = localGrade({ key, sheet });
        if (local) {
          const maxScore = local.maxScore;
          papers.push({
            label,
            status: 'graded',
            score: local.score,
            maxScore,
            percent: percentOf(local.score, maxScore),
            answers: local.answers,
            comment: 'تصحيح محلي للأسئلة الموضوعية (من غير موديل).',
            engine: 'local',
            masked: { names: masked.hits, fileName: safeName },
          });
          continue;
        }
      }

      // ---------- تصحيح بالموديل (الاسم اتشال) ----------
      const quota = await checkRateLimit(supabase, 'generate');
      const refund = () => refundRateLimit(supabase, 'generate');
      if (box) box.refund = refund;
      if (!quota.allowed) {
        papers.push({ label, error: quota.message, reason: quota.reason, status: 'error', masked: { names: masked.hits } });
        continue;
      }

      let data;
      let warning = null;
      try {
        modelCalls += 1;
        const r = await requireJSON({
          kind: 'grade',
          prompt: gradePrompt({ answerKey, studentText: masked.text, fileName: safeName, grade: String(form.get('grade') || '') }),
          images: inputs.images,
          params: { file: safeName },
        });
        data = r.data;
        warning = r.warning || null;
      } catch (e) {
        await refund();
        if (e.code === 'ai_unavailable') {
          papers.push({ label, error: e.message, reason: 'quota_exhausted', status: 'error', masked: { names: masked.hits } });
          continue;
        }
        throw e;
      }

      if (!data || (data.readable === false && !(data.answers || []).length)) {
        papers.push({
          label, status: 'error',
          error: `مش قادر أقرا الورقة دي. ${String(data?.comment || '').trim() || 'جرّب صورة أوضح أو ملف PDF فيه نص.'}`,
          masked: { names: masked.hits },
        });
        continue;
      }

      const g = normalizeGradeOutput(data, { totalQuestions: totalQuestions || 0 });
      if (!g.maxScore) {
        papers.push({ label, status: 'error', error: 'الورقة اتقرت بس مفيش أسئلة أقدر أصححها.', reason: 'no_questions', masked: { names: masked.hits } });
        continue;
      }
      papers.push({
        label,
        status: 'graded',
        score: g.score,
        maxScore: g.maxScore,
        percent: g.percent,
        answers: g.answers,
        comment: g.comment,
        warning: warning || null,
        engine: 'model',
        masked: { names: masked.hits, fileName: safeName },
      });
    } catch (e) {
      papers.push({ label, status: 'error', error: e.message || 'حصلت مشكلة في قراءة الملف.' });
    }
  }

  if (papers.length && papers.every((p) => p.reason === 'quota_exhausted')) {
    return NextResponse.json(unavailableBody({ message: papers[0].error }), { status: 503 });
  }

  const graded = papers.filter((p) => !p.error && p.maxScore > 0);
  const average = graded.length
    ? Math.round((graded.reduce((s, p) => s + p.score / p.maxScore, 0) / graded.length) * 1000) / 10
    : null;

  const engine = papers.every((p) => p.engine === 'local') ? 'local' : modelCalls ? (graded.some((p) => p.engine === 'local') ? 'hybrid' : 'model') : 'local';

  // ---------- الحفظ (لو الجداول لسه مش موجودة بنكمل من غير حفظ) ----------
  let saved = false;
  let runId = null;
  let saveNote = null;
  if (String(form.get('save') || '1') !== '0' && graded.length) {
    const { data: run, error: runErr } = await supabase.from('grade_runs').insert({
      owner_id: user.id,
      title: title.slice(0, 160),
      subject: String(form.get('subject') || '').trim() || null,
      grade: String(form.get('grade') || '').trim() || null,
      generation_id: generationId || null,
      total_questions: totalQuestions || 0,
      max_score: Math.max(...graded.map((p) => p.maxScore)),
      papers_count: graded.length,
      average,
      answer_key: answerKey.slice(0, 20000),
      key_hash: sha(answerKey),
      engine,
    }).select('id').single();

    if (runErr || !run) {
      saveNote = /grade_runs|does not exist|schema cache/i.test(runErr?.message || '')
        ? 'النتايج جاهزة، بس مش هتتحفظ في السجل لحد ما تنفّذ ملف الـmigration (v113).'
        : `النتايج جاهزة، بس الحفظ فشل: ${runErr?.message || 'خطأ غير معروف'}`;
    } else {
      runId = run.id;
      const rows = graded.map((p) => ({
        run_id: run.id,
        owner_id: user.id,
        label: p.label,
        status: p.status || 'graded',
        score: p.score,
        max_score: p.maxScore,
        percent: p.percent,
        answers: p.answers,
        comment: p.comment || null,
        engine: p.engine,
      }));
      const { error: papersErr } = await supabase.from('grade_papers').insert(rows);
      if (papersErr) saveNote = `التشغيل اتحفظ بس الأوراق مش: ${papersErr.message}`;
      else saved = true;
    }
  }

  return NextResponse.json({
    ok: true,
    runId,
    saved,
    note: saveNote,
    engine,
    average,
    count: papers.length,
    maskedNames,
    modelCalls,
    papers,
    csvUrl: runId ? `/api/grade/csv?runId=${runId}` : null,
  });
}

export async function POST(request) {
  const box = { refund: null };
  try {
    return await handle(request, box);
  } catch (e) {
    console.error('[afaq] unhandled grade/batch error:', (e && e.stack) || (e && e.message) || e);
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
