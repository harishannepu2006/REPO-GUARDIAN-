'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

/**
 * Auth Callback page — handles Supabase OAuth redirect.
 * Also saves the user's GitHub provider_token to their profile
 * so the backend can use it for per-user webhook creation.
 */
function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const handleCallback = async () => {
      const error = searchParams.get('error');
      const errorDescription = searchParams.get('error_description');

      if (error) {
        console.error('Supabase auth error:', errorDescription);
        router.push(`/?auth_error=${encodeURIComponent(errorDescription || error)}`);
        return;
      }

      let attempts = 0;
      const checkSession = async () => {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          console.error('Session error:', sessionError);
          router.push('/');
          return;
        }

        if (session) {
          // ── Save the GitHub OAuth provider token to the user's profile ──
          // This lets the backend use it to create webhooks on the user's
          // own repos, regardless of which GitHub account they signed in with.
          const providerToken = session.provider_token;
          if (providerToken && session.user?.id) {
            try {
              await supabase
                .from('profiles')
                .update({ github_token: providerToken })
                .eq('id', session.user.id);
            } catch (e) {
              console.warn('Could not save GitHub token to profile:', e);
              // Non-fatal — continue to dashboard anyway
            }
          }

          router.push('/dashboard');
          return;
        }

        attempts++;
        if (attempts < 10) {
          setTimeout(checkSession, 500);
        } else {
          router.push('/');
        }
      };

      setTimeout(checkSession, 300);
    };

    handleCallback();
  }, [router, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-6">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin" />
          <div className="absolute inset-3 border-4 border-blue-500/20 border-t-blue-400 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '0.9s' }} />
          <div className="absolute inset-6 border-4 border-pink-500/20 border-t-pink-400 rounded-full animate-spin" style={{ animationDuration: '1.4s' }} />
        </div>
        <div className="text-center">
          <p className="text-white font-semibold text-lg">Completing sign-in...</p>
          <p className="text-slate-400 text-sm mt-1">Verifying your GitHub credentials</p>
        </div>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <AuthCallbackContent />
    </Suspense>
  );
}
