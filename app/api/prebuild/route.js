import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { getPlan, coverageMatrix, PREBUILD_KINDS, KIND_AR } from '@/lib/prebuild';

export const runtime = 'nodejs';

// ===========================================================
// قراءة تغطية التجهيز: دروس المنهج × أنواع المخرجات
// GET  ?curriculum=<id>  → الخطة والتغطية (قراءة بس)
// ===========================================================

async function loadCurriculum(supabase, id) {
  const { data } = await supabase
    .from('curricula')
    .select('id, title, subject, grade, status, page_count, uploaded_by')
    .eq('id', id)
    .maybeSingle();
  return data || null;
}

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const url = new URL(request.url);
  const id = url.searchParams.get('curriculum');
  const supabase = await createClient();

  if (!id) {
    const { data } = await supabase
      .from('curricula')
      .select('id, title, subject, grade, status, page_count')
      .order('created_at', { ascending: false });
    return NextResponse.json({ curricula: data || [], kinds: PREBUILD_KINDS, kindAr: KIND_AR });
  }

  const curriculum = await loadCurriculum(supabase, id);
  if (!curriculum) return NextResponse.json({ error: 'المنهج مش موجود.' }, { status: 404 });

  const plan = await getPlan(supabase, id);
  const coverage = coverageMatrix(plan, PREBUILD_KINDS);
  return NextResponse.json({
    curriculum,
    lessons: plan.lessons,
    coverage,
    kinds: PREBUILD_KINDS,
    kindAr: KIND_AR,
    schemaReady: plan.ok !== false || plan.reason !== 'function_not_found',
  });
}

// الباقي (بناء المخرجات، حلقة التجهيز، العدّادات) اتوقف بقرار المالك:
// المحتوى بيتجهز بره التطبيق وبيترفع جاهز، فالتطبيق محتاج يقرأ المخزون بس.
