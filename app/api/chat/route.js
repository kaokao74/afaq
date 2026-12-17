import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, resolveCurriculumLoose, searchCurriculum, listIndexedCurricula, availableLine } from '@/lib/retrieval';
import { requireChat, unavailableBody } from '@/lib/ai/guard';
import { chatPrompt } from '@/lib/ai/prompts';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { busyBody } from '@/lib/ai/budget';
import { curriculumVersion, scopeKey, getCached, putCached } from '@/lib/chat-cache';
import { contextHint } from '@/lib/chat-context';

export const runtime = 'nodejs';
export const maxDuration = 60;

const NOT_FOUND = 'مالقيتش ده في المنهج';
const HISTORY_LIMIT = 8;

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const question = String(body.question || '').trim();
  if (!question) return NextResponse.json({ error: 'اكتب سؤالك الأول' }, { status: 400 });

  const supabase = await createClient();

  const subject = body.subject || null;
  const grade = body.grade || null;

  // ---------- ١) المحادثة ----------
  let conv = null;
  if (body.conversationId) {
    const { data } = await supabase
      .from('conversations')
      .select('id, curriculum_id, title, page_from, page_to')
      .eq('id', body.conversationId)
      .maybeSingle();
    conv = data || null;
  }

  if (!conv) {
    // أول رسالة = محادثة جديدة
    const { data, error } = await supabase
      .from('conversations')
      .insert({
        user_id: user.id,
        curriculum_id: body.curriculumId || null,
        title: question.length > 60 ? question.slice(0, 60) + '…' : question,
        page_from: body.pageFrom || null,
        page_to: body.pageTo || null,
      })
      .select('id, curriculum_id, title, page_from, page_to')
      .single();
    if (error) return NextResponse.json({ error: 'ماحصلش فتح محادثة: ' + error.message }, { status: 500 });
    conv = data;
  } else if (body.pageFrom !== undefined || body.pageTo !== undefined || body.curriculumId) {
    // المستخدم غيّر نطاق الصفحات أو المنهج وسط المحادثة
    const patch = {};
    if (body.pageFrom !== undefined) patch.page_from = body.pageFrom || null;
    if (body.pageTo !== undefined) patch.page_to = body.pageTo || null;
    if (body.curriculumId) patch.curriculum_id = body.curriculumId;
    if (Object.keys(patch).length) {
      await supabase.from('conversations').update(patch).eq('id', conv.id);
      Object.assign(conv, patch);
    }
  }

  // ---------- ٢) ذاكرة المحادثة من الداتابيز ----------
  const { data: prev } = await supabase
    .from('chat_messages')
    .select('role, content, created_at')
    .eq('conversation_id', conv.id)
    .order('created_at', { ascending: true })
    .limit(40);
  const history = (prev || []).slice(-HISTORY_LIMIT).map((m) => ({ role: m.role, content: m.content }));

  // ---------- ٣) المنهج والبحث (مع نطاق الصفحات لو محدد) ----------
  let curriculum = await resolveCurriculum(supabase, {
    subject, grade, curriculumId: conv.curriculum_id || body.curriculumId,
  });
  // مفيش كتاب للصف ده بالظبط: بندوّر على نفس المادة في صف تاني مفهرس
  let gradeNote = null;
  if (!curriculum && subject && !conv.curriculum_id && !body.curriculumId) {
    const loose = await resolveCurriculumLoose(supabase, { subject, grade });
    if (loose) {
      curriculum = loose;
      gradeNote = `كتاب «${subject} — ${grade || 'الصف ده'}» مش مرفوع على المنصة، فالمصادر دي من «${loose.subject} — ${loose.grade}».`;
    }
  }
  // ---------- ٣.٥) الكاش ----------
  // بنستخدم الكاش بس لما السؤال يبقى أول رسالة في المحادثة (مفيش تاريخ يغيّر المعنى)
  const realSubject = curriculum?.subject || subject;
  const realGrade = curriculum?.grade || grade;
  const version = await curriculumVersion(supabase, curriculum?.id);
  const cacheable = history.length === 0 && body.noCache !== true;
  const key = scopeKey({
    subject: realSubject,
    grade: realGrade,
    curriculumId: curriculum?.id,
    version,
    pageFrom: conv.page_from,
    pageTo: conv.page_to,
    question,
  });

  if (cacheable) {
    const hit = await getCached(supabase, key);
    if (hit) {
      await supabase.from('chat_messages').insert([
        { user_id: user.id, conversation_id: conv.id, curriculum_id: curriculum?.id || null, role: 'user', content: question, sources: [] },
        { user_id: user.id, conversation_id: conv.id, curriculum_id: curriculum?.id || null, role: 'assistant', content: hit.answer, sources: hit.sources },
      ]);
      await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conv.id);

      return NextResponse.json({
        conversationId: conv.id,
        conversationTitle: conv.title,
        answer: hit.answer,
        sources: hit.sources,
        noSource: !hit.sources.length,
        consulted: (hit.sources || []).map((x) => Number(x.page)).filter(Boolean),
        sourceNote: !hit.sources.length
          ? (curriculum
            ? `الكتاب «${curriculum.title || curriculum.subject}» مفهرس، بس مفيش صفحة فيها كلام السؤال ده. الإجابة من معرفة عامة — راجعها قبل الحصة.`
            : 'الإجابة دي مش من نص المنهج — الموديل جاوب من معرفة عامة، فراجعها قبل ما تستخدمها في الحصة.')
          : (gradeNote || null),
        pageScope: conv.page_from || conv.page_to ? { from: conv.page_from, to: conv.page_to } : null,
        provider: 'cache',
        cached: true,
        warning: null,
        curriculum: curriculum ? { id: curriculum.id, title: curriculum.title } : null,
        contextHint: contextHint({ question, curriculum: curriculum ? { grade: realGrade, subject: realSubject } : null }),
      });
    }
  }

  // ---------- ٣.٦) حد الاستخدام (بيتحسب على النداءات الحقيقية بس) ----------
  const quota = await checkRateLimit(supabase, 'chat');
  const refund = () => refundRateLimit(supabase, 'chat');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
  }

  let pages = curriculum
    ? await searchCurriculum(supabase, {
        curriculumId: curriculum.id,
        query: question,
        limit: 6,
        pageFrom: conv.page_from,
        pageTo: conv.page_to,
      })
    : [];

  // فرصة تانية: كتاب الصف ده مفهرس بس الدرس مش فيه — ممكن يكون في كتاب
  // نفس المادة لصف تاني (الدرس بيتكرر بين الصفوف)، فبندوّر هناك ونقولها
  if (!pages.length && curriculum && subject) {
    const other = await resolveCurriculumLoose(supabase, { subject, grade: curriculum.grade });
    if (other && other.id !== curriculum.id) {
      const alt = await searchCurriculum(supabase, {
        curriculumId: other.id,
        query: question,
        limit: 6,
      });
      if (alt.length) {
        pages = alt;
        curriculum = other;
        gradeNote = `مفيش الصفحة دي في كتاب «${grade || 'الصف ده'}»، فالمصادر من «${other.subject} — ${other.grade}».`;
      }
    }
  }

  // ---------- ٤) الرد ----------
  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum?.title })) };
  const prompt = chatPrompt({ question, subject: realSubject, grade: realGrade, ctx, history });
  // محاولة تانية جوه نفس الطلب: الانقطاع المؤقت أشهر سبب لفشل أول نداء
  const ask = () => requireChat({
    prompt,
    params: {
      question,
      ctx,
      subject: realSubject,
      grade: realGrade,
      curriculum: curriculum
        ? { subject: curriculum.subject, grade: curriculum.grade, title: curriculum.title }
        : null,
    },
  });

  let result = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 2 && !result; attempt++) {
    try {
      const r = await ask();
      // رد فاضي مش إجابة: بنعامله زي الفشل ونجرب تاني
      if (String(r?.text || '').trim()) result = r;
      else lastErr = new Error('empty_answer');
    } catch (e) {
      lastErr = e;
    }
    if (!result && attempt === 0) await new Promise((res) => setTimeout(res, 700));
  }

  if (!result) {
    // مفيش رد حقيقي: الحصة بترجع للمعلم قبل ما نقول أي حاجة
    await refund();
    if (lastErr?.code === 'ai_unavailable') return NextResponse.json(unavailableBody(lastErr), { status: 503 });
    return NextResponse.json(busyBody({ timedOut: lastErr?.code === 'chain_timeout' }), { status: 503 });
  }

  const noSource = result.text.includes(NOT_FOUND) || !pages.length;
  // الصفحات اللي اتقرأت فعلًا — بتتعرض للمعلم حتى لو الموديل مذكرش رقم الصفحة
  const consulted = pages.map((p) => Number(p.page_number)).filter(Boolean).slice(0, 6);
  let sourceNote = null;
  if (noSource) {
    if (!curriculum) {
      const available = await listIndexedCurricula(supabase);
      sourceNote = subject
        ? `مفيش كتاب «${subject}${grade ? ' — ' + grade : ''}» مرفوع ومفهرس على المنصة، فالإجابة دي من معرفة عامة. ${availableLine(available)}`
        : `مفيش منهج محدد للسؤال ده، فالإجابة من معرفة عامة. ${availableLine(available)}`;
    } else if (curriculum.status && curriculum.status !== 'indexed') {
      sourceNote = `الكتاب «${curriculum.title || curriculum.subject}» مرفوع بس لسه بيتفهرس، فمفيش صفحات أبحث فيها. جرّب تاني بعد شوية، أو ارفع الكتاب تاني من صفحة المناهج. الإجابة دي من معرفة عامة — راجعها.`;
    } else {
      sourceNote = `الكتاب «${curriculum.title || curriculum.subject}» مفهرس، بس مفيش صفحة فيها كلام السؤال ده. الإجابة من معرفة عامة — راجعها قبل الحصة.`;
    }
    if (gradeNote) sourceNote = gradeNote + ' ' + sourceNote;
  } else if (gradeNote) {
    sourceNote = gradeNote;
  }
  const sources = noSource
    ? []
    : pages.slice(0, 3).map((p) => ({
        page: p.page_number,
        title: curriculum?.title || '',
        subject: curriculum?.subject || subject,
        grade: curriculum?.grade || grade,
      }));

  // ---------- ٥) الحفظ ----------
  await supabase.from('chat_messages').insert([
    { user_id: user.id, conversation_id: conv.id, curriculum_id: curriculum?.id || null, role: 'user', content: question, sources: [] },
    { user_id: user.id, conversation_id: conv.id, curriculum_id: curriculum?.id || null, role: 'assistant', content: result.text, sources },
  ]);
  await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conv.id);

  // تخزين في الكاش — بس لو السؤال كان مستقل (مفيش تاريخ) وفيه مصادر
  if (cacheable && !noSource && result.provider !== 'demo') {
    await putCached(supabase, {
      key, question, subject: realSubject, grade: realGrade,
      curriculumId: curriculum?.id, version, answer: result.text, sources, model: result.model,
    });
  }

  return NextResponse.json({
    conversationId: conv.id,
    conversationTitle: conv.title,
    answer: result.text,
    sources,
    noSource,
    consulted,
    sourceNote,
    pageScope: conv.page_from || conv.page_to ? { from: conv.page_from, to: conv.page_to } : null,
    provider: result.provider,
    cached: false,
    warning: result.warning,
    curriculum: curriculum ? { id: curriculum.id, title: curriculum.title } : null,
    contextHint: contextHint({ question, curriculum: curriculum ? { grade: realGrade, subject: realSubject } : null }),
  });
}
