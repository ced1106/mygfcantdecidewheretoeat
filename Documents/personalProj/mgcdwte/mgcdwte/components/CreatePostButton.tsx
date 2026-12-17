'use client';

import { useCallback, useState } from 'react';
import CreatePostModal from './CreatePostModal';

export default function CreatePostButton({ cuisines }: { cuisines: string[] }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3 py-1.5 rounded-full bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600"
      >
        + Check in
      </button>
      {open && <CreatePostModal cuisines={cuisines} onClose={close} />}
    </>
  );
}
