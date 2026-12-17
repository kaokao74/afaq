import { cache } from 'react';
import { cookies } from 'next/headers';
import { normalizeSchool } from '@/lib/school';
import { createServerClient } from '@supabase/ssr';

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// عميل وهمي لما الإعدادات ناقصة، عشان الصفحات تفتح وتقول للمستخدم ينقصه إيه
// بدل ما التطبيق يقع بـ500
function stubClient() {
  const result = { data: [], error: null, count: 0 };
  const chain = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === 'then') return (res, rej) => Promise.resolve(result).then(res, rej);
      if (prop === 'maybeSingle' || prop === 'single') return async () => ({ data: null, error: null });
      if (prop === 'download') return async () => ({ data: null, error: { message: 'not configured' } });
      if (prop === 'getUser') return async () => ({ data: { user: null }, error: null });
      return () => chain;
    },
    apply() { return chain; },
  });
  return { auth: chain, from: () => chain, rpc: () => chain, storage: chain };
}

// عميل السيرفر: بيقرأ جلسة المستخدم من الكوكيز، فكل الاستعلامات بتمشي تحت RLS
export async function createClient() {
  if (!isSupabaseConfigured) return stubClient();
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(list) {
          try {
            // الجلسة httpOnly: الجافاسكريبت في المتصفح مش بتقدر تقراها
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              secure: true,
              sameSite: 'lax',
              path: '/',
            }));
          } catch {
            // بينادى من Server Component ومش مسموح يكتب كوكي — الـmiddleware بيتولى التحديث
          }
        },
      },
    }
  );
}

// بيرجّع المستخدم + البروفايل (الدور) أو null
// cache: الليّاوت والصفحة بينادوا عليها في نفس الطلب، فبنروح لسوبابيز مرة واحدة بس
export const getCurrentUser = cache(async function getCurrentUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, school')
    .eq('id', user.id)
    .maybeSingle();
  return {
    id: user.id,
    email: user.email,
    fullName: profile?.full_name || user.user_metadata?.full_name || '',
    role: profile?.role || 'teacher',
    // الاسم بيتنضّف هنا مرة واحدة، فأي شاشة أو ملف بياخده نضيف
    school: normalizeSchool(profile?.school || ''),
  };
});
