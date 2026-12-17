import type { Metadata } from 'next';
import FeedList from '@/components/FeedList';
import { requireOnboardedUser } from '@/lib/auth';
import { getFeed } from '@/lib/posts';

export const metadata: Metadata = { title: 'Feed · WhereToEat' };

export default async function FeedPage() {
  const user = await requireOnboardedUser('/feed');
  const feed = await getFeed(user.id);

  return (
    <main className="flex-grow max-w-xl mx-auto w-full px-4 py-8">
      <h1 className="text-2xl font-bold">What your friends are eating</h1>
      {feed.source === 'community' && (
        <p className="text-sm text-gray-500 mt-1">
          Nobody you follow has posted yet, so here’s what the whole community is eating.
        </p>
      )}
      <div className="mt-6">
        {feed.posts.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <p className="text-4xl">🍜</p>
            <p className="mt-3">No check-ins yet. Use “+ Check in” to post the first one.</p>
          </div>
        ) : (
          // Re-key on fresh server data so a router.refresh() after posting resets the list.
          <FeedList key={feed.posts.map((p) => p.id).join(',')} initial={feed} />
        )}
      </div>
    </main>
  );
}
