'use client';

import { useState, type FormEvent } from 'react';
import type { CravingFilters } from '@/lib/craving';
import type { ParsedCraving } from '@/lib/craving-parse';

interface CravingAssistantBarProps {
  filters: CravingFilters | null;
  summary: string | null;
  onChange: (filters: CravingFilters | null, summary: string | null) => void;
}

const PRICE: Record<NonNullable<CravingFilters['maxPriceTier']>, string> = {
  BUDGET: '$',
  MODERATE: '$$ or less',
  UPSCALE: '$$$ or less',
  FINE_DINING: 'Any price',
};

type Chip = { key: string; label: string; remove: (f: CravingFilters) => CravingFilters };

/** One removable chip per filter value, so people can see and undo how the AI read them. */
function toChips(f: CravingFilters): Chip[] {
  const chips: Chip[] = [];
  const listChips = (field: 'cuisines' | 'moodTags' | 'includedIngredients' | 'excludedIngredients', fmt: (v: string) => string) => {
    for (const v of f[field] ?? []) {
      chips.push({ key: `${field}:${v}`, label: fmt(v), remove: (x) => ({ ...x, [field]: (x[field] ?? []).filter((y) => y !== v) }) });
    }
  };
  listChips('cuisines', (v) => `🍳 ${v}`);
  listChips('moodTags', (v) => `✨ ${v}`);
  listChips('includedIngredients', (v) => `+ ${v}`);
  listChips('excludedIngredients', (v) => `🚫 ${v}`);
  if (f.maxCookTimeMins != null) chips.push({ key: 'time', label: `⏱️ ≤ ${f.maxCookTimeMins} min`, remove: (x) => ({ ...x, maxCookTimeMins: null }) });
  if (f.minProteinGrams != null) chips.push({ key: 'protein', label: `💪 ${f.minProteinGrams}g+ protein`, remove: (x) => ({ ...x, minProteinGrams: null }) });
  if (f.maxPriceTier) chips.push({ key: 'price', label: `💵 ${PRICE[f.maxPriceTier]}`, remove: (x) => ({ ...x, maxPriceTier: null }) });
  if (f.itemType && f.itemType !== 'ANY')
    chips.push({ key: 'type', label: f.itemType === 'RECIPE' ? '👩‍🍳 Cook at home' : '📍 Eat out', remove: (x) => ({ ...x, itemType: 'ANY' }) });
  return chips;
}

export default function CravingAssistantBar({ filters, summary, onChange }: CravingAssistantBarProps) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (prompt.trim().length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/parse-craving', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json()) as ParsedCraving | { error: string };
      if (!res.ok || 'error' in data) throw new Error('error' in data ? data.error : `HTTP ${res.status}`);
      onChange(data.filters, data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  const chips = filters ? toChips(filters) : [];

  return (
    <div className="max-w-2xl mx-auto mb-6">
      {!open && !filters ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-orange-300 bg-orange-50/60 text-sm font-medium text-orange-700 hover:bg-orange-50"
        >
          ✨ Describe a craving and let AI pick the filters
        </button>
      ) : (
        <div className="bg-white rounded-2xl border border-orange-200 shadow-sm p-3">
          <form onSubmit={submit} className="flex gap-2">
            <span className="self-center pl-1" aria-hidden>✨</span>
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={300}
              autoFocus
              aria-label="Describe your craving"
              placeholder="Ask AI: 'I want something warm, high-protein, under 30 mins, no mushrooms'..."
              className="flex-1 px-2 py-2 text-sm focus:outline-none"
            />
            <button type="submit" disabled={loading || prompt.trim().length < 2} className="px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-semibold disabled:opacity-50">
              {loading ? 'Thinking…' : 'Go'}
            </button>
            <button
              type="button"
              aria-label="Close AI search"
              onClick={() => {
                setOpen(false);
                setPrompt('');
                onChange(null, null);
              }}
              className="px-2 text-gray-400 hover:text-gray-700"
            >
              ×
            </button>
          </form>
          {error && <p className="text-sm text-red-600 mt-2 px-1">{error}</p>}
          {filters && (
            <div className="mt-3 px-1">
              {summary && <p className="text-xs text-gray-500 mb-2">Showing picks for: <span className="font-medium text-gray-700">{summary}</span></p>}
              <div className="flex flex-wrap gap-2">
                {chips.length === 0 && <span className="text-xs text-gray-500">No filters found in that. Try naming a cuisine, time or ingredient.</span>}
                {chips.map((chip) => (
                  <span key={chip.key} className="inline-flex items-center gap-1 bg-orange-100 text-orange-800 text-xs font-medium pl-3 pr-1.5 py-1 rounded-full">
                    {chip.label}
                    <button type="button" aria-label={`Remove ${chip.label}`} onClick={() => onChange(chip.remove(filters), summary)} className="w-4 h-4 rounded-full hover:bg-orange-200 leading-none">
                      ×
                    </button>
                  </span>
                ))}
                <button type="button" onClick={() => onChange(null, null)} className="text-xs text-gray-500 hover:text-gray-800 underline">
                  Clear all
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
