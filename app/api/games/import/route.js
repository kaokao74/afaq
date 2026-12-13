import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { rowsToLines, linesFromGeneration } from '@/lib/games/import';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// استيراد أسئلة من ملف Excel/CSV، أو من عمل محفوظ (امتحان/لعبة)
// بيرجّع نص جاهز بنفس صيغة اللصق، فالمعلم يشوفه ويعدّل قبل ما يلعب
// ===========================================================
const MAX_BYTES = 2 * 1024 * 1024;

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const type = request.headers.get('content-type') || '';

  // ---------- من عمل محفوظ ----------
  if (type.includes('application/json')) {
    let body = {};
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
    const mechanic = String(body.mechanic || 'tap');
    if (!body.generationId) return NextResponse.json({ error: 'اختار العمل الأول.' }, { status: 400 });

    const supabase = await createClient();
    const { data: gen } = await supabase
      .from('generations')
      .select('id, kind, title, output')
      .eq('id', body.generationId)
      .maybeSingle();
    if (!gen) return NextResponse.json({ error: 'العمل ده مش موجود في أعمالك.' }, { status: 404 });

    const { lines, count } = linesFromGeneration(gen.kind, gen.output || {}, mechanic);
    if (!count) {
      return NextResponse.json({
        error: 'العمل ده مفيهوش أسئلة تصلح للعبة. جرّب امتحان أو لعبة محفوظة.',
      }, { status: 422 });
    }
    return NextResponse.json({ lines, count, title: gen.title || '' });
  }

  // ---------- من ملف Excel/CSV ----------
  let form;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'ماحصلش قراءة الملف.' }, { status: 400 }); }
  const file = form.get('file');
  const mechanic = String(form.get('mechanic') || 'tap');
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'اختار ملف الأول.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'الملف أكبر من ٢ ميجا. قسّمه وجرّب تاني.' }, { status: 413 });

  let rows = [];
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' });
  } catch {
    return NextResponse.json({ error: 'الملف مش مقروء. اتأكد إنه Excel (.xlsx) أو CSV.' }, { status: 422 });
  }

  const { lines, count } = rowsToLines(rows, mechanic);
  if (!count) {
    return NextResponse.json({
      error: 'مالقيتش صفوف فيها سؤال وإجابة. المطلوب: عمود السؤال، وبعده الاختيارات، وعمود «الإجابة» لو موجود.',
    }, { status: 422 });
  }
  return NextResponse.json({ lines, count });
}
