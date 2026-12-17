import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { signOutAction } from '@/lib/actions/auth';
import { getCuisines } from '@/lib/food';
import CreatePostButton from './CreatePostButton';

export default async function Navbar() {
  const user = await getCurrentUser();
  const cuisines = user ? await getCuisines() : [];
  const avatar = user?.avatarUrl ?? user?.image ?? null;

  return (
    <header className="bg-white shadow-sm sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
        <Link href="/" className="text-xl font-bold text-orange-500">🍽️ WhereToEat</Link>
        <nav className="flex items-center gap-4">
          <Link href="/" className="text-sm font-medium text-gray-600 hover:text-gray-900">Discover</Link>
          {user && <Link href="/feed" className="text-sm font-medium text-gray-600 hover:text-gray-900">Feed</Link>}
          {user ? (
            <>
              <CreatePostButton cuisines={cuisines} />
              <span className="hidden sm:flex items-center gap-2 text-sm font-medium text-gray-700">
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt="" className="w-7 h-7 rounded-full object-cover" />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-xs font-bold">
                    {(user.name ?? user.username).charAt(0).toUpperCase()}
                  </span>
                )}
                @{user.username}
              </span>
              <form action={signOutAction}>
                <button type="submit" className="text-sm font-medium text-gray-600 hover:text-gray-900">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link href="/signin" className="text-sm font-medium text-gray-600 hover:text-gray-900">
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
