'use client';

import { useState } from 'react';
import SocialPostCard from './SocialPostCard';
import type { FeedResponse, PostView } from '@/lib/posts';

export default function FeedList({ initial }: { initial: FeedResponse }) {
  const [posts, setPosts] = useState<PostView[]>(initial.posts);
  const [page, setPage] = useState(initial.page);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function loadMore(): Promise<void> {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/posts?page=${page + 1}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as FeedResponse;
      // Ranking can shift between pages, so skip anything already shown.
      setPosts((prev) => [...prev, ...data.posts.filter((p) => !prev.some((q) => q.id === p.id))]);
      setPage(data.page);
      setHasMore(data.hasMore);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {posts.map((post) => (
        <SocialPostCard key={post.id} post={post} />
      ))}
      {error && <p className="text-center text-sm text-red-600">Couldn’t load more posts.</p>}
      {hasMore && (
        <div className="flex justify-center">
          <button type="button" onClick={loadMore} disabled={loading} className="px-5 py-2 rounded-full text-sm font-medium bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
            {loading ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}
