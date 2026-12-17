'use client';

import { useRouter } from 'next/navigation';
import { useState, type MouseEvent } from 'react';
import type { InteractionResponse, ToggleableType } from '@/lib/interactions';

interface InteractionButtonsProps {
  foodItemId: string;
  signedIn: boolean;
  initialLiked: boolean;
  initialSaved: boolean;
  /** "overlay" sits on a card image; "inline" is for the detail page. */
  variant?: 'overlay' | 'inline';
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
    </svg>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" />
    </svg>
  );
}

export default function InteractionButtons({
  foodItemId,
  signedIn,
  initialLiked,
  initialSaved,
  variant = 'overlay',
}: InteractionButtonsProps) {
  const router = useRouter();
  const [liked, setLiked] = useState(initialLiked);
  const [saved, setSaved] = useState(initialSaved);
  const [error, setError] = useState(false);

  async function toggle(e: MouseEvent<HTMLButtonElement>, type: ToggleableType): Promise<void> {
    // Keep the click from reaching the card's link.
    e.preventDefault();
    e.stopPropagation();
    if (!signedIn) {
      router.push(`/signin?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const current = type === 'LIKE' ? liked : saved;
    const set = type === 'LIKE' ? setLiked : setSaved;
    set(!current); // optimistic
    setError(false);
    try {
      const res = await fetch('/api/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ foodItemId, type, active: !current }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as InteractionResponse;
      set(data.active);
    } catch (err) {
      console.error(err);
      set(current); // roll back
      setError(true);
    }
  }

  const base =
    variant === 'overlay'
      ? 'w-9 h-9 rounded-full bg-white/90 backdrop-blur shadow-sm flex items-center justify-center hover:scale-105 transition'
      : 'h-10 px-4 rounded-full border border-gray-200 bg-white flex items-center gap-2 text-sm font-medium hover:bg-gray-50 transition';

  return (
    <div className="flex items-center gap-2" title={error ? 'Couldn’t save that. Try again.' : undefined}>
      <button
        type="button"
        onClick={(e) => toggle(e, 'LIKE')}
        aria-pressed={liked}
        aria-label={liked ? 'Unlike' : 'Like'}
        className={`${base} ${liked ? 'text-rose-500' : 'text-gray-600'}`}
      >
        <HeartIcon filled={liked} />
        {variant === 'inline' && <span>{liked ? 'Liked' : 'Like'}</span>}
      </button>
      <button
        type="button"
        onClick={(e) => toggle(e, 'SAVE')}
        aria-pressed={saved}
        aria-label={saved ? 'Unsave' : 'Save'}
        className={`${base} ${saved ? 'text-orange-500' : 'text-gray-600'}`}
      >
        <BookmarkIcon filled={saved} />
        {variant === 'inline' && <span>{saved ? 'Saved' : 'Save'}</span>}
      </button>
    </div>
  );
}
