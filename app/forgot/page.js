'use client';
import { useState } from 'react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش إرسال الإيميل.');
      setSent(true);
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
          <div className="h" style={{ fontSize: 28, lineHeight: 1.5 }}>نسيت كلمة السر؟<br />بنحلها في دقيقة.</div>
          <p style={{ fontSize: 14, opacity: .88, marginTop: 14, lineHeight: 2 }}>
            هنبعتلك لينك على إيميلك، تفتحه وتكتب كلمة سر جديدة.
          </p>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          {sent ? (
            <>
              <div className="h" style={{ fontSize: 22, marginBottom: 8 }}>بعتنالك اللينك</div>
              <p className="fs13 muted" style={{ lineHeight: 2 }}>
                لو الإيميل <b dir="ltr">{email}</b> متسجّل عندنا، هتلاقي رسالة فيها لينك إعادة تعيين كلمة السر.
                افتح اللينك واكتب كلمة السر الجديدة. لو مش لاقيها، بص في «الرسائل غير المرغوب فيها».
              </p>
              <Link href="/login" className="btn" style={{ marginTop: 8 }}>رجوع لتسجيل الدخول</Link>
            </>
          ) : (
            <>
              <div className="h" style={{ fontSize: 24, marginBottom: 4 }}>استعادة كلمة السر</div>
              <div className="muted fs13 mb16">اكتب إيميل حسابك وهنبعتلك لينك.</div>
              <form onSubmit={submit}>
                <div className="field">
                  <label className="label" htmlFor="f-email">الإيميل</label>
                  <input id="f-email" className="input" type="email" dir="ltr" value={email}
                    onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
                </div>
                {error && <div className="err mb12" role="alert">{error}</div>}
                <button className="btn" type="submit" disabled={busy}>{busy ? 'بيبعت…' : 'ابعت لينك الاستعادة'}</button>
              </form>
              <div className="muted fs12" style={{ textAlign: 'center', marginTop: 16 }}>
                <Link href="/login" style={{ color: 'var(--pink)', fontWeight: 700 }}>رجوع لتسجيل الدخول</Link>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
