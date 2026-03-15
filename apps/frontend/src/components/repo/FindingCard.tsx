import { useState } from 'react';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { ChevronDown, ChevronUp, Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function FindingCard({ finding }: { finding: any }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  // Parse ❌/✅ structured lines from recommendation
  const rec = finding.recommendation || '';
  const badLines = rec.split('\n').filter((l: string) => l.startsWith('❌'));
  const fixLines = rec.split('\n').filter((l: string) => l.startsWith('✅'));
  const otherLines = rec.split('\n').filter((l: string) => !l.startsWith('❌') && !l.startsWith('✅'));
  const hasParsed = badLines.length > 0 || fixLines.length > 0;

  const badCode = finding.code_snippet || badLines.map((l: string) => l.replace(/^❌\s*(Bad:?\s*)?/, '')).join('\n').trim();
  const fixCode = fixLines.map((l: string) => l.replace(/^✅\s*(Fix:?\s*)?/, '')).join('\n').trim();
  const hint = otherLines.join('\n').trim();
  const hasExpandable = badCode || fixCode || rec;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-card overflow-hidden">
      {/* Header */}
      <div 
        className={`p-5 flex items-start justify-between gap-4 ${hasExpandable ? 'cursor-pointer hover:bg-background-secondary/50 transition-colors' : ''}`}
        onClick={() => hasExpandable && setIsExpanded(!isExpanded)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-3 flex-wrap">
            <SeverityBadge severity={finding.severity} />
            <span className="text-xs text-text-secondary px-2.5 py-1 rounded-md bg-background-secondary font-medium">{finding.category}</span>
            <span className="text-xs text-text-secondary">{finding.tool}</span>
          </div>
          <h4 className="font-semibold text-text-primary mb-1.5 text-base">{finding.title}</h4>
          <p className="text-sm text-text-secondary leading-relaxed">{finding.description}</p>
          {finding.file_path && !isExpanded && (
            <p className="text-xs text-text-secondary mt-2 font-mono bg-background-secondary/50 inline-block px-2 py-1 rounded">
              📄 {finding.file_path}{finding.start_line ? `:${finding.start_line}` : ''}
            </p>
          )}
        </div>
        {hasExpandable && (
          <button className="text-text-secondary p-1.5 hover:bg-background-secondary rounded-lg transition-colors shrink-0 mt-1">
            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
        )}
      </div>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-border bg-background-secondary/20"
          >
            <div className="p-5 space-y-6">
              
              {/* Why it's wrong */}
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                <p className="text-xs font-bold text-amber-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                  ⚠️ Why This Is Wrong
                </p>
                <p className="text-sm text-text-primary leading-relaxed">{finding.description}</p>
                {hint && <p className="text-sm text-text-secondary mt-2 italic">{hint}</p>}
              </div>

              {/* Bad Code */}
              {badCode && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-red-500 uppercase tracking-wider">❌ Current Code</p>
                      <span className="text-xs text-text-secondary font-mono bg-background-secondary px-2 py-0.5 rounded">
                        {finding.file_path}{finding.start_line ? `:${finding.start_line}` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-red-500/20 bg-[#1e1e1e] overflow-hidden">
                    <pre className="text-red-400 text-sm p-4 overflow-x-auto font-mono whitespace-pre-wrap leading-relaxed">
                      {badCode}
                    </pre>
                  </div>
                </div>
              )}

              {/* Fix Code */}
              {fixCode ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider">✅ Recommended Fix</p>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleCopy(fixCode); }}
                      className="text-xs flex items-center gap-1.5 text-text-secondary hover:text-text-primary transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="rounded-xl border border-emerald-500/20 bg-[#1e1e1e] overflow-hidden">
                    <pre className="text-emerald-400 text-sm p-4 overflow-x-auto font-mono whitespace-pre-wrap leading-relaxed">
                      {fixCode}
                    </pre>
                  </div>
                </div>
              ) : !hasParsed && rec ? (
                <div>
                  <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-2">✅ How to Fix</p>
                  <pre className="bg-[#1e1e1e] text-emerald-400 text-sm p-4 rounded-xl border border-emerald-500/20 whitespace-pre-wrap leading-relaxed font-mono">
                    {rec}
                  </pre>
                </div>
              ) : null}

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
