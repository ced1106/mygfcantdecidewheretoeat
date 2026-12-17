'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import CravingAssistantBar from './CravingAssistantBar';
import DecideForMeModal from './DecideForMeModal';
import RecipeCard from './RecipeCard';
import { feedFiltersToSearchParams, type CravingFilters } from '@/lib/craving';
import type { FoodItemSummary } from '@/lib/food';

/** A card's data; recommended items also carry a match reason. */
type FeedItem = FoodItemSummary & { matchReason?: string };
type FeedPage = { items: FeedItem[]; page: number; hasMore: boolean };

interface HomeFeedProps {
  initial: FeedPage;
  cuisines: string[];
  signedIn: boolean;
  /** "recommended" ranks with /api/recommendations; "browse" uses /api/food. */
  mode: 'recommended' | 'browse';
}

type Status = 'idle' | 'loading' | 'error';

const SEARCH_DEBOUNCE_MS = 250;

function filterParams(searchQuery: string, activeFilter: string, craving: CravingFilters | null): URLSearchParams {
  return feedFiltersToSearchParams({ ...(craving ?? {}), search: searchQuery.trim() || undefined, cuisine: activeFilter });
}

function buildUrl(
  mode: HomeFeedProps['mode'],
  searchQuery: string,
  activeFilter: string,
  page: number,
  craving: CravingFilters | null,
): string {
  const params = filterParams(searchQuery, activeFilter, mode === 'recommended' ? craving : null);
  params.set('page', String(page));
  return `${mode === 'recommended' ? '/api/recommendations' : '/api/food'}?${params.toString()}`;
}

export default function HomeFeed({ initial, cuisines, signedIn, mode }: HomeFeedProps) {
  // State for category buttons and search text
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [items, setItems] = useState<FeedItem[]>(initial.items);
  const [page, setPage] = useState(initial.page);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [status, setStatus] = useState<Status>('idle');
  const [craving, setCraving] = useState<CravingFilters | null>(null);
  const [cravingSummary, setCravingSummary] = useState<string | null>(null);
  const [deciding, setDeciding] = useState(false);
  const isFirstRender = useRef(true);
  const closeDecide = useCallback(() => setDeciding(false), []);

  const categories = ['All', ...cuisines];

  // Re-fetch from the database whenever the search text or cuisine pill changes.
  useEffect(() => {
    // The server already rendered the unfiltered first page.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus('loading');
      try {
        const res = await fetch(buildUrl(mode, searchQuery, activeFilter, 1, craving), { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as FeedPage;
        setItems(data.items);
        setPage(data.page);
        setHasMore(data.hasMore);
        setStatus('idle');
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(err);
          setStatus('error');
        }
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, activeFilter, mode, craving]);

  async function loadMore(): Promise<void> {
    setStatus('loading');
    try {
      const res = await fetch(buildUrl(mode, searchQuery, activeFilter, page + 1, craving));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as FeedPage;
      setItems((prev) => [...prev, ...data.items]);
      setPage(data.page);
      setHasMore(data.hasMore);
      setStatus('idle');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  }

  return (
    <div className="py-6">
      <h2 className="text-3xl font-bold mb-2 text-center">What are you craving?</h2>
      <p className="text-sm text-gray-500 text-center mb-6">
        {mode === 'recommended' ? 'Ranked for you from your tastes, your friends and people like you.' : 'Sign in to get picks ranked for your tastes.'}
      </p>

      {mode === 'recommended' && (
        <CravingAssistantBar
          filters={craving}
          summary={cravingSummary}
          onChange={(filters, summary) => {
            setCraving(filters);
            setCravingSummary(summary);
          }}
        />
      )}

      {/* Search Bar Input */}
      <div className="max-w-md mx-auto mb-6">
        <input
          type="text"
          placeholder="Search recipes, restaurants, cuisines..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm bg-white shadow-sm"
        />
      </div>

      {/* Interactive Filter Buttons */}
      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setActiveFilter(category)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
              activeFilter === category
                ? 'bg-orange-500 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {mode === 'recommended' && (
        <div className="flex justify-center mb-6">
          <button
            type="button"
            onClick={() => setDeciding(true)}
            className="px-5 py-2.5 rounded-full bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 shadow-sm"
          >
            🎯 Can’t Decide? Narrow It Down
          </button>
        </div>
      )}
      {deciding && <DecideForMeModal query={filterParams(searchQuery, activeFilter, craving).toString()} onClose={closeDecide} />}

      {status === 'error' && (
        <div className="text-center mb-4 text-sm text-red-600">
          Couldn&apos;t load results. Check your connection and try again.
        </div>
      )}

      {/* Render the Filtered and Searched List */}
      {items.length > 0 ? (
        <>
          <div
            className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 transition-opacity ${status === 'loading' ? 'opacity-60' : ''}`}
          >
            {items.map((item) => (
              <RecipeCard
                key={item.id}
                id={item.id}
                signedIn={signedIn}
                initialLiked={item.liked}
                initialSaved={item.saved}
                socialProof={item.socialProof}
                title={item.title}
                imageUrl={item.imageUrl}
                cuisine={item.cuisine}
                rating={item.avgRating}
                type={item.type}
                cookTimeMins={item.cookTimeMins}
                priceTier={item.priceTier}
                neighborhood={item.neighborhood}
                matchReason={item.matchReason}
              />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center mt-8">
              <button
                onClick={loadMore}
                disabled={status === 'loading'}
                className="px-5 py-2 rounded-full text-sm font-medium bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {status === 'loading' ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      ) : (
        status !== 'loading' && (
          <div className="text-center py-12 text-gray-400">
            {searchQuery ? <>No results found matching &quot;{searchQuery}&quot;</> : craving ? 'Nothing matches all of those. Try removing a filter chip.' : 'Nothing here yet.'}
          </div>
        )
      )}
    </div>
  );
}
