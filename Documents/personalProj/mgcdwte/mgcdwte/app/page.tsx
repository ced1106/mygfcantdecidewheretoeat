import { redirect } from 'next/navigation';
import HomeFeed from '../components/HomeFeed';
import { getCurrentUser } from '@/lib/auth';
import { DEFAULT_PAGE_SIZE, getCuisines, getFoodItems } from '@/lib/food';
import { getPersonalizedFeed } from '@/lib/recommendations';

// Server Component: loads the first page from PostgreSQL, then HomeFeed takes
// over search, cuisine filters and paging via /api/recommendations or /api/food.
export default async function Home() {
  const user = await getCurrentUser();
  // Signed-in users finish onboarding before seeing the feed; guests can browse.
  if (user && !user.onboardedAt) redirect('/onboarding');

  // Signed-in users get the hybrid-ranked feed; guests browse by rating.
  const [initial, cuisines] = await Promise.all([
    user
      ? getPersonalizedFeed(user.id, {}, 1, DEFAULT_PAGE_SIZE)
      : getFoodItems({ page: 1, pageSize: DEFAULT_PAGE_SIZE }),
    getCuisines(),
  ]);

  return (
    <main className="flex-grow max-w-5xl mx-auto w-full px-4 py-8">
      <HomeFeed initial={initial} cuisines={cuisines} signedIn={user !== null} mode={user ? 'recommended' : 'browse'} />
    </main>
  );
}
