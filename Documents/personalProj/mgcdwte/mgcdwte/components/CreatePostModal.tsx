'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import StarRating from './StarRating';
import type { FoodItemSummary, FoodListResponse } from '@/lib/food';
import type { ItemType } from '@/lib/generated/prisma/client';
import type { CreatePostInput } from '@/lib/posts';

interface CreatePostModalProps {
  cuisines: string[];
  onClose: () => void;
}

type Tag =
  | { kind: 'none' }
  | { kind: 'existing'; item: Pick<FoodItemSummary, 'id' | 'title' | 'type' | 'cuisine'> }
  | { kind: 'new'; type: ItemType; title: string; cuisine: string; neighborhood: string };

const input =
  'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500';

export default function CreatePostModal({ cuisines, onClose }: CreatePostModalProps) {
  const router = useRouter();
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodItemSummary[]>([]);
  const [tag, setTag] = useState<Tag>({ kind: 'none' });
  const [rating, setRating] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape and lock background scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Search existing dishes and places as the user types.
  useEffect(() => {
    if (tag.kind !== 'none' || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/food?q=${encodeURIComponent(query.trim())}&pageSize=6`, { signal: controller.signal });
        if (res.ok) setResults(((await res.json()) as FoodListResponse).items);
      } catch {
        /* aborted or offline: keep the old results */
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, tag.kind]);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  // Hide stale results when the search is too short or something is already picked.
  const visibleResults = tag.kind === 'none' && query.trim().length >= 2 ? results : [];

  async function onPhoto(e: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPhotoPreview(URL.createObjectURL(file));
    setImageUrl(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/uploads', { method: 'POST', body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? 'Upload failed');
      setImageUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setPhotoPreview(null);
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setError(null);
    if (tag.kind === 'new' && (!tag.title.trim() || !tag.cuisine.trim())) {
      setError('Give the new dish or place a name and cuisine.');
      return;
    }
    const payload: CreatePostInput = {
      caption,
      rating,
      imageUrl,
      ...(tag.kind === 'existing' ? { foodItemId: tag.item.id } : {}),
      ...(tag.kind === 'new'
        ? {
            newFoodItem: {
              type: tag.type,
              title: tag.title,
              cuisine: tag.cuisine,
              ...(tag.type === 'RESTAURANT' && tag.neighborhood.trim() ? { neighborhood: tag.neighborhood } : {}),
            },
          }
        : {}),
    };
    setSubmitting(true);
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Couldn’t post that');
      onClose();
      router.push('/feed');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t post that');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-post-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto focus:outline-none"
      >
        <form onSubmit={submit} className="p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 id="create-post-title" className="text-lg font-bold">Check in a meal</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-700 text-2xl leading-none">×</button>
          </div>

          {/* Photo */}
          <label className="block cursor-pointer">
            <div className="h-48 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden relative">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="Your photo" className="w-full h-full object-cover" />
              ) : (
                <span className="text-sm text-gray-500">📷 Add a photo (optional)</span>
              )}
              {uploading && <span className="absolute inset-0 bg-white/60 flex items-center justify-center text-sm font-medium">Uploading…</span>}
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onPhoto} className="sr-only" aria-label="Photo" />
          </label>

          {/* What was it? */}
          <div className="space-y-2">
            <span className="text-sm font-semibold">What did you eat?</span>
            {tag.kind === 'existing' ? (
              <div className="flex items-center justify-between bg-orange-50 text-orange-800 rounded-xl px-3 py-2.5 text-sm">
                <span>{tag.item.type === 'RESTAURANT' ? '📍' : '👩‍🍳'} {tag.item.title} · {tag.item.cuisine}</span>
                <button type="button" onClick={() => setTag({ kind: 'none' })} className="text-orange-600 font-medium">Change</button>
              </div>
            ) : tag.kind === 'new' ? (
              <div className="space-y-2 border border-gray-200 rounded-xl p-3">
                <div className="flex gap-2">
                  {(['RESTAURANT', 'RECIPE'] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTag({ ...tag, type: t })} className={`flex-1 py-2 rounded-lg text-sm font-medium ${tag.type === t ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-700'}`}>
                      {t === 'RESTAURANT' ? '📍 Restaurant' : '👩‍🍳 Home recipe'}
                    </button>
                  ))}
                </div>
                <input value={tag.title} onChange={(e) => setTag({ ...tag, title: e.target.value })} placeholder={tag.type === 'RESTAURANT' ? 'Restaurant name' : 'Dish name'} className={input} maxLength={120} />
                <input value={tag.cuisine} onChange={(e) => setTag({ ...tag, cuisine: e.target.value })} placeholder="Cuisine (e.g. Thai)" list="cuisine-options" className={input} maxLength={50} />
                <datalist id="cuisine-options">{cuisines.map((c) => <option key={c} value={c} />)}</datalist>
                {tag.type === 'RESTAURANT' && (
                  <input value={tag.neighborhood} onChange={(e) => setTag({ ...tag, neighborhood: e.target.value })} placeholder="Neighborhood (optional)" className={input} maxLength={80} />
                )}
                <button type="button" onClick={() => setTag({ kind: 'none' })} className="text-xs text-gray-500">Cancel, search instead</button>
              </div>
            ) : (
              <>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a restaurant or recipe… (optional)" className={input} />
                {visibleResults.length > 0 && (
                  <ul className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
                    {visibleResults.map((r) => (
                      <li key={r.id}>
                        <button type="button" onClick={() => setTag({ kind: 'existing', item: r })} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50">
                          {r.type === 'RESTAURANT' ? '📍' : '👩‍🍳'} {r.title} <span className="text-gray-500">· {r.cuisine}{r.neighborhood ? ` · ${r.neighborhood}` : ''}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {query.trim().length >= 2 && (
                  <button type="button" onClick={() => setTag({ kind: 'new', type: 'RESTAURANT', title: query.trim(), cuisine: '', neighborhood: '' })} className="text-sm text-orange-600 font-medium">
                    + Can’t find it? Add “{query.trim()}”
                  </button>
                )}
              </>
            )}
          </div>

          {/* Rating */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Your rating</span>
            <div className="flex items-center gap-2">
              <StarRating value={rating ?? 0} onChange={setRating} />
              <span className="text-sm text-gray-600 w-8">{rating != null ? rating.toFixed(1) : '—'}</span>
              {rating != null && <button type="button" onClick={() => setRating(null)} className="text-xs text-gray-400">clear</button>}
            </div>
          </div>

          {/* Caption */}
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="How was it?" rows={3} maxLength={500} className={input} required />

          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

          <button type="submit" disabled={submitting || uploading || !caption.trim()} className="w-full py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50">
            {submitting ? 'Posting…' : 'Post check-in'}
          </button>
        </form>
      </div>
    </div>
  );
}
