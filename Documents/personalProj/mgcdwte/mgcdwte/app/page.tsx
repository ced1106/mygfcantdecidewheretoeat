import HomeFeed from '../components/HomeFeed';
import { DEFAULT_PAGE_SIZE, getCuisines, getFoodItems } from '@/lib/food';

// Server Component: loads the first page from PostgreSQL, then HomeFeed
// takes over search, cuisine filters and paging via /api/food.
export default async function Home() {
  const [initial, cuisines] = await Promise.all([
    getFoodItems({ page: 1, pageSize: DEFAULT_PAGE_SIZE }),
    getCuisines(),
  ]);

  return (
    <div className="min-h-screen flex flex-col relative z-0">
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-orange-500">🍽️ WhereToEat</h1>
          <nav>
            <button className="text-sm font-medium text-gray-600 hover:text-gray-900">
              Sign In
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-grow max-w-5xl mx-auto w-full px-4 py-8">
        <HomeFeed initial={initial} cuisines={cuisines} />
      </main>
    </div>
  );
}
