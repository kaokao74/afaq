import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GenerationView from '@/components/GenerationView';
import ShareBox from '@/components/ShareBox';
import PrepPanel from '@/components/PrepPanel';
import ExportBar from '@/components/ExportBar';
import ApproveButton from '@/components/ApproveButton';
import SubjectToolCard from '@/components/SubjectToolCard';
import LessonMedia from '@/components/LessonMedia';
import PublishButton from '@/components/PublishButton';

export const dynamic = 'force-dynamic';

export default async function WorkPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();
  const base = 'id, kind, title, subject, grade, output, sources, model, created_at, curriculum_id, inputs';
  const withPrep = `${base}, prep, approved_at`;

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
          <div className="badge idx" style={{ marginBottom: 8 }} title="المخرج ده كان متجهز قبل كده، فاتخدم على طول من غير توليد جديد">
            جاهز
          </div>
        )}
        {gen.model === 'prebuilt-approx' && (
          <div className="badge idx" style={{ marginBottom: 8 }} title="ده مخرج محفوظ لنفس الدرس اتجهز قبل كده، بيتعرض من غير توليد جديد">
            جاهز - مواصفات قريبة
          </div>
        )}
        {gen.warning && <div className="err mb12">{gen.warning}</div>}
        {gen.kind === 'lesson' && (
          <Link
            className="btn"
            style={{ display: 'block', textAlign: 'center', marginBottom: 10 }}
            href={`/pack?lesson=${encodeURIComponent((gen.inputs && gen.inputs.lesson) || gen.title || '')}&subject=${encodeURIComponent(gen.subject || '')}&grade=${encodeURIComponent(gen.grade || '')}&curriculumId=${encodeURIComponent(gen.curriculum_id || '')}&auto=1`}
          >
            حزمة الدرس كاملة: عرض + امتحان + لعبة + ورقة عمل
          </Link>
        )}
        <GenerationView gen={viewGen} shareToken={activeShare?.token || null} />
        {gen.kind === 'lesson' && <PrepPanel generationId={gen.id} initialPrep={gen.prep || null} />}
        {gen.kind === 'lesson' && (
          <Link
            className="btn"
            style={{ display: 'block', textAlign: 'center', marginBottom: 10 }}
            href={`/board?lesson=${encodeURIComponent((gen.inputs && gen.inputs.lesson) || gen.title || '')}`}
          >
            سبورة الدرس: اكتب وارسم قدام الفصل
          </Link>
        )}
        {gen.kind === 'lesson' && (
          <LessonMedia lesson={(gen.inputs && gen.inputs.lesson) || gen.title || ''} />
        )}
        {gen.kind === 'lesson' && (
          <SubjectToolCard subject={gen.subject || ''} lesson={(gen.inputs && gen.inputs.lesson) || gen.title || ''} />
        )}
        <div style={{ flex: 1, minHeight: 16 }} />
        <ShareBox genId={gen.id} kind={gen.kind} shares={shares || []} />
        <div style={{ marginBottom: 10 }}>
          <ApproveButton id={gen.id} approvedAt={gen.approved_at || null} />
        </div>
        <PublishButton generationId={id} />
        <ExportBar id={gen.id} kind={gen.kind} />
        <div className="help" style={{ textAlign: 'center', paddingBottom: 12 }}>
          وورد بينزل ملف .docx، وبوربوينت بينزل عرض .pptx جاهز للتعديل.
          PDF بيفتح صفحة طباعة، اختار من نافذة الطباعة «حفظ كـPDF».
        </div>
        </div>
      </div>
    </>
  );
}
