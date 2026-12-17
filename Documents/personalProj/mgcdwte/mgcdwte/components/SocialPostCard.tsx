'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import Avatar from './Avatar';
import StarRating from './StarRating';
import { timeAgo } from '@/lib/format';
import type { CommentView, PostView } from '@/lib/posts';

interface SocialPostCardProps {
  post: PostView;
}

export default function SocialPostCard({ post }: SocialPostCardProps) {
  const [liked, setLiked] = useState(post.likedByViewer);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<CommentView[] | null>(null);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleLike(): Promise<void> {
    const next = !liked;
    setLiked(next); // optimistic
    setLikeCount((c) => c + (next ? 1 : -1));
    try {
      const res = await fetch(`/api/posts/${post.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: next }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { liked: boolean; likeCount: number };
      setLiked(data.liked);
      setLikeCount(data.likeCount);
    } catch (err) {
      console.error(err);
      setLiked(!next);
      setLikeCount((c) => c + (next ? -1 : 1));
    }
  }

  async function toggleComments(): Promise<void> {
    const next = !open;
    setOpen(next);
    if (next && comments === null) {
      try {
        const res = await fetch(`/api/posts/${post.id}/comments`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setComments(((await res.json()) as { comments: CommentView[] }).comments);
      } catch (err) {
        console.error(err);
        setError('Couldn’t load comments.');
      }
    }
  }

  async function submitComment(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const comment = (await res.json()) as CommentView;
      setComments((prev) => [...(prev ?? []), comment]);
      setCommentCount((c) => c + 1);
      setDraft('');
    } catch (err) {
      console.error(err);
      setError('Couldn’t post that comment. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
      <header className="flex items-center gap-3 p-4">
        <Avatar name={post.user.name} username={post.user.username} url={post.user.avatarUrl} />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold truncate">
            {post.user.name ?? post.user.username}{' '}
            <span className="font-normal text-gray-500">@{post.user.username}</span>
          </div>
          <div className="text-xs text-gray-500">
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          </div>
        </div>
        {post.rating != null && (
          <div className="text-sm flex items-center gap-1">
            <StarRating value={post.rating} />
            <span className="text-gray-600 font-medium">{post.rating.toFixed(1)}</span>
          </div>
        )}
      </header>

      {post.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.imageUrl} alt={post.foodItem?.title ?? 'Food photo'} className="w-full max-h-[28rem] object-cover bg-gray-100" />
      )}

      <div className="p-4 space-y-3">
        {post.foodItem && (
          <Link
            href={`/item/${post.foodItem.id}`}
            className="inline-flex items-center gap-1.5 bg-orange-50 text-orange-700 text-xs font-semibold px-3 py-1 rounded-full hover:bg-orange-100"
          >
            {post.foodItem.type === 'RESTAURANT' ? '📍' : '👩‍🍳'} {post.foodItem.title}
            <span className="font-normal text-orange-600">· {post.foodItem.cuisine}</span>
          </Link>
        )}
        <p className="text-gray-800 whitespace-pre-line">{post.caption}</p>

        <div className="flex items-center gap-4 pt-1 text-sm">
          <button
            type="button"
            onClick={toggleLike}
            aria-pressed={liked}
            className={`flex items-center gap-1.5 font-medium ${liked ? 'text-rose-500' : 'text-gray-600 hover:text-gray-900'}`}
          >
            <span aria-hidden>{liked ? '♥' : '♡'}</span> {likeCount}
            <span className="sr-only">{liked ? 'Unlike post' : 'Like post'}</span>
          </button>
          <button type="button" onClick={toggleComments} aria-expanded={open} className="flex items-center gap-1.5 font-medium text-gray-600 hover:text-gray-900">
            <span aria-hidden>💬</span> {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
          </button>
        </div>

        {open && (
          <div className="border-t border-gray-100 pt-3 space-y-3">
            {comments === null && !error && <p className="text-sm text-gray-400">Loading…</p>}
            {comments?.map((c) => (
              <div key={c.id} className="flex gap-2">
                <Avatar name={c.user.name} username={c.user.username} url={c.user.avatarUrl} size="sm" />
                <div className="bg-gray-50 rounded-2xl px-3 py-2 text-sm">
                  <span className="font-semibold">@{c.user.username}</span>{' '}
                  <span className="text-gray-800">{c.content}</span>
                  <div className="text-xs text-gray-400 mt-0.5">{timeAgo(c.createdAt)}</div>
                </div>
              </div>
            ))}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <form onSubmit={submitComment} className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add a comment…"
                maxLength={500}
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button type="submit" disabled={busy || !draft.trim()} className="px-4 rounded-xl bg-orange-500 text-white text-sm font-semibold disabled:opacity-50">
                Post
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}
