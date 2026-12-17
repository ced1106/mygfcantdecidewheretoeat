import { z } from 'zod';
// Type-only import: this file is shared with client components, so it must not
// pull the Prisma runtime into the browser bundle.
import type { PriceTier } from '@/lib/generated/prisma/client';

export const PRICE_TIERS = ['BUDGET', 'MODERATE', 'UPSCALE', 'FINE_DINING'] as const satisfies readonly PriceTier[];

export const DIETARY_OPTIONS = ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Halal', 'Kosher'] as const;

export const HEALTH_GOALS = [
  { value: 'HIGH_PROTEIN', label: 'High protein', hint: '35g+ protein' },
  { value: 'LOW_CALORIE', label: 'Lighter meals', hint: 'Under ~550 calories' },
  { value: 'COMFORT', label: 'Comfort food', hint: 'Life is short' },
] as const;
export type HealthGoal = (typeof HEALTH_GOALS)[number]['value'];

export const BUDGET_OPTIONS: Array<{ value: PriceTier; label: string; hint: string }> = [
  { value: 'BUDGET', label: '$', hint: 'Cheap eats' },
  { value: 'MODERATE', label: '$$', hint: 'Everyday' },
  { value: 'UPSCALE', label: '$$$', hint: 'Treat yourself' },
  { value: 'FINE_DINING', label: '$$$$', hint: 'Special occasions' },
];

export const PreferencesSchema = z.object({
  favoriteCuisines: z.array(z.string().trim().min(1).max(50)).max(20),
  dietaryTags: z.array(z.enum(DIETARY_OPTIONS)).max(DIETARY_OPTIONS.length),
  dislikedItems: z.array(z.string().trim().min(1).max(40)).max(30),
  healthGoal: z.enum(HEALTH_GOALS.map((g) => g.value) as [HealthGoal, ...HealthGoal[]]).nullable(),
  maxBudget: z.enum(PRICE_TIERS),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export type DietaryOption = (typeof DIETARY_OPTIONS)[number];

export function isDietaryOption(value: string): value is DietaryOption {
  return (DIETARY_OPTIONS as readonly string[]).includes(value);
}

export function isHealthGoal(value: string | null): value is HealthGoal {
  return value !== null && HEALTH_GOALS.some((g) => g.value === value);
}
