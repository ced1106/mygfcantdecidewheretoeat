import Link from 'next/link';

export default function ItemNotFound() {
  return (
    <main className="flex-grow flex flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-5xl">🍽️</p>
      <h1 className="text-2xl font-bold mt-4">We couldn’t find that dish</h1>
      <p className="text-gray-500 mt-2">It may have been removed.</p>
      <Link href="/" className="mt-6 px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold">Back to discover</Link>
    </main>
  );
}
