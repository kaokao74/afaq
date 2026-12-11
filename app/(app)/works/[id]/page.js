import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GenerationView from '@/components/GenerationView';

export const dynamic = 'force-dynamic';

export default async function WorkPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();
  const base = 'id, kind, title, subject, grade, output, sources, model, created_at';
  let { data: gen } = await supabase
    .from('generations')
    .select(`${base}, warning`)
    .eq('id', id)
    .maybeSingle();

  // لو العمود لسه مش موجود (schema قديم) بنقرا من غيره
  if (!gen) {
    ({ data: gen } = await supabase
      .from('generations')
      .select(base)
      .eq('id', id)
      .maybeSingle());
  }

  if (!gen) notFound();

  return (
    <>
      <div className="head">
        <Link href="/works" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">النتيجة</span>
        <Link href="/works" className="chip">أعمالي</Link>
      </div>
      <div className="body">
        <div className="form-narrow" style={{ width: '100%' }}>
        <GenerationView gen={gen} />
        <div style={{ flex: 1, minHeight: 16 }} />
        <div style={{ display: 'flex', gap: 10, paddingBottom: 16 }}>
          <Link href={`/print/${gen.id}`} target="_blank" className="btn ghost" style={{ flex: 1 }}>تصدير PDF</Link>
          <a href={`/api/export/docx?id=${gen.id}`} className="btn" style={{ flex: 1 }}>تصدير Word</a>
        </div>
        <div className="help" style={{ textAlign: 'center', paddingBottom: 12 }}>
          PDF: بيفتح صفحة طباعة، اختار «حفظ كـPDF». Word: بينزل ملف .doc بيفتح في Word.
        </div>
        </div>
      </div>
    </>
  );
}
