import { createAuthClient } from 'better-auth/react';

// No NEXT_PUBLIC_ here — better-auth/react infers baseURL from window.location.origin
// in the browser, so this is safe on Vercel without exposing any env vars.
export const authClient = createAuthClient();

export const { signIn, signUp, signOut, useSession } = authClient;
