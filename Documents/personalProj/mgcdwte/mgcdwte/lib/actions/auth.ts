'use server';

import bcrypt from 'bcryptjs';
import { AuthError } from 'next-auth';
import { z } from 'zod';
import { CredentialsSchema, generateUniqueUsername, safeCallbackUrl, signIn, signOut } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** `email` and `name` are echoed back so the form can refill them after an error. */
export type AuthFormState = { error: string | null; email?: string; name?: string };

export async function signInWithCredentials(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const redirectTo = safeCallbackUrl(formData.get('callbackUrl')?.toString());
  const email = formData.get('email')?.toString() ?? '';
  try {
    await signIn('credentials', {
      email: formData.get('email'),
      password: formData.get('password'),
      redirectTo,
    });
    return { error: null };
  } catch (error) {
    // signIn redirects by throwing; only swallow real auth failures.
    if (error instanceof AuthError) return { error: 'That email and password don’t match.', email };
    throw error;
  }
}

const SignUpSchema = CredentialsSchema.extend({
  name: z.string().trim().min(1, 'Tell us your name').max(60),
});

export async function signUpWithCredentials(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const echo = { email: formData.get('email')?.toString() ?? '', name: formData.get('name')?.toString() ?? '' };
  const parsed = SignUpSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.', ...echo };

  const { name, email, password } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email }, select: { passwordHash: true } });
  if (existing) {
    return {
      error: existing.passwordHash
        ? 'An account with that email already exists. Sign in instead.'
        : 'That email is linked to GitHub or Google. Sign in with that instead.',
      ...echo,
    };
  }

  await prisma.user.create({
    data: {
      email,
      name,
      username: await generateUniqueUsername(email),
      passwordHash: await bcrypt.hash(password, 10),
    },
  });

  try {
    await signIn('credentials', { email, password, redirectTo: '/onboarding' });
    return { error: null };
  } catch (error) {
    if (error instanceof AuthError) return { error: 'Account created, but sign-in failed. Try signing in.' };
    throw error;
  }
}

export async function signInWithProvider(formData: FormData): Promise<void> {
  const provider = formData.get('provider')?.toString();
  if (provider !== 'github' && provider !== 'google') return;
  await signIn(provider, { redirectTo: safeCallbackUrl(formData.get('callbackUrl')?.toString()) });
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: '/' });
}
