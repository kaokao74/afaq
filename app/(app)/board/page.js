'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import PageHead from '@/components/PageHead';
import { buildBoardHtml } from '@/lib/board/board-html';

export default function BoardPage() {
  const [prefs] = usePrefs();
  const [lesson, setLesson] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setLesson(params.get('lesson') || '');
    setReady(true);
  }, []);

  const html = useMemo(
    () => buildBoardHtml({ lesson: lesson || 'سبورة الدرس' }, { subject: prefs.subject, grade: prefs.grade, lesson }),
    [lesson, prefs.subject, prefs.grade],
  );

  return (
    <>
      <PageHead title="سبورة الدرس" sub="اكتب وارسم قدام الفصل — بتتحفظ في المتصفح وتشتغل أوفلاين" />
      <div className="card" style={{ padding: 12, marginBottom: 10 }}>
        <div className="chips">
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="اسم الدرس (الاسم الافتراضي للسبورة)" style={{ maxWidth: 320 }} />
          <Link className="chip" href="/lesson-status">حالة الدرس</Link>
        </div>
        <span className="help">كل درس له سبورته: نفس الاسم = نفس السبورة. الحفظ تلقائي في المتصفح.</span>
      </div>
      {ready && (
        <iframe
          title="سبورة الدرس"
          srcDoc={html}
          style={{ width: '100%', height: 'calc(100dvh - 190px)', border: '1px solid var(--line)', borderRadius: 14, background: '#fff' }}
          sandbox="allow-scripts allow-same-origin allow-downloads allow-modals"
        />
      )}
    </>
  );
}
