import Link from 'next/link';
import InteractionButtons from './InteractionButtons';
import type { ItemType, PriceTier } from '@/lib/generated/prisma/client';
import { PRICE_LABEL, formatCookTime } from '@/lib/format';

// This interface defines the exact "arguments" this component requires
export interface RecipeCardProps {
  id: string;
  title: string;
  imageUrl: string | null;
  cuisine: string;
  rating: number;
  type: ItemType;
  cookTimeMins?: number | null;
  priceTier?: PriceTier;
  neighborhood?: string | null;
  signedIn: boolean;
  initialLiked: boolean;
  initialSaved: boolean;
  socialProof?: string | null;
  /** Optional extra line, e.g. a recommendation match reason (Step 6). */
  matchReason?: string | null;
}

export default function RecipeCard({
  id,
  title,
  imageUrl,
  cuisine,
  rating,
  type,
  cookTimeMins,
  priceTier,
  neighborhood,
  signedIn,
  initialLiked,
  initialSaved,
  socialProof,
  matchReason,
}: RecipeCardProps) {
  const isRestaurant = type === 'RESTAURANT';

  return (
    // The title link stretches over the whole card (after:inset-0) so the card
    // is clickable, while the Like/Save buttons sit above it with z-10.
    <div className="relative bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-200 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-orange-500">
      {/* Image Placeholder */}
      <div className="h-48 bg-gray-200 w-full flex items-center justify-center relative">
        {imageUrl ? (
          /* We will use Next.js <Image> once uploads land, using a standard img tag for now */
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <span className="text-gray-400 text-sm">Image: {title}</span>
        )}
        <span className="absolute top-2 left-2 bg-white/90 px-2 py-0.5 rounded-full text-xs font-medium text-gray-700">
          {isRestaurant ? '📍 Restaurant' : '👩‍🍳 Recipe'}
        </span>
        <div className="absolute top-2 right-2 z-10">
          <InteractionButtons foodItemId={id} signedIn={signedIn} initialLiked={initialLiked} initialSaved={initialSaved} />
        </div>
        {socialProof && (
          <span className="absolute bottom-2 left-2 bg-orange-500 text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm">
            🔥 {socialProof}
          </span>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4">
        <div className="flex justify-between items-start mb-2 gap-2">
          <h3 className="font-bold text-lg text-gray-900 leading-tight">
            <Link href={`/item/${id}`} className="after:absolute after:inset-0 focus:outline-none">
              {title}
            </Link>
          </h3>
          <div className="flex items-center bg-orange-100 px-2 py-1 rounded text-xs font-semibold text-orange-700 shrink-0">
            ⭐ {rating.toFixed(1)}
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm text-gray-600 mt-3 flex-wrap">
          <span className="flex items-center gap-1">🍳 {cuisine}</span>
          {isRestaurant ? (
            <>
              {priceTier && (
                <>
                  <span>•</span>
                  <span>{PRICE_LABEL[priceTier]}</span>
                </>
              )}
              {neighborhood && (
                <>
                  <span>•</span>
                  <span>{neighborhood}</span>
                </>
              )}
            </>
          ) : (
            cookTimeMins != null && (
              <>
                <span>•</span>
                <span className="flex items-center gap-1">⏱️ {formatCookTime(cookTimeMins)}</span>
              </>
            )
          )}
        </div>
        {matchReason && <p className="text-xs text-orange-700 font-medium mt-3">{matchReason}</p>}
      </div>
    </div>
  );
}
