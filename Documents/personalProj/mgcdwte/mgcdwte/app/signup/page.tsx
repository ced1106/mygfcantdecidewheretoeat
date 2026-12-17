import { redirect } from 'next/navigation';
import AuthCard from '@/components/AuthCard';
import { getSessionUserId, safeCallbackUrl } from '@/lib/auth';

export default async function Page({ searchParams }: PageProps<'/signup'>) {
  const { callbackUrl } = await searchParams;
  const target = safeCallbackUrl(typeof callbackUrl === 'string' ? callbackUrl : null);
  if (await getSessionUserId()) redirect(target);

  return (
    <main className="flex-grow flex items-center px-4 py-12">
      <AuthCard mode="signup" callbackUrl={target} />
    </main>
  );
}
