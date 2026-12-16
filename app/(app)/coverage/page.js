import { createClient } from '@/lib/supabase/server';
import { coverageFor } from '@/lib/coverage';
import CoverageClient from '@/components/CoverageClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'خريطة المنهج — أُفُق' };

export default async function CoveragePage() {
  const supabase = await createClient();

  let curricula = [];
  let lessons = [];
  let items = [];
  try {
    const [c, l, i] = await Promise.all([
      supabase.from('curricula').select('id, title, subject, grade').limit(200),
      supabase.from('prebuild_lessons').select('curriculum_id, lesson_key, title, ord').limit(2000),
      supabase.from('prebuild_items').select('curriculum_id, lesson_key, kind, status').limit(6000),
    ]);
    curricula = c.data || [];
    lessons = l.data || [];
    items = i.data || [];
  } catch {
    // قاعدة البيانات مش متاحة: بنعرض صفحة فاضية بدل ما نكسر
  }

  const maps = (curricula || []).map((cur) => ({
    id: cur.id,
    title: cur.title || '',
    subject: cur.subject || null,
    grade: cur.grade || null,
    cov: coverageFor(
      lessons.filter((x) => x.curriculum_id === cur.id),
      items.filter((x) => x.curriculum_id === cur.id),
    ),
  })).filter((m) => m.cov.lessons > 0);

  return <CoverageClient maps={maps} />;
}
