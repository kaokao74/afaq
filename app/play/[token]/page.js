import { createClient } from '@/lib/supabase/server';
import PlayClient from './PlayClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'لعبة — أُفُق', robots: { index: false, follow: false } };

const REASON = {
  not_found: ['اللعبة مش موجودة', 'اتأكد إن اللينك كامل، أو اطلبه من المعلم تاني.'],
  revoked: ['اللينك اتلغى', 'المعلم لغى اللعبة دي.'],
  expired: ['اللينك انتهت مدته', 'اطلب لينك جديد من المعلم.'],
};

export default async function PlayPage({ params }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('share_get', { p_token: token });
  const ok = !error && data?.ok;
  const spec = ok && data?.kind === 'game' ? data?.output?.spec : null;

  if (!ok || !spec) {
    const [title, sub] = ok ? ['اللعبة دي مش جاهزة', 'المعلم لسه مظبطهاش. جرّب تاني بعد شوية.'] : (REASON[data?.reason] || REASON.not_found);
    return (
      <div className="pub-wrap">
        <header className="pub-head"><span className="pub-brand">أُفُق</span></header>
        <main className="pub-card pub-empty"><h2>{title}</h2><p>{sub}</p></main>
      </div>
    );
  }

  return <PlayClient spec={spec} token={token} allowSubmit={Boolean(data?.allow_submit)} />;
}
