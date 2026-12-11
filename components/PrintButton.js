'use client';
export default function PrintButton() {
  return (
    <>
      <button className="btn sm" onClick={() => window.print()}>طباعة / حفظ PDF</button>
      <button className="btn sm ghost" onClick={() => window.close()}>إغلاق</button>
    </>
  );
}
