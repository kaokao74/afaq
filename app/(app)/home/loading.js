// سكيلتون الرئيسية: نفس شبكة الصفحة الحقيقية، مش ٦ كروت عشوائية.
// بيظهر على طول والسيرفر لسه بيجيب آخر الأعمال.
export default function Loading() {
  return (
    <div className="page" aria-busy="true" aria-live="polite">
      <div className="page-head">
        <div className="page-head__titles">
          <div className="sk sk-line" style={{ width: 90, height: 10 }} />
          <div className="sk sk-line" style={{ width: 220, height: 26, marginTop: 6 }} />
          <div className="sk sk-line" style={{ width: 300, height: 12 }} />
        </div>
        <div className="row">
          <div className="sk" style={{ width: 96, height: 40, borderRadius: 'var(--r-md)' }} />
          <div className="sk" style={{ width: 110, height: 40, borderRadius: 'var(--r-md)' }} />
        </div>
      </div>

      {/* الهيرو */}
      <div className="sk" style={{ height: 200, borderRadius: 'var(--r-xl)' }} />

      {/* فين وصلت */}
      <div className="stack">
        <div className="sk sk-line" style={{ width: 120, height: 16 }} />
        <div className="grid grid--3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card" style={{ boxShadow: 'none' }}>
              <div className="sk sk-line" style={{ width: '45%' }} />
              <div className="sk sk-line" style={{ width: '85%', height: 16 }} />
              <div className="sk sk-line" style={{ width: '60%', marginBottom: 0 }} />
            </div>
          ))}
        </div>
      </div>

      {/* الأدوات */}
      <div className="stack">
        <div className="sk sk-line" style={{ width: 160, height: 16 }} />
        <div className="tool-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card" style={{ boxShadow: 'none', display: 'flex', gap: 'var(--sp-3)', alignItems: 'center' }}>
              <div className="sk" style={{ width: 34, height: 34, borderRadius: 'var(--r-sm)', flex: '0 0 auto' }} />
              <div style={{ flex: 1 }}>
                <div className="sk sk-line" style={{ width: '70%' }} />
                <div className="sk sk-line" style={{ width: '50%', marginBottom: 0 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
