'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import {
  signInWithCredentials,
  signUpWithCredentials,
  type AuthFormState,
} from '@/lib/actions/auth';

interface AuthFormProps {
  mode: 'signin' | 'signup';
  callbackUrl: string;
}

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm bg-white';

export default function AuthForm({ mode, callbackUrl }: AuthFormProps) {
  const action = mode === 'signin' ? signInWithCredentials : signUpWithCredentials;
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(action, { error: null });

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {mode === 'signup' && (
        <input name="name" type="text" defaultValue={state.name} placeholder="Your name" required autoComplete="name" className={inputClass} />
      )}
      <input name="email" type="email" defaultValue={state.email} placeholder="Email" required autoComplete="email" className={inputClass} />
      <input
        name="password"
        type="password"
        placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
        required
        minLength={8}
        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
        className={inputClass}
      />
      {state.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-60"
      >
        {pending ? 'One sec…' : mode === 'signin' ? 'Sign in' : 'Create account'}
      </button>
      <p className="text-center text-sm text-gray-500">
        {mode === 'signin' ? (
          <>New here? <Link href="/signup" className="text-orange-600 font-medium">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href="/signin" className="text-orange-600 font-medium">Sign in</Link></>
        )}
      </p>
    </form>
  );
}
