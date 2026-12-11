import Link from 'next/link';

// المرحلة ٦ — مخططة بس، مش مبنية (حسب اتفاق التسليم)
export default function VideoPage() {
  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">فيديو الشرح</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="card" style={{ textAlign: 'center', padding: 26 }}>
          <div style={{ fontSize: 34 }}>🎬</div>
          <div className="h" style={{ fontSize: 16, marginTop: 8 }}>قريبًا</div>
          <div className="muted fs12" style={{ marginTop: 6, lineHeight: 1.9 }}>
            فيديو الشرح هو آخر مرحلة، ومش هيتعمل غير لما تتأكد إن باقي المنصة شغالة.
          </div>
        </div>

        <div className="card mt12">
          <div className="h" style={{ fontSize: 12.5, color: '#B93263', marginBottom: 8 }}>الخطة (مش منفّذة)</div>
          <ul style={{ fontSize: 12, lineHeight: 2, paddingInlineStart: 18, color: '#4A3540' }}>
            <li>المخرج نصي: مشاهد + سكربت لكل مشهد، بيتحفظ مع الدرس.</li>
            <li>التجميع (صور + صوت) يحصل على جهاز المستخدم أو worker بسيط، عشان يفضل مجاني.</li>
            <li>مفيش تخزين فيديو على السيرفر في النسخة الأولى.</li>
          </ul>
          <div className="help mt8">
            الفيديو هو الجزء الوحيد اللي مش مضمون مجاني ١٠٠٪ (معالجة + مساحة). عشان كده متأخّر لآخر مرحلة.
          </div>
        </div>
      </div>
    </>
  );
}
