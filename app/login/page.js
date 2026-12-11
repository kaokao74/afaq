import AuthForm from '@/components/AuthForm';
export const metadata = { title: 'دخول — أُفُق' };
export default function LoginPage() {
  return <AuthForm mode="login" />;
}
