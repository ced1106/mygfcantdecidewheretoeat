'use client';

interface StarRatingProps {
  value: number;
  /** When set, the stars become an input with half-star steps. */
  onChange?: (value: number) => void;
}

/** Five stars with half-star precision. Read-only unless onChange is passed. */
export default function StarRating({ value, onChange }: StarRatingProps) {
  return (
    <span className="inline-flex items-center" aria-label={`${value.toFixed(1)} out of 5`} role={onChange ? 'radiogroup' : 'img'}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = value >= star ? 100 : value >= star - 0.5 ? 50 : 0;
        const glyph = (
          <span className="relative inline-block text-gray-300 leading-none">
            ★
            <span className="absolute inset-0 overflow-hidden text-orange-500" style={{ width: `${fill}%` }}>★</span>
          </span>
        );
        if (!onChange) return <span key={star}>{glyph}</span>;
        return (
          <span key={star} className="relative inline-block text-2xl">
            {glyph}
            {/* Left half sets x.5, right half sets the whole star. */}
            <button type="button" aria-label={`${star - 0.5} stars`} onClick={() => onChange(star - 0.5)} className="absolute inset-y-0 left-0 w-1/2" />
            <button type="button" aria-label={`${star} stars`} onClick={() => onChange(star)} className="absolute inset-y-0 right-0 w-1/2" />
          </span>
        );
      })}
    </span>
  );
}
