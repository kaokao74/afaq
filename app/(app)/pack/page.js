import Link from 'next/link';
import PackRunner from '@/components/PackRunner';

export const dynamic = 'force-dynamic';

export default async function PackPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const lesson = String(sp.lesson || '').trim();
  const subject = String(sp.subject || '').trim() || null;
  const grade = String(sp.grade || '').trim() || null;
  const curriculumId = String(sp.curriculumId || '').trim() || null;
  const auto = sp.auto === '1';

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">حزمة الدرس</span>
        <Link href="/works" className="chip">أعمالي</Link>
      </div>
      <div className="body">
        <div className="form-narrow" style={{ width: '100%' }}>
          {!lesson ? (
            <div className="card" style={{ marginTop: 12 }}>
              <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>محتاج اسم الدرس الأول</h2>
              <p className="help" style={{ margin: 0 }}>
                افتح أي عمل من «أعمالي» ودوس «حزمة الدرس كاملة»، أو ارجع للأداة واكتب اسم الدرس.
              </p>
              <div style={{ marginTop: 12 }}>
                <Link href="/works" className="btn">روح لأعمالي</Link>
              </div>
            </div>
          ) : (
            <PackRunner lesson={lesson} subject={subject} grade={grade} curriculumId={curriculumId} auto={auto} />
          )}
        </div>
      </div>
    </>
  );
}
