import AuthForm from './AuthForm';
import { oauthProviders } from '@/lib/auth';
import { signInWithProvider } from '@/lib/actions/auth';

interface AuthCardProps {
  mode: 'signin' | 'signup';
  callbackUrl: string;
}

export default function AuthCard({ mode, callbackUrl }: AuthCardProps) {
  return (
    <div className="max-w-sm mx-auto w-full bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-5">
      <div className="text-center">
        <h2 className="text-2xl font-bold">{mode === 'signin' ? 'Welcome back' : 'Join WhereToEat'}</h2>
        <p className="text-sm text-gray-500 mt-1">
          {mode === 'signin' ? 'Sign in to save spots and see what friends are eating.' : 'Takes a minute. Then we’ll learn what you like.'}
        </p>
      </div>

      {oauthProviders.length > 0 && (
        <>
          <div className="space-y-2">
            {oauthProviders.map((p) => (
              <form key={p.id} action={signInWithProvider}>
                <input type="hidden" name="provider" value={p.id} />
                <input type="hidden" name="callbackUrl" value={mode === 'signup' ? '/onboarding' : callbackUrl} />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl border border-gray-200 text-sm font-medium hover:bg-gray-50"
                >
                  Continue with {p.name}
                </button>
              </form>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <div className="h-px bg-gray-200 flex-1" /> or <div className="h-px bg-gray-200 flex-1" />
          </div>
        </>
      )}

      <AuthForm mode={mode} callbackUrl={callbackUrl} />
    </div>
  );
}
