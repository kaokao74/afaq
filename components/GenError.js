'use client';
import Link from 'next/link';

// رسالة فشل التوليد + لينك جوه الرسالة نفسها لو السيرفر قال فين المشكلة
export default function GenError({ error, next, className = 'err mb12' }) {
  if (!error) return null;
  return (
    <div className={className} role="alert">
      {error}
      {next ? (
        <>
          {' '}
          <Link href={next} className="chip" style={{ marginInlineStart: 6 }}>افتح «المناهج»</Link>
        </>
      ) : null}
    </div>
  );
}
