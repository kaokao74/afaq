import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { speechMode } from '@/lib/speech-server';
import PageHead from '@/components/PageHead';
import Icon from '@/components/Icons';
import VideoStudio from '@/components/VideoStudio';
import { arDate, ar } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'فيديو الدرس — أُفُق' };

export default async function VideoPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();

  const [{ data: lessons }, { data: videos }] = await Promise.all([
    supabase
      .from('generations')
      .select('id, kind, title, subject, grade, output, created_at')
      .eq('kind', 'lesson')
      .eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000')
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('lesson_videos')
      .select('id, title, lesson, subject, grade, provider, video_key, created_at')
      .eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000')
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  const made = (videos || []).filter((v) => v.provider === 'generated');

  return (
    <>
      <div className="head"><span className="dot">أ</span><span className="brand">فيديو الدرس</span></div>
      <div className="body">
        <PageHead
          title="فيديو من الدرس"
          sub="اختار خطة درس محفوظة، والتطبيق يحوّلها سلايدات ويعلّق عليها بصوت عربي وينزّلك الفيديو."
        />

        <VideoStudio lessons={lessons || []} ttsReady={speechMode() === 'gemini'} />

        <div className="between" style={{ margin: '26px 0 10px' }}>
          <h2 className="h" style={{ fontSize: 15 }}>فيديوهات اتولّدت قبل كده</h2>
          <span className="muted fs12">{ar(made.length)}</span>
        </div>

        {!made.length ? (
          <div className="empty">
            <div className="empty-ico"><Icon name="video" size={22} /></div>
            <div className="h" style={{ fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>لسه مفيش فيديو</div>
            أول فيديو هيظهر هنا بعد ما تولّده من فوق.
          </div>
        ) : (
          <div className="grid-2">
            {made.map((v) => (
              <div key={v.id} className="list-item">
                <div className="list-ico"><Icon name="video" size={19} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{v.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    {v.subject || '—'} · {arDate(v.created_at)}
                  </div>
                </div>
                <span className="tag">اتولّد</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
