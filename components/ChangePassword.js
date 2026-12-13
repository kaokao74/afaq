'use client';
import { useState } from 'react';
import PasswordChecklist from '@/components/PasswordChecklist';
import PassEye from '@/components/PassEye';
import { passwordError } from '@/lib/password';

// تغيير كلمة السر من صفحة «حسابي»
export default function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setDone(false);
    const msg = passwordError(password);
    if (msg) { setError(msg); return; }
    if (password !== confirm) { setError('كلمتين السر مش زي بعض.'); return; }
    setBusy(true);
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      const { error: upErr } = await supabase.auth.updateUser({ password });
      if (upErr) throw new Error(/should be/i.test(upErr.message) ? 'كلمة السر مش مطابقة للشروط.' : 'ماحصلش تغيير كلمة السر. جرّب تاني.');
      setDone(true);
      setPassword(''); setConfirm('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button className="btn ghost" type="button" onClick={() => setOpen(true)}>غيّر كلمة السر</button>
    );
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label className="label" htmlFor="cp-pass">كلمة السر الجديدة</label>
        <div className="pass-wrap">
          <input id="cp-pass" className="input" type={show ? 'text' : 'password'} dir="ltr" value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <PassEye show={show} onToggle={() => setShow((v) => !v)} />
        </div>
        <PasswordChecklist value={password} />
      </div>
      <div className="field">
        <label className="label" htmlFor="cp-pass2">أكد كلمة السر</label>
        <input id="cp-pass2" className="input" type={show ? 'text' : 'password'} dir="ltr" value={confirm}
          onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      </div>
      {error && <div className="err mb12" role="alert">{error}</div>}
      {done && <div className="ok mb12">اتغيّرت ✓</div>}
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn" type="submit" disabled={busy}>{busy ? 'بنحفظ…' : 'احفظ'}</button>
        <button className="btn ghost" type="button" onClick={() => { setOpen(false); setError(''); setDone(false); }}>إلغاء</button>
      </div>
    </form>
  );
}
