// سكيلتون الرئيسية: بيظهر على طول والسيرفر لسه بيجيب آخر الأعمال
export default function Loading() {
  return (
    <div className="body">
      <div className="sk sk-line" style={{ width: '42%', height: 18 }} />
      <div className="sk sk-line" style={{ width: '64%', marginBottom: 14 }} />
      <div className="card" style={{ padding: 14, marginBottom: 12 }}>
        <div className="sk sk-line" style={{ width: '55%' }} />
        <div className="sk sk-line" style={{ width: '80%' }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card" style={{ padding: 12 }}>
            <div className="sk sk-line" style={{ width: '70%' }} />
            <div className="sk sk-line" style={{ width: '90%', marginBottom: 0 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
