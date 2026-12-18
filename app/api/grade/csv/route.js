import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { papersToCsv, csvFileName } from '@/lib/grading/csv';

export const runtime = 'nodejs';
export const maxDuration = 30;

// ===========================================================
// تصدير نتائج التصحيح CSV
// GET  /api/grade/csv?runId=UUID   → من تشغيل محفوظ
// POST /api/grade/csv {papers,title} → من نتيجة تصحيح في الإيد (نفس شكل /api/grade)
// ===========================================================

function csvResponse(csv, title) {
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${csvFileName('grades')}"; filename*=UTF-8''${encodeURIComponent(csvFileName(title))}`,
      'cache-control': 'no-store',
    },
  });
}

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const runId = String(searchParams.get('runId') || '').trim();
  if (!runId) return NextResponse.json({ error: 'مفيش تشغيل محدد.' }, { status: 400 });

  const supabase = await createClient();
  const { data: run, error: runErr } = await supabase
    .from('grade_runs')
    .select('id, title, papers_count, average')
    .eq('id', runId)
    .maybeSingle();
  if (runErr) return NextResponse.json({ error: `ماحصلش قراءة التشغيل: ${runErr.message}` }, { status: 500 });
  if (!run) return NextResponse.json({ error: 'التشغيل مش موجود، أو مش بتاعك.' }, { status: 404 });

  const { data: papers, error } = await supabase
    .from('grade_papers')
    .select('label, status, score, max_score, percent, answers, comment, error_message, engine, created_at')
    .eq('run_id', runId)
    .order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: `ماحصلش قراءة الأوراق: ${error.message}` }, { status: 500 });

  const rows = (papers || []).map((p) => ({
    label: p.label,
    status: p.status,
    score: p.score,
    maxScore: p.max_score,
    percent: p.percent,
    answers: p.answers,
    comment: p.comment,
    error: p.error_message,
    engine: p.engine,
  }));

  return csvResponse(papersToCsv({ papers: rows, title: run.title || 'تصحيح أوراق' }), run.title || 'تصحيح أوراق');
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const papers = Array.isArray(body.papers) ? body.papers : [];
  if (!papers.length) return NextResponse.json({ error: 'مفيش أوراق مصححة في الطلب.' }, { status: 400 });

  const rows = papers.map((p, i) => ({
    label: p.label || p.fileName || `ورقة ${i + 1}`,
    status: p.status,
    score: p.score,
    maxScore: p.maxScore ?? p.total,
    percent: p.percent,
    answers: p.answers,
    comment: p.comment,
    error: p.error,
  }));

  return csvResponse(papersToCsv({ papers: rows, title: String(body.title || 'تصحيح أوراق') }), String(body.title || 'تصحيح أوراق'));
}
