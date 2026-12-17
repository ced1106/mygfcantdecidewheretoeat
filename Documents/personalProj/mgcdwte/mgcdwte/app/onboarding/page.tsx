import OnboardingWizard from '@/components/OnboardingWizard';
import { requireUser, safeCallbackUrl } from '@/lib/auth';
import { getCuisines } from '@/lib/food';
import { isDietaryOption, isHealthGoal } from '@/lib/preferences';

export default async function OnboardingPage({ searchParams }: PageProps<'/onboarding'>) {
  const user = await requireUser('/onboarding');
  const { callbackUrl } = await searchParams;
  const cuisines = await getCuisines();

  return (
    <main className="flex-grow max-w-2xl mx-auto w-full px-4 py-10">
      <OnboardingWizard
        name={user.name ?? user.username}
        cuisines={cuisines}
        callbackUrl={safeCallbackUrl(typeof callbackUrl === 'string' ? callbackUrl : null)}
        initial={{
          favoriteCuisines: user.favoriteCuisines,
          dietaryTags: user.dietaryTags.filter(isDietaryOption),
          dislikedItems: user.dislikedItems,
          healthGoal: isHealthGoal(user.healthGoal) ? user.healthGoal : null,
          maxBudget: user.maxBudget,
        }}
      />
    </main>
  );
}
