'use client';

import { useState, useTransition, type KeyboardEvent } from 'react';
import { savePreferences } from '@/lib/actions/onboarding';
import {
  BUDGET_OPTIONS,
  DIETARY_OPTIONS,
  HEALTH_GOALS,
  type DietaryOption,
  type Preferences,
} from '@/lib/preferences';

interface OnboardingWizardProps {
  name: string;
  cuisines: string[];
  callbackUrl: string;
  initial: Preferences;
}

const STEPS = ['Cuisines', 'Diet', 'Goals & budget'] as const;

const pill = (active: boolean): string =>
  `px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
    active ? 'bg-orange-500 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
  }`;

const optionCard = (active: boolean): string =>
  `text-left p-4 rounded-xl border transition-colors ${
    active ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-500' : 'border-gray-200 bg-white hover:bg-gray-50'
  }`;

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function OnboardingWizard({ name, cuisines, callbackUrl, initial }: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [prefs, setPrefs] = useState<Preferences>(initial);
  const [dislikeDraft, setDislikeDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]): void =>
    setPrefs((p) => ({ ...p, [key]: value }));

  function addDislike(): void {
    const value = dislikeDraft.trim();
    if (value && !prefs.dislikedItems.some((d) => d.toLowerCase() === value.toLowerCase())) {
      update('dislikedItems', [...prefs.dislikedItems, value]);
    }
    setDislikeDraft('');
  }

  function onDislikeKey(e: KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addDislike();
    }
  }

  function finish(): void {
    setError(null);
    startTransition(async () => {
      // On success the action redirects, so we only get a value back on error.
      const result = await savePreferences(prefs, callbackUrl);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
      <p className="text-sm text-orange-600 font-medium">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
      <div className="h-1.5 bg-gray-100 rounded-full mt-2 mb-6">
        <div className="h-full bg-orange-500 rounded-full transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>

      {step === 0 && (
        <section>
          <h2 className="text-2xl font-bold">Hi {name}! What do you love to eat?</h2>
          <p className="text-gray-500 text-sm mt-1 mb-5">Pick as many as you like. This shapes your first recommendations.</p>
          <div className="flex flex-wrap gap-2">
            {cuisines.map((c) => (
              <button key={c} type="button" onClick={() => update('favoriteCuisines', toggle(prefs.favoriteCuisines, c))} className={pill(prefs.favoriteCuisines.includes(c))}>
                {c}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold">Any dietary needs?</h2>
            <p className="text-gray-500 text-sm mt-1 mb-4">We’ll hide things that don’t fit.</p>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((d: DietaryOption) => (
                <button key={d} type="button" onClick={() => update('dietaryTags', toggle(prefs.dietaryTags, d))} className={pill(prefs.dietaryTags.includes(d))}>
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className="font-semibold">Anything you can’t stand?</h3>
            <p className="text-gray-500 text-sm mt-1 mb-3">Type an ingredient and press Enter, like “mushrooms” or “cilantro”.</p>
            <div className="flex gap-2">
              <input
                value={dislikeDraft}
                onChange={(e) => setDislikeDraft(e.target.value)}
                onKeyDown={onDislikeKey}
                placeholder="e.g. Cilantro"
                maxLength={40}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm"
              />
              <button type="button" onClick={addDislike} className="px-4 rounded-xl border border-gray-200 text-sm font-medium hover:bg-gray-50">Add</button>
            </div>
            {prefs.dislikedItems.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {prefs.dislikedItems.map((d) => (
                  <span key={d} className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 text-sm px-3 py-1 rounded-full">
                    {d}
                    <button type="button" aria-label={`Remove ${d}`} onClick={() => update('dislikedItems', prefs.dislikedItems.filter((x) => x !== d))} className="text-gray-400 hover:text-gray-700">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold">What are you going for?</h2>
            <p className="text-gray-500 text-sm mt-1 mb-4">Optional. Tap again to clear.</p>
            <div className="grid sm:grid-cols-3 gap-3">
              {HEALTH_GOALS.map((g) => (
                <button key={g.value} type="button" onClick={() => update('healthGoal', prefs.healthGoal === g.value ? null : g.value)} className={optionCard(prefs.healthGoal === g.value)}>
                  <div className="font-semibold">{g.label}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{g.hint}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className="font-semibold mb-3">Usual budget when eating out</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {BUDGET_OPTIONS.map((b) => (
                <button key={b.value} type="button" onClick={() => update('maxBudget', b.value)} className={optionCard(prefs.maxBudget === b.value)}>
                  <div className="font-semibold">{b.label}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{b.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600 mt-4" role="alert">{error}</p>}

      <div className="flex justify-between mt-8">
        <button type="button" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || pending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:invisible">
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={() => setStep((s) => s + 1)} className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600">
            Next
          </button>
        ) : (
          <button type="button" onClick={finish} disabled={pending} className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-60">
            {pending ? 'Saving…' : 'Show me food'}
          </button>
        )}
      </div>
    </div>
  );
}
