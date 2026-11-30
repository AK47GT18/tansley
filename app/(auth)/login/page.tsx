import AuthFrame from '@/components/auth/AuthFrame';

export const metadata = {
  title: 'Login — Tansley Watch Party',
  description: 'Sign in to your Tansley watch party room',
};

export default function LoginPage() {
  return <AuthFrame initialMode="login" />;
}
