import type { ItemType, PriceTier } from '@/lib/generated/prisma/client';

const PRICE_LABEL: Record<PriceTier, string> = {
  BUDGET: '$',
  MODERATE: '$$',
  UPSCALE: '$$$',
  FINE_DINING: '$$$$',
};

// This interface defines the exact "arguments" this component requires
export interface RecipeCardProps {
  title: string;
  imageUrl: string | null;
  cuisine: string;
  rating: number;
  type: ItemType;
  cookTimeMins?: number | null;
  priceTier?: PriceTier;
  neighborhood?: string | null;
  onClick?: () => void;
}

function formatCookTime(mins: number): string {
  if (mins < 60) return `${mins} mins`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${hours} hr ${rest} mins` : `${hours} hr${hours > 1 ? 's' : ''}`;
}

export default function RecipeCard({
  title,
  imageUrl,
  cuisine,
  rating,
  type,
  cookTimeMins,
  priceTier,
  neighborhood,
  onClick,
}: RecipeCardProps) {
  const isRestaurant = type === 'RESTAURANT';

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-200 ${onClick ? 'cursor-pointer' : ''}`}
    >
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
      </div>

      {/* Card Content */}
      <div className="p-4">
        <div className="flex justify-between items-start mb-2 gap-2">
          <h3 className="font-bold text-lg text-gray-900 leading-tight">{title}</h3>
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
      </div>
    </div>
  );
}
