'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from '@/lib/auth/client';

export function SignOutButton({ className = '' }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      router.push('/');
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className={
        className ||
        'px-3.5 py-2 rounded-xl border border-white/25 bg-[#161616] hover:bg-white hover:text-black text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50'
      }
    >
      {loading ? 'Signing out...' : 'Log Out'}
    </button>
  );
}
