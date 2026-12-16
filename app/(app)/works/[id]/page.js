import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GenerationView from '@/components/GenerationView';
import ShareBox from '@/components/ShareBox';
import PrepPanel from '@/components/PrepPanel';

export const dynamic = 'force-dynamic';

export default async function WorkPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();
  const base = 'id, kind, title, subject, grade, output, sources, model, created_at';
  const withPrep = `${base}, prep`;

  // بنجرّب بالأعمدة الجديدة الأول، ولو السكيما قديمة بنرجع للأساسي
  let { data: gen } = await supabase.from('generations').select(`${withPrep}, warning`).eq('id', id).maybeSingle();
  if (!gen) ({ data: gen } = await supabase.from('generations').select(withPrep).eq('id', id).maybeSingle());
  if (!gen) ({ data: gen } = await supabase.from('generations').select(base).eq('id', id).maybeSingle());
  if (!gen) ({ data: gen } = await supabase.from('generations').select(`${base}, warning`).eq('id', id).maybeSingle());

  if (!gen) notFound();

  const { data: shares } = await supabase
    .from('shares')
    .select('id, token, created_at, revoked_at, expires_at, allow_submit')
    .eq('generation_id', gen.id)
    .order('created_at', { ascending: false })
    .limit(10);

  // أحدث لينك مشاركة شغّال — ألعاب المعلم بتتفتح من اللينك ده مش من /api/game
  const now = Date.now();
  const activeShare = (shares || []).find((sh) => !sh.revoked_at
    && (!sh.expires_at || new Date(sh.expires_at).getTime() > now));

  // الشرايب بتظهر بس للأعمال اللي اتولدت بعد ما المصادر بقت من الصفحات المذكورة فعلًا
  const viewGen = gen.output && gen.output._srcv === 2 ? gen : { ...gen, sources: [] };

  return (
    <>
      <div className="head">
        <Link href="/works" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">النتيجة</span>
        <Link href="/works" className="chip">أعمالي</Link>
      </div>
      <div className="body">
        <div className="form-narrow" style={{ width: '100%' }}>
        {gen.model === 'prebuilt' && (
          <div className="badge idx" style={{ marginBottom: 8 }} title="المخرج ده كان متجهز قبل كده، فاتخدم على طول من غير نداء للموديل">
            جاهز
          </div>
        )}
        {gen.model === 'prebuilt-approx' && (
          <div className="badge idx" style={{ marginBottom: 8 }} title="حصة الذكاء الاصطناعي كانت خلصت، فاستخدمنا مخرج جاهز لنفس الدرس بمواصفات قريبة">
            جاهز - مواصفات قريبة
          </div>
        )}
        {gen.warning && <div className="err mb12">{gen.warning}</div>}
        <GenerationView gen={viewGen} shareToken={activeShare?.token || null} />
        {gen.kind === 'lesson' && <PrepPanel generationId={gen.id} initialPrep={gen.prep || null} />}
        <div style={{ flex: 1, minHeight: 16 }} />
        <ShareBox genId={gen.id} kind={gen.kind} shares={shares || []} />
        <div style={{ display: 'flex', gap: 10, paddingBottom: 8 }}>
          <a href={`/api/export/docx?id=${gen.id}`} className="btn" style={{ flex: 1 }}>تحميل Word</a>
          <Link href={`/print/${gen.id}`} target="_blank" className="btn ghost" style={{ flex: 1 }}>طباعة / PDF</Link>
          <a href={`/api/export/pptx?id=${gen.id}`} className="btn ghost" style={{ flex: 1 }}>PowerPoint</a>
        </div>
        <div className="help" style={{ textAlign: 'center', paddingBottom: 12 }}>
          Word بينزل .docx، وPowerPoint بينزل عرض .pptx جاهز للتعديل.
          PDF بيفتح صفحة طباعة، اختار من نافذة الطباعة «حفظ كـPDF».
        </div>
        </div>
      </div>
    </>
  );
}
