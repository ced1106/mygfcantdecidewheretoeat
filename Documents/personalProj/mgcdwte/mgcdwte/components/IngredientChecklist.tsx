'use client';

import { useState } from 'react';

export default function IngredientChecklist({ ingredients }: { ingredients: string[] }) {
  const [checked, setChecked] = useState<Set<number>>(new Set());

  function toggle(i: number): void {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  return (
    <ul className="space-y-2">
      {ingredients.map((ingredient, i) => (
        <li key={`${ingredient}-${i}`}>
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked.has(i)}
              onChange={() => toggle(i)}
              className="w-4 h-4 accent-orange-500"
            />
            <span className={checked.has(i) ? 'line-through text-gray-400' : 'text-gray-800'}>{ingredient}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
