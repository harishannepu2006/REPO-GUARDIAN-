import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';

export function RepoCard({ repo, onRunScan, onDelete }: { repo: any, onRunScan: (id: string) => void, onDelete?: (id: string) => void }) {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  
  const scan = repo.latest_scan;
  const score = scan?.score;
  const metrics = scan?.metrics;

  const getScoreColor = (score: number | null) => {
    if (score === null || score === undefined) return 'text-slate-500';
    if (score >= 80) return 'text-emerald-500 dark:text-emerald-400';
    if (score >= 50) return 'text-yellow-500 dark:text-yellow-400';
    return 'text-red-500 dark:text-red-400';
  };

  return (
    <AnimatedCard 
      onClick={() => router.push(`/repo/${repo.id}`)}
      className="group flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
    >
      <div className="flex items-center gap-6">
        {/* Score Circle */}
        <div className="relative w-16 h-16 flex-shrink-0">
          <svg className="w-16 h-16 score-ring" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15.9" fill="none" className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="2.5" />
            <circle
              cx="18" cy="18" r="15.9" fill="none"
              stroke="url(#scoreGrad)"
              strokeWidth="2.5"
              strokeDasharray={`${(score || 0)} 100`}
              strokeLinecap="round"
              className={cn("transition-all duration-1000 ease-out", !score && "opacity-0")}
            />
            <defs>
              <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="50%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#60a5fa" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={cn("text-sm font-bold", getScoreColor(score))}>
              {score !== null && score !== undefined ? score : '—'}
            </span>
          </div>
        </div>

        {/* Repo Info */}
        <div>
          <h3 className="text-lg font-semibold text-text-primary group-hover:text-purple-500 transition-colors">
            {repo.full_name || `${repo.owner}/${repo.name}`}
          </h3>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {scan?.status === 'completed' && metrics && (
              <>
                <span className="text-xs px-2 py-1 rounded bg-red-500/10 text-red-600 dark:text-red-400 font-medium">
                  🔒 {metrics.security_issues || 0} Security
                </span>
                <span className="text-xs px-2 py-1 rounded bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 font-medium">
                  🧹 {metrics.code_smells || 0} Smells
                </span>
                <span className="text-xs px-2 py-1 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
                  📖 {metrics.documentation_coverage || 0}% Docs
                </span>
              </>
            )}
            {scan?.status === 'running' && (
              <span className="text-xs text-purple-600 dark:text-purple-400 flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
                Scanning...
              </span>
            )}
            {scan?.status === 'queued' && (
              <span className="text-xs text-yellow-600 dark:text-yellow-400 font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-yellow-500" />
                Queued
              </span>
            )}
            {!scan && (
              <span className="text-xs text-text-secondary">No scans yet</span>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-4 w-full md:w-auto justify-end">
        {repo.webhook_id && (
          <span className="text-xs px-2.5 py-1 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 font-medium">
            ● Monitoring
          </span>
        )}
        <div className="flex items-center gap-2">
          {onDelete && (
            confirmingDelete ? (
              <div className="flex items-center gap-1.5 bg-background shadow-sm p-1 rounded-lg border border-red-500/20">
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmingDelete(false); }}
                  className="text-xs px-2 py-1.5 bg-background-secondary text-text-secondary hover:text-text-primary rounded transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={(e) => { 
                    e.preventDefault(); 
                    e.stopPropagation(); 
                    onDelete(repo.id); 
                    setConfirmingDelete(false); 
                  }}
                  className="text-xs px-2 py-1.5 bg-red-500 text-white hover:bg-red-600 rounded transition-colors font-medium shadow-sm"
                >
                  Confirm
                </button>
              </div>
            ) : (
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmingDelete(true); }}
                className="group/btn flex items-center justify-center w-9 h-9 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white border border-red-500/20 transition-all font-medium"
                title="Delete Repository"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-trash-2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
              </button>
            )
          )}
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRunScan(repo.id); }}
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20 border border-purple-500/20 transition-all font-medium"
          >
            <Play className="w-4 h-4" /> Run Scan
          </button>
        </div>
      </div>
    </AnimatedCard>
  );
}
