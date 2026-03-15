import { cn } from '@/lib/utils';

export type SeverityType = 'critical' | 'high' | 'medium' | 'low' | 'info';

export function SeverityBadge({ severity, className }: { severity: string, className?: string }) {
  const norm = severity.toLowerCase() as SeverityType | string;
  
  const colors: Record<string, string> = {
    critical: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/20',
    high: 'text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/20',
    medium: 'text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
    low: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20',
    info: 'text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/20',
  };
  
  return (
    <span className={cn(
      'text-xs px-2.5 py-1 rounded-full font-semibold border flex items-center justify-center uppercase',
      colors[norm] || colors.info,
      className
    )}>
      {norm}
    </span>
  );
}
