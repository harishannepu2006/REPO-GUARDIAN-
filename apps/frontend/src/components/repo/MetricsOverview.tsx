import { ShieldAlert, Bug, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MetricsOverview({ score, metrics }: { score: number | null, metrics: any }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
      {/* Score */}
      <div className="glass-card p-6 flex flex-col items-center justify-center text-center">
        <div className="relative w-28 h-28 mb-4">
          <svg className="w-28 h-28 score-ring" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15.9" fill="none" className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="2" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="url(#scoreGradLg)" strokeWidth="2.5"
              strokeDasharray={`${score || 0} 100`} strokeLinecap="round" className="transition-all duration-1000" />
            <defs>
              <linearGradient id="scoreGradLg" x1="0%" y1="0%" x2="100%">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#60a5fa" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-text-primary">{score ?? '—'}</span>
            <span className="text-xs text-text-secondary">/ 100</span>
          </div>
        </div>
        <p className="text-sm text-text-secondary font-medium uppercase tracking-wider">Health Score</p>
        <p className="text-lg font-bold text-text-primary mt-1">
          {score !== null ? (score >= 80 ? '🟢 Healthy' : score >= 50 ? '🟡 Fair' : '🔴 Needs Work') : 'Pending'}
        </p>
      </div>

      {/* Metrics */}
      {[
        { label: 'Security Issues', value: metrics?.security_issues || 0, icon: ShieldAlert, color: 'text-red-500', bg: 'bg-red-500/10' },
        { label: 'Code Smells', value: metrics?.code_smells || 0, icon: Activity, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
        { label: 'Bug Risks', value: metrics?.bug_risks || 0, icon: Bug, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
      ].map((m) => (
        <div key={m.label} className="glass-card p-6 flex flex-col justify-between">
          <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center mb-4", m.bg)}>
            <m.icon className={cn("w-6 h-6", m.color)} />
          </div>
          <div>
            <p className="text-4xl font-bold text-text-primary mb-1">{m.value}</p>
            <p className="text-sm font-medium text-text-secondary">{m.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
