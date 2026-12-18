'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import PageHead from '@/components/PageHead';
import FullscreenBox from '@/components/FullscreenBox';
import { buildBoardHtml } from '@/lib/board/board-html';

/* ===========================================================
   سبورة الدرس — ١٨ ديسمبر
   التغيير اللي المستخدم طلبه: زرار تكبير واحد واضح، دوسة تبقى
   السبورة بطول الشاشة، ودوسة ترجع. الزرار فوق السبورة على طول،
   واسم الدرس اتلمّ في سطر واحد عشان السبورة تاخد أكبر مساحة.
   =========================================================== */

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
      <PageHead
        title="سبورة الدرس"
        sub="اكتب وارسم قدام الفصل. دوس «كبّر السبورة» تبقى بطول الشاشة، والحفظ بيحصل لوحده."
      />

      <details className="board-setup">
        <summary>
          اسم السبورة: <b>{lesson || 'سبورة الدرس'}</b>
        </summary>
        <div className="chips" style={{ marginTop: 10 }}>
          <input
            className="input"
            value={lesson}
            onChange={(e) => setLesson(e.target.value)}
            placeholder="اسم الدرس"
            aria-label="اسم الدرس"
            style={{ maxWidth: 320 }}
          />
          <Link className="chip" href="/lesson-status">حالة الدرس</Link>
        </div>
        <span className="help">كل درس له سبورته: نفس الاسم = نفس السبورة، والحفظ تلقائي في المتصفح.</span>
      </details>

      <FullscreenBox
        buttonLabel="كبّر السبورة"
        exitLabel="رجوع للصفحة"
        wide
        stageHeight="calc(100dvh - 240px)"
      >
        {ready ? (
          <iframe
            title="سبورة الدرس"
            srcDoc={html}
            allow="fullscreen"
            style={{ width: '100%', height: '100%', border: 0, background: '#fff', display: 'block' }}
            sandbox="allow-scripts allow-same-origin allow-downloads allow-modals"
          />
        ) : null}
      </FullscreenBox>
    </>
  );
}
