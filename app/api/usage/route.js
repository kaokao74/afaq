import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { LIMITS } from '@/lib/rate-limit';

export const runtime = 'nodejs';

// قراءة استهلاك النهاردة — قراءة بس، مفيش زيادة على العدّاد
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('rate_limits')
    .select('kind, count, day')
    .eq('day', today);

  if (error) {
    return NextResponse.json({ usage: {}, note: 'usage_unavailable' });
  }

  const usage = {};
  for (const kind of ['generate', 'chat']) {
    const row = (data || []).find((r) => r.kind === kind);
    usage[kind] = { used: row ? Number(row.count) || 0 : 0, limit: (LIMITS[kind] && LIMITS[kind].user) || 0 };
  }
  return NextResponse.json({ usage, day: today });
}
