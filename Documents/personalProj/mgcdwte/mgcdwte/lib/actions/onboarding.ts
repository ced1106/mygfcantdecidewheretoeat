'use server';

import { redirect } from 'next/navigation';
import { getSessionUserId, safeCallbackUrl } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreferencesSchema, type Preferences } from '@/lib/preferences';

export type SavePreferencesResult = { error: string };

/** Saves the wizard's answers, marks the user onboarded, and redirects. */
export async function savePreferences(
  input: Preferences,
  callbackUrl: string,
): Promise<SavePreferencesResult> {
  const userId = await getSessionUserId();
  if (!userId) redirect('/signin?callbackUrl=/onboarding');

  const parsed = PreferencesSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Something looks off. Try again.' };

  // De-duplicate case-insensitively so "Cilantro" and "cilantro" don't both land.
  const disliked = [...new Map(parsed.data.dislikedItems.map((d) => [d.toLowerCase(), d])).values()];

  await prisma.user.update({
    where: { id: userId },
    data: { ...parsed.data, dislikedItems: disliked, onboardedAt: new Date() },
  });
  redirect(safeCallbackUrl(callbackUrl));
}
