import AuthForm from '@/components/AuthForm';
import ThemeToggle from '@/components/ThemeToggle';
export const metadata = { title: 'حساب جديد — أُفُق' };
export default function SignupPage() {
  return <><div style={{ position: 'fixed', top: 14, insetInlineStart: 14, zIndex: 20 }}><ThemeToggle /></div><AuthForm mode="signup" /></>;
}
