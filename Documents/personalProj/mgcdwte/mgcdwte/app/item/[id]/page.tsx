import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { after } from 'next/server';
import IngredientChecklist from '@/components/IngredientChecklist';
import InteractionButtons from '@/components/InteractionButtons';
import { getSessionUserId } from '@/lib/auth';
import { PRICE_LABEL, formatCookTime } from '@/lib/format';
import { setInteraction } from '@/lib/interactions';
import { getItemDetail } from '@/lib/items';

export async function generateMetadata({ params }: PageProps<'/item/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const item = await getItemDetail(id, await getSessionUserId());
  return { title: item ? `${item.title} · WhereToEat` : 'Not found · WhereToEat' };
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-50 rounded-xl px-4 py-3 text-center">
      <div className="text-lg font-bold text-gray-900">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span className="text-orange-500" aria-label={`${rating.toFixed(1)} out of 5`}>
      {'★'.repeat(full)}
      <span className="text-gray-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

export default async function ItemPage({ params }: PageProps<'/item/[id]'>) {
  const { id } = await params;
  const viewerId = await getSessionUserId();
  const item = await getItemDetail(id, viewerId);
  if (!item) notFound();

  // Log a VIEW after the response is sent so it never slows the page down.
  if (viewerId) {
    after(async () => {
      await setInteraction(viewerId, { foodItemId: id, type: 'VIEW', active: true });
    });
  }

  const isRecipe = item.type === 'RECIPE';
  const steps = (item.instructions ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const mapsQuery = encodeURIComponent([item.locationName ?? item.title, item.address].filter(Boolean).join(', '));

  return (
    <main className="flex-grow max-w-3xl mx-auto w-full px-4 py-8">
      <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">← Back to discover</Link>

      <div className="mt-4 h-64 sm:h-80 bg-gray-200 rounded-2xl overflow-hidden flex items-center justify-center relative">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
        ) : (
          <span className="text-gray-400">Image: {item.title}</span>
        )}
        {item.socialProof && (
          <span className="absolute bottom-3 left-3 bg-orange-500 text-white px-3 py-1 rounded-full text-sm font-semibold shadow">
            🔥 {item.socialProof}
          </span>
        )}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-orange-600">
            {isRecipe ? '👩‍🍳 Recipe' : '📍 Restaurant'} · {item.cuisine}
          </p>
          <h1 className="text-3xl font-bold mt-1">{item.title}</h1>
          <p className="text-sm text-gray-600 mt-2 flex items-center gap-2">
            <Stars rating={item.avgRating} /> {item.avgRating.toFixed(1)} · {item.reviewCount} check-in
            {item.reviewCount === 1 ? '' : 's'} · {item.likeCount} like{item.likeCount === 1 ? '' : 's'} · {item.saveCount} save
            {item.saveCount === 1 ? '' : 's'}
          </p>
        </div>
        <InteractionButtons
          foodItemId={item.id}
          signedIn={viewerId !== null}
          initialLiked={item.liked}
          initialSaved={item.saved}
          variant="inline"
        />
      </div>

      {item.description && <p className="mt-4 text-gray-700 leading-relaxed">{item.description}</p>}

      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4">
          {item.tags.map((t) => (
            <span key={t} className="bg-gray-100 text-gray-700 text-xs font-medium px-3 py-1 rounded-full">{t}</span>
          ))}
        </div>
      )}

      {isRecipe ? (
        <>
          <section className="grid grid-cols-3 gap-3 mt-6">
            <Stat label="Cook time" value={item.cookTimeMins != null ? formatCookTime(item.cookTimeMins) : '—'} />
            <Stat label="Calories" value={item.calories != null ? String(item.calories) : '—'} />
            <Stat label="Protein" value={item.proteinGrams != null ? `${item.proteinGrams}g` : '—'} />
          </section>

          {item.ingredients.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-bold mb-3">Ingredients</h2>
              <IngredientChecklist ingredients={item.ingredients} />
            </section>
          )}

          {steps.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-bold mb-3">Instructions</h2>
              <ol className="space-y-3">
                {steps.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="shrink-0 w-7 h-7 rounded-full bg-orange-100 text-orange-700 text-sm font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="text-gray-800 pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      ) : (
        <section className="mt-6 bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Price</span>
            <span className="font-semibold">{PRICE_LABEL[item.priceTier]}</span>
          </div>
          {item.neighborhood && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Neighborhood</span>
              <span className="font-semibold">{item.neighborhood}</span>
            </div>
          )}
          {item.address && (
            <div className="flex justify-between text-sm gap-4">
              <span className="text-gray-500">Address</span>
              <span className="font-semibold text-right">{item.address}</span>
            </div>
          )}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex w-full justify-center py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600"
          >
            Get directions
          </a>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-bold mb-4">From the community</h2>
        {item.posts.length === 0 ? (
          <p className="text-gray-500 text-sm">No check-ins yet. Be the first to post one.</p>
        ) : (
          <ul className="space-y-4">
            {item.posts.map((post) => {
              const avatar = post.user.avatarUrl ?? post.user.image;
              return (
                <li key={post.id} className="bg-white border border-gray-200 rounded-2xl p-4">
                  <div className="flex items-center gap-3">
                    {avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-sm font-bold">
                        {(post.user.name ?? post.user.username).charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="flex-1">
                      <div className="text-sm font-semibold">@{post.user.username}</div>
                      <div className="text-xs text-gray-500">
                        {post.createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </div>
                    </div>
                    {post.rating != null && (
                      <span className="text-sm"><Stars rating={post.rating} /></span>
                    )}
                  </div>
                  {post.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.imageUrl} alt="" className="mt-3 rounded-xl w-full max-h-80 object-cover" />
                  )}
                  <p className="mt-3 text-gray-800">{post.caption}</p>
                  {post._count.comments > 0 && (
                    <p className="mt-2 text-xs text-gray-500">
                      {post._count.comments} comment{post._count.comments === 1 ? '' : 's'}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
