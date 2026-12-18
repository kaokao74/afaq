import Link from 'next/link';
import { notFound } from 'next/navigation';
import { simById, simUrl, simGrades, SIMS } from '@/lib/sims/manifest';
import FullscreenBox from '@/components/FullscreenBox';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const sim = simById(id);
  return { title: sim ? `${sim.title} — أُفُق` : 'محاكاة — أُفُق' };
}

export default async function SimPage({ params }) {
  const { id } = await params;
  const sim = simById(id);
  if (!sim) notFound();
  const grades = simGrades(sim);
  return (
    <>
      <div className="head">
        <Link href="/sims" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">{sim.title}</span>
        <Link href="/sims" className="chip">كل المحاكيات</Link>
      </div>

      <div className="body" style={{ padding: 0 }}>
        {/* هوية المحاكاة: العنوان + المادة + الصفوف + وصف قصير قبل الإطار */}
        <div className="card" style={{ margin: 12, padding: 16 }}>
          <div className="chips" style={{ margin: '0 0 8px' }}>
            {sim.subject ? <span className="chip on">{sim.subject}</span> : null}
            {grades.map((g) => <span key={g} className="chip">{g}</span>)}
          </div>
          <h1 className="h" style={{ fontSize: 22, margin: '0 0 6px' }}>{sim.title}</h1>
          {sim.about ? <p className="help" style={{ margin: 0, lineHeight: 1.9 }}>{sim.about}</p> : null}
          <p className="help" style={{ margin: '8px 0 0' }}>
            المحاكاة دي بتشتغل أوفلاين جوه الصفحة، ومن غير أي خصم من حصتك.
            {sim.lesson && sim.lesson !== sim.title ? ` مرتبطة بدرس «${sim.lesson}».` : ''}
          </p>
        </div>

        <div style={{ padding: '0 12px 16px' }}>
          <FullscreenBox
            label="المحاكاة"
            note="كبّرها تعرضها للفصل على طول."
            buttonLabel="كبّر المحاكاة"
            stageHeight="calc(100dvh - 260px)"
          >
            <iframe
              title={sim.title}
              src={simUrl(sim)}
              style={{ width: '100%', height: '100%', minHeight: 420, border: 0, display: 'block', background: '#fff' }}
              sandbox="allow-scripts allow-same-origin"
              allow="fullscreen"
            />
          </FullscreenBox>
        </div>
      </div>
    </>
  );
}

export function generateStaticParams() {
  return SIMS.map((s) => ({ id: s.id }));
}
