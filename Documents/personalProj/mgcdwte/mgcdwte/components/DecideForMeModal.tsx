'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PRICE_LABEL, formatCookTime } from '@/lib/format';
import type { RecommendationResponse, RecommendedItem } from '@/lib/recommendations';

interface DecideForMeModalProps {
  /** Query string for /api/recommendations, so it respects the active filters. */
  query: string;
  onClose: () => void;
}

type Phase = 'loading' | 'setup' | 'playing' | 'winner' | 'error';

/**
 * Three-round tie-breaker over the top 5 picks:
 *   Round 1: veto 2 (5 -> 3)   Round 2: veto 1 (3 -> 2)   Round 3: pick the winner.
 * With two people, turns alternate so each person gets a say.
 */
const ROUNDS = [
  { action: 'veto', count: 2, prompt: 'Veto 2 you’re not feeling' },
  { action: 'veto', count: 1, prompt: 'Veto 1 more' },
  { action: 'pick', count: 1, prompt: 'Pick the winner' },
] as const;

function mapsUrl(item: RecommendedItem): string {
  const q = [item.title, item.neighborhood].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export default function DecideForMeModal({ query, onClose }: DecideForMeModalProps) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [options, setOptions] = useState<RecommendedItem[]>([]);
  const [players, setPlayers] = useState<string[]>(['You']);
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [winner, setWinner] = useState<RecommendedItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/recommendations?${query}${query ? '&' : ''}pageSize=5`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as RecommendationResponse;
        if (cancelled) return;
        setOptions(data.items);
        setPhase(data.items.length < 2 ? 'error' : 'setup');
      } catch {
        if (!cancelled) setPhase('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // With fewer than 5 options, skip ahead so every round still leaves something to choose.
  const remaining = options.length;
  const rules = ROUNDS[round];
  const needed = rules.action === 'pick' ? 1 : Math.min(rules.count, remaining - 1);
  const player = players[round % players.length];

  function start(): void {
    let r = 0;
    // 3 or 4 options: drop straight to rounds that make sense.
    if (options.length <= 3) r = options.length === 2 ? 2 : 1;
    setRound(r);
    setSelected(new Set());
    setPhase('playing');
  }

  function toggle(id: string): void {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (rules.action === 'pick') return new Set([id]);
      else if (next.size < needed) next.add(id);
      return next;
    });
  }

  function confirm(): void {
    if (rules.action === 'pick') {
      setWinner(options.find((o) => selected.has(o.id)) ?? null);
      setPhase('winner');
      return;
    }
    const left = options.filter((o) => !selected.has(o.id));
    setOptions(left);
    setSelected(new Set());
    setRound(left.length <= 2 ? 2 : round + 1);
  }

  function surpriseMe(): void {
    setWinner(options[Math.floor(Math.random() * options.length)]);
    setPhase('winner');
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="decide-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="decide-title" className="text-lg font-bold">🎯 Can’t decide? Let’s narrow it down</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-700 text-2xl leading-none">×</button>
        </div>

        {phase === 'loading' && <p className="text-sm text-gray-500 py-10 text-center">Grabbing your top picks…</p>}

        {phase === 'error' && (
          <p className="text-sm text-gray-600 py-10 text-center">
            Not enough options to choose between. Try clearing some filters first.
          </p>
        )}

        {phase === 'setup' && (
          <div className="space-y-5">
            <p className="text-sm text-gray-600">
              Your top {options.length} picks are in. Veto your way down in three quick rounds and we’ll lock in a winner.
            </p>
            <ul className="space-y-1.5">
              {options.map((o) => (
                <li key={o.id} className="text-sm flex justify-between gap-2">
                  <span>{o.type === 'RESTAURANT' ? '📍' : '👩‍🍳'} {o.title}</span>
                  <span className="text-orange-600 text-xs font-medium shrink-0">{o.matchPercent}% match</span>
                </li>
              ))}
            </ul>
            <div>
              <p className="text-sm font-semibold mb-2">Who’s deciding?</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setPlayers(['You'])} className={`py-2.5 rounded-xl text-sm font-medium border ${players.length === 1 ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200'}`}>
                  Just me
                </button>
                <button type="button" onClick={() => setPlayers(['Person 1', 'Person 2'])} className={`py-2.5 rounded-xl text-sm font-medium border ${players.length === 2 ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200'}`}>
                  Two of us (take turns)
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={start} className="flex-1 py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600">Start</button>
              <button type="button" onClick={surpriseMe} className="px-4 py-3 rounded-xl border border-gray-200 text-sm font-medium hover:bg-gray-50">🎲 Surprise me</button>
            </div>
          </div>
        )}

        {phase === 'playing' && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide">
                Round {round + 1} of 3{players.length > 1 ? ` · ${player}’s turn` : ''}
              </p>
              <p className="text-base font-semibold mt-1">
                {rules.action === 'pick' ? rules.prompt : needed === 1 ? 'Veto 1 you’re not feeling' : `Veto ${needed} you’re not feeling`}
              </p>
            </div>
            <ul className="space-y-2">
              {options.map((o) => {
                const on = selected.has(o.id);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(o.id)}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        on
                          ? rules.action === 'veto'
                            ? 'border-red-300 bg-red-50 line-through text-gray-400'
                            : 'border-orange-500 bg-orange-50 ring-1 ring-orange-500'
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="font-semibold text-sm">{o.type === 'RESTAURANT' ? '📍' : '👩‍🍳'} {o.title}</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {o.cuisine}
                        {o.type === 'RECIPE' && o.cookTimeMins != null ? ` · ${formatCookTime(o.cookTimeMins)}` : ''}
                        {o.type === 'RESTAURANT' ? ` · ${PRICE_LABEL[o.priceTier]}${o.neighborhood ? ` · ${o.neighborhood}` : ''}` : ''}
                        {' · '}
                        <span className="text-orange-600">{o.matchReason}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={confirm}
              disabled={selected.size !== needed}
              className="w-full py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50"
            >
              {rules.action === 'pick' ? 'Lock it in' : `Veto ${selected.size}/${needed}`}
            </button>
          </div>
        )}

        {phase === 'winner' && winner && (
          <div className="text-center space-y-4 py-4">
            <p className="text-5xl">🎉</p>
            <div>
              <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide">Tonight’s winner</p>
              <h3 className="text-2xl font-bold mt-1">{winner.title}</h3>
              <p className="text-sm text-gray-500 mt-1">{winner.matchReason}</p>
            </div>
            {winner.type === 'RESTAURANT' ? (
              <a href={mapsUrl(winner)} target="_blank" rel="noopener noreferrer" className="block w-full py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600">
                📍 Get directions
              </a>
            ) : (
              <Link href={`/item/${winner.id}`} className="block w-full py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600">
                👩‍🍳 Show me the recipe
              </Link>
            )}
            <Link href={`/item/${winner.id}`} className="block text-sm text-gray-600 hover:text-gray-900">See details</Link>
          </div>
        )}
      </div>
    </div>
  );
}
