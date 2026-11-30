import AuthFrame from '@/components/auth/AuthFrame';

export const metadata = {
  title: 'Sign Up — Tansley Watch Party',
  description: 'Create an account to host and join watch parties',
};

export default function RegisterPage() {
  return <AuthFrame initialMode="signup" />;
}
