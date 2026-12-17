import { createClient } from '@/lib/supabase/server';
import { lessonKey } from '@/lib/prebuild';
import { MEDIA_KIND_AR } from '@/lib/media';
import { ar } from '@/lib/format';

// ملفات الدرس من مكتبة الميديا: بتظهر جوه صفحة الدرس نفسها،
// مش بس في /media، عشان المعلم يلاقيها في مكان الدرس.
export default async function LessonMedia({ lesson }) {
  const name = String(lesson || '').trim();
  if (!name) return null;
  const supabase = await createClient();
  const key = lessonKey(name);

  let rows = [];
  try {
    const { data, error } = await supabase
      .from('media_items')
      .select('id,title,kind,mime_type,storage_path,created_at,uploaded_by')
      .eq('lesson_key', key)
      .eq('status', 'ready')
      .order('created_at', { ascending: false })
      .limit(12);
    if (error) return null;
    rows = data || [];
  } catch {
    return null;
  }
  if (!rows.length) return null;

  const items = [];
  for (const row of rows) {
    let url = null;
    try {
      const { data: signed } = await supabase.storage.from('media').createSignedUrl(row.storage_path, 3600);
      url = signed?.signedUrl || null;
    } catch {}
    items.push({ ...row, url });
  }

  return (
    <div className="card" style={{ padding: 14, marginBottom: 12 }}>
      <div className="between" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <b>ميديا الدرس</b>
        <span className="muted fs12">{ar(items.length)} ملف من مكتبة المدرسة</span>
      </div>
      <p className="help" style={{ marginTop: 6 }}>ملفات رفعها معلمين على نفس الدرس. اللينك صالح ساعة، ولو انتهى افتح صفحة المكتبة تاني.</p>
      <div style={{ marginTop: 8 }}>
        {items.map((it) => (
          <div key={it.id} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
            <div className="chips" style={{ marginBottom: 4 }}>
              <span className="chip">{MEDIA_KIND_AR[it.kind] || it.kind}</span>
              {it.mime_type ? <span className="chip">{String(it.mime_type).split('/').pop()}</span> : null}
            </div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{it.title}</div>
            {it.url ? (
              <a className="chip" href={it.url} target="_blank" rel="noreferrer">
                {it.kind === 'video' ? 'شغّل الفيديو' : 'افتح الملف'}
              </a>
            ) : (
              <span className="help">اللينك مش متاح دلوقتي — افتحه من صفحة المكتبة.</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
