import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// أعمال المعلم اللي ينفع نستورد منها أسئلة للعبة
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const supabase = await createClient();
  const { data } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, created_at')
    .in('kind', ['exam', 'game'])
    .order('created_at', { ascending: false })
    .limit(40);

  return NextResponse.json({ works: data || [] });
}
