'use client';
import { checkPassword } from '@/lib/password';

// قايمة شروط كلمة السر — بتتعلّم صح وهي بيكتب
export default function PasswordChecklist({ value = '', show = true }) {
  if (!show) return null;
  const { rules } = checkPassword(value);
  return (
    <ul className="pw-rules" aria-live="polite">
      {rules.map((r) => (
        <li key={r.id} className={r.ok ? 'ok' : ''}>
          <span className="pw-tick" aria-hidden="true">{r.ok ? '✓' : '•'}</span>
          {r.label}
        </li>
      ))}
    </ul>
  );
}
