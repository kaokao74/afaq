'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PasswordChecklist from '@/components/PasswordChecklist';
import PassEye from '@/components/PassEye';
import { passwordError } from '@/lib/password';


// فورم واحد للدخول والتسجيل
export default function AuthForm({ mode }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [school, setSchool] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    if (isSignup) {
      const msg = passwordError(password);
      if (msg) { setError(msg); return; }
    }
    setBusy(true);
    try {
      const res = await fetch(isSignup ? '/api/auth/signup' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, school }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'حصلت مشكلة');

      if (isSignup && data.needsConfirm) {
        // المشروع مفعّل فيه تأكيد الإيميل
        setNotice('بعتنالك إيميل تأكيد. افتحه وبعدين سجّل دخول.');
        setBusy(false);
        return;
      }
      router.push('/home');
      router.refresh();
    } catch (e) {
      setError(translateError(e.message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="row" style={{ gap: 12 }}>
          <span className="dot" style={{ background: 'rgba(255,255,255,.18)', boxShadow: 'none' }}>أ</span>
          <div>
            <div className="h" style={{ fontSize: 20 }}>أُفُق</div>
            <div style={{ fontSize: 11.5, opacity: .8 }}>مساعد المعلم بالذكاء الاصطناعي</div>
          </div>
        </div>

        <div>
          <div className="h" style={{ fontSize: 30, lineHeight: 1.4 }}>
            حضّر درسك<br />من منهجك، في دقيقة.
          </div>
          <p style={{ fontSize: 14, opacity: .88, marginTop: 14, lineHeight: 2 }}>
            خطط دروس، ألعاب صفّية، امتحانات، وأوراق عمل — كلها من كتاب الوزارة،
            وبإشارة للصفحة اللي اتجابت منها.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['من المنهج', 'عربي بالكامل', 'تصدير PDF وWord'].map((t) => (
            <span key={t} style={{ fontSize: 12, padding: '6px 14px', borderRadius: 999, background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.25)' }}>{t}</span>
          ))}
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="h" style={{ fontSize: 24, marginBottom: 4 }}>
            {isSignup ? 'اعمل حسابك' : 'أهلاً بيك تاني'}
          </div>
          <div className="muted fs13 mb16">
            {isSignup ? 'دقيقة واحدة وتكون جاهز.' : 'سجّل دخولك وكمّل شغلك.'}
          </div>

          <form onSubmit={submit}>
            {isSignup && (
              <div className="field">
                <label className="label" htmlFor="af-name">الاسم</label>
                <input id="af-name" className="input" value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم" autoComplete="name" required />
              </div>
            )}
            <div className="field">
              <label className="label" htmlFor="af-email">الإيميل</label>
              <input id="af-email" className="input" type="email" dir="ltr" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </div>
            <div className="field">
              <label className="label" htmlFor="af-pass">كلمة السر</label>
              <div className="pass-wrap">
                <input id="af-pass" className="input" type={showPass ? 'text' : 'password'} dir="ltr" value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" minLength={6}
                  autoComplete={isSignup ? 'new-password' : 'current-password'} required />
                <PassEye show={showPass} onToggle={() => setShowPass((v) => !v)} />
              </div>
              {isSignup && <PasswordChecklist value={password} />}
            </div>
            {isSignup && (
              <div className="field">
                <label className="label" htmlFor="af-school">المدرسة (اختياري)</label>
                <input id="af-school" className="input" value={school} onChange={(e) => setSchool(e.target.value)}
                  placeholder="اسم المدرسة" />
              </div>
            )}

            {error && <div className="err mb12" role="alert">{error}</div>}
            {notice && <div className="ok mb12">{notice}</div>}

            <button className="btn" type="submit" disabled={busy}>
              {busy ? <><span className="spinner" /> لحظة…</> : isSignup ? 'إنشاء الحساب' : 'دخول'}
            </button>
          </form>

          <div className="muted fs12" style={{ textAlign: 'center', marginTop: 16 }}>
            {!isSignup && (
              <div style={{ marginBottom: 10 }}>
                <Link href="/forgot" style={{ color: 'var(--pink)', fontWeight: 700 }}>نسيت كلمة السر؟</Link>
              </div>
            )}
            {isSignup ? 'عندك حساب؟ ' : 'معندكش حساب؟ '}
            <Link href={isSignup ? '/login' : '/signup'} style={{ color: 'var(--pink)', fontWeight: 700 }}>
              {isSignup ? 'سجّل دخول' : 'اعمل حساب'}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function translateError(msg = '') {
  if (/Invalid login credentials/i.test(msg)) return 'الإيميل أو كلمة السر غلط.';
  if (/already registered/i.test(msg)) return 'الإيميل ده متسجّل قبل كده. جرّب تسجّل دخول.';
  if (/Password should be/i.test(msg)) return 'كلمة السر قصيرة، لازم ٦ حروف على الأقل.';
  if (/valid email/i.test(msg)) return 'الإيميل مش صحيح.';
  if (/rate limit|too many/i.test(msg)) return 'محاولات كتير. استنى شوية وجرّب تاني.';
  return msg;
}
