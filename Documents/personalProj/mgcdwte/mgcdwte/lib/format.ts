import type { PriceTier } from '@/lib/generated/prisma/client';

export const PRICE_LABEL: Record<PriceTier, string> = {
  BUDGET: '$',
  MODERATE: '$$',
  UPSCALE: '$$$',
  FINE_DINING: '$$$$',
};

export function formatCookTime(mins: number): string {
  if (mins < 60) return `${mins} mins`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${hours} hr ${rest} mins` : `${hours} hr${hours > 1 ? 's' : ''}`;
}
