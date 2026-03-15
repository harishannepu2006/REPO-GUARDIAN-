'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

function LandingContent() {
  const [repoUrl, setRepoUrl] = useState('');
  const [authError, setAuthError] = useState('');
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const err = searchParams.get('auth_error');
    if (err) setAuthError(decodeURIComponent(err));

    // If already logged in, redirect to dashboard
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) router.push('/dashboard');
    });
  }, [searchParams, router]);

  const handleGitHubLogin = async (switchAccount = false) => {
    // Store the repo URL to use after login
    if (repoUrl) sessionStorage.setItem('pendingRepoUrl', repoUrl);

    // Sign out first if switching accounts so GitHub shows the full login page
    if (switchAccount) {
      await supabase.auth.signOut();
    }

    await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // skipBrowserRedirect: false is the default — GitHub will always redirect
        queryParams: switchAccount
          ? { prompt: 'select_account' }  // some GitHub flows honour this
          : {},
      },
    });
  };

  const handleQuickScan = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      await handleGitHubLogin();
      return;
    }
    if (repoUrl) {
      window.location.href = `/dashboard?add=${encodeURIComponent(repoUrl)}`;
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-purple-600/10 rounded-full blur-3xl animate-float" />
        <div className="absolute top-40 right-20 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        <div className="absolute bottom-20 left-1/3 w-80 h-80 bg-pink-600/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '4s' }} />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <span className="text-xl font-bold gradient-text">REPO-GUARDIAN</span>
        </div>
        <button onClick={() => handleGitHubLogin(false)} className="glow-btn flex items-center gap-2 text-sm">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
          </svg>
          Sign in with GitHub
        </button>
        <button
          onClick={() => handleGitHubLogin(true)}
          className="text-sm px-4 py-2 rounded-lg bg-slate-700/50 text-slate-300 hover:bg-slate-700 border border-slate-600/30 transition-all"
          title="Sign in with a different GitHub account"
        >
          🔄 Switch Account
        </button>
      </nav>

      {/* Auth Error Banner */}
      {authError && (
        <div className="relative z-10 max-w-3xl mx-auto px-8 mt-2">
          <div className="bg-red-500/10 border border-red-500/40 text-red-300 p-4 rounded-xl text-sm">
            <p className="font-semibold mb-1">⚠️ Sign-in failed: {authError}</p>
            {authError.includes('Database error') && (
              <p className="text-red-400/80 text-xs mt-1">
                The database tables haven't been created yet. Run{' '}
                <code className="bg-red-900/40 px-1.5 py-0.5 rounded font-mono">infra/supabase/QUICK_SETUP.sql</code>
                {' '}in the{' '}
                <a href="https://supabase.com/dashboard/project/galucprzaaowgtqyjupm/sql/new" target="_blank" rel="noreferrer" className="underline hover:text-red-200 transition-colors">
                  Supabase SQL Editor →
                </a>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Hero Section */}
      <main className="relative z-10 max-w-7xl mx-auto px-8 pt-20 pb-32">
        <div className="text-center max-w-4xl mx-auto">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-purple-500/30 bg-purple-500/10 text-purple-300 text-sm mb-8">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Powered by Multi-Agent AI Architecture
          </div>

          {/* Title */}
          <h1 className="text-6xl md:text-7xl font-extrabold leading-tight mb-6">
            <span className="text-white">Autonomous</span>
            <br />
            <span className="gradient-text">Repository Health</span>
            <br />
            <span className="text-white">Analyzer</span>
          </h1>

          {/* Subtitle */}
          <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-12 leading-relaxed">
            Seven specialized AI agents collaborate to continuously monitor, analyze, and improve your repositories.
            Security vulnerabilities, code smells, bug risks — detected autonomously.
          </p>

          {/* Quick Scan Input */}
          <div className="flex flex-col sm:flex-row gap-4 max-w-xl mx-auto mb-4">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Paste GitHub repo URL..."
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleQuickScan()}
                className="w-full px-6 py-4 rounded-xl bg-slate-800/50 border border-slate-700/50 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all"
              />
            </div>
            <button
              onClick={handleQuickScan}
              className="glow-btn px-8 py-4 text-lg whitespace-nowrap"
            >
              🔍 Analyze Now
            </button>
          </div>
          <p className="text-slate-600 text-xs mb-16">Sign in with GitHub to start analyzing repositories</p>

          {/* Agent Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-8">
            {[
              { icon: '🔒', name: 'Security Agent', desc: 'Secrets & vulnerabilities', color: 'from-red-500/20 to-orange-500/20' },
              { icon: '🧹', name: 'Code Quality', desc: 'Code smells & patterns', color: 'from-yellow-500/20 to-amber-500/20' },
              { icon: '🐛', name: 'Bug Detection', desc: 'Logic bugs & risks', color: 'from-green-500/20 to-emerald-500/20' },
              { icon: '📖', name: 'Documentation', desc: 'Docs coverage & gaps', color: 'from-blue-500/20 to-cyan-500/20' },
              { icon: '🔀', name: 'PR Review', desc: 'Automated PR analysis', color: 'from-purple-500/20 to-violet-500/20' },
              { icon: '🧠', name: 'Repo Intelligence', desc: 'AI-powered insights', color: 'from-pink-500/20 to-rose-500/20' },
              { icon: '👁️', name: 'Monitoring', desc: 'Webhook-based watch', color: 'from-indigo-500/20 to-blue-500/20' },
              { icon: '📊', name: 'Health Score', desc: '0-100 composite score', color: 'from-teal-500/20 to-cyan-500/20' },
            ].map((agent) => (
              <div key={agent.name} className={`glass-card p-6 bg-gradient-to-br ${agent.color}`}>
                <div className="text-3xl mb-3">{agent.icon}</div>
                <h3 className="font-semibold text-white mb-1">{agent.name}</h3>
                <p className="text-sm text-slate-400">{agent.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Features Section */}
        <section className="mt-32 max-w-5xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-16">
            <span className="gradient-text">Everything You Need</span>
            <br />
            <span className="text-white">to Keep Repos Healthy</span>
          </h2>

          <div className="grid md:grid-cols-2 gap-8">
            {[
              { title: 'Security Scanning', desc: 'Detect exposed secrets with Gitleaks, find dependency vulnerabilities with Trivy, and identify infrastructure misconfigurations.', icon: '🛡️' },
              { title: 'Code Analysis', desc: 'Run Semgrep rules for insecure patterns, detect code smells, and enforce coding standards automatically.', icon: '🔬' },
              { title: 'AI-Powered Insights', desc: 'Get executive summaries, top risks, and actionable recommendations generated by advanced AI models.', icon: '✨' },
              { title: 'Continuous Monitoring', desc: 'Set up GitHub webhooks to automatically scan on every push and pull request. Stay ahead of issues.', icon: '📡' },
            ].map((feature) => (
              <div key={feature.title} className="glass-card p-8">
                <div className="text-4xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-slate-400 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-32 text-center text-slate-500 text-sm">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <span className="font-semibold text-slate-400">REPO-GUARDIAN</span>
          </div>
          <p>&copy; {new Date().getFullYear()} REPO-GUARDIAN. Built with Multi-Agent AI.</p>
        </footer>
      </main>
    </div>
  );
}

export default function LandingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <LandingContent />
    </Suspense>
  );
}
