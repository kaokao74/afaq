'use client';
import { useState } from 'react';
import { APPROVED_LABEL, DRAFT_LABEL } from '@/lib/approval';

// زرار الاعتماد: تعديل حالة على صف موجود — مش توليد ومش بياخد حصة.
export default function ApproveButton({ id, approvedAt = null, onChange = null }) {
  const [approved, setApproved] = useState(Boolean(approvedAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function toggle() {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, approved: !approved }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || 'ماحصلش'); return; }
      setApproved(Boolean(data.approved_at));
      if (onChange) onChange(data.approved_at);
    } catch (e) {
      setError(e.message || 'مشكلة في الشبكة');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span className={approved ? 'chip sm on' : 'chip sm'}>{approved ? APPROVED_LABEL : DRAFT_LABEL}</span>
      <button type="button" className={approved ? 'btn sm ghost' : 'btn sm'} onClick={toggle} disabled={busy}>
        {busy ? '...' : approved ? 'إلغاء الاعتماد' : 'اعتمد'}
      </button>
      {error && <span className="help" style={{ margin: 0, color: '#B54708' }}>{error}</span>}
    </span>
  );
}
