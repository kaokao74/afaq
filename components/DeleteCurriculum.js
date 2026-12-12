'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DeleteCurriculum({ id, title }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function del() {
    if (!confirm(`تحذف منهج «${title}» وكل صفحاته؟`)) return;
    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/curricula?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'الحذف فشل');
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="chip" style={{ background: 'var(--err-bg)', color: 'var(--err)', borderColor: 'var(--err-bg)' }}
        disabled={busy} onClick={del}>
        {busy ? 'بيحذف…' : 'حذف'}
      </button>
      {error && <div className="help" style={{ color: 'var(--err)', marginTop: 4 }}>{error}</div>}
    </>
  );
}
