'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import { useRouter } from 'next/navigation';
import PasswordChecklist from '@/components/PasswordChecklist';
import PassEye from '@/components/PassEye';
import { passwordError } from '@/lib/password';

// الصفحة اللي لينك الإيميل بيوصلها — بتكتب كلمة السر الجديدة
export default function ResetPage() {
  const router = useRouter();
  const [state, setState] = useState('checking'); // checking | ready | invalid
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { createClient } = await import('@/lib/supabase/client');
        const supabase = createClient();
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        if (code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr) throw exErr;
        }
        const { data } = await supabase.auth.getSession();
        if (!alive) return;
        setState(data?.session ? 'ready' : 'invalid');
      } catch (e) {
        if (alive) setState('invalid');
      }
    })();
    return () => { alive = false; };
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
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
      setTimeout(() => router.push('/home'), 1400);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div style={{ position: 'fixed', top: 14, insetInlineStart: 14, zIndex: 20 }}><ThemeToggle /></div>
      <aside className="auth-aside">
        <div className="row" style={{ gap: 12 }}>
          <span className="dot" style={{ background: 'rgba(255,255,255,.18)', boxShadow: 'none' }}>أ</span>
          <div>
            <div className="h" style={{ fontSize: 20 }}>أُفُق</div>
            <div style={{ fontSize: 11.5, opacity: .8 }}>مساعد المعلم بالذكاء الاصطناعي</div>
          </div>
        </div>
        <div>
          <div className="h" style={{ fontSize: 28, lineHeight: 1.5 }}>كلمة سر جديدة<br />وتبقى جاهز.</div>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          {state === 'checking' && <div className="fs13 muted">لحظة… بنتأكد من اللينك.</div>}

          {state === 'invalid' && (
            <>
              <div className="h" style={{ fontSize: 22, marginBottom: 8 }}>اللينك مش صالح</div>
              <p className="fs13 muted" style={{ lineHeight: 2 }}>
                اللينك ده انتهت صلاحيته أو اتستخدم قبل كده. اطلب لينك جديد وهتلاقيه على إيميلك.
              </p>
              <Link href="/forgot" className="btn" style={{ marginTop: 8 }}>اطلب لينك جديد</Link>
            </>
          )}

          {state === 'ready' && !done && (
            <>
              <div className="h" style={{ fontSize: 24, marginBottom: 4 }}>اكتب كلمة السر الجديدة</div>
              <div className="muted fs13 mb16">اختار كلمة سر قوية وافتكرها.</div>
              <form onSubmit={submit}>
                <div className="field">
                  <label className="label" htmlFor="r-pass">كلمة السر الجديدة</label>
                  <div className="pass-wrap">
                    <input id="r-pass" className="input" type={showPass ? 'text' : 'password'} dir="ltr" value={password}
                      onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
                    <PassEye show={showPass} onToggle={() => setShowPass((v) => !v)} />
                  </div>
                  <PasswordChecklist value={password} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="r-pass2">أكد كلمة السر</label>
                  <input id="r-pass2" className="input" type={showPass ? 'text' : 'password'} dir="ltr" value={confirm}
                    onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
                </div>
                {error && <div className="err mb12" role="alert">{error}</div>}
                <button className="btn" type="submit" disabled={busy}>{busy ? 'بنحفظ…' : 'احفظ كلمة السر'}</button>
              </form>
            </>
          )}

          {done && (
            <>
              <div className="h" style={{ fontSize: 22, marginBottom: 8 }}>اتغيّرت ✓</div>
              <p className="fs13 muted">كلمة السر الجديدة اتسجلت. هنوديك للرئيسية.</p>
              <Link href="/home" className="btn" style={{ marginTop: 8 }}>افتح الرئيسية</Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
