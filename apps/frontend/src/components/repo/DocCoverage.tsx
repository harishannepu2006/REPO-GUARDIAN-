'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';

export function DocCoverage({ docReport }: { docReport: any }) {
  if (!docReport) return null;

  const docs = [
    { name: 'README.md', has: docReport.has_readme },
    { name: 'CONTRIBUTING.md', has: docReport.has_contributing },
    { name: 'LICENSE', has: docReport.has_license },
    { name: 'CODE_OF_CONDUCT.md', has: docReport.has_code_of_conduct },
    { name: 'SECURITY.md', has: docReport.has_security_md },
    { name: 'CHANGELOG.md', has: docReport.has_changelog },
  ];

  return (
    <div className="glass-card p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-text-primary">Documentation</h3>
        <span className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-cyan-500">
          {docReport.coverage_percentage}%
        </span>
      </div>

      <div className="w-full h-2 bg-background-secondary rounded-full overflow-hidden mb-6">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${docReport.coverage_percentage}%` }}
          transition={{ duration: 1, delay: 0.2 }}
          className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-full" 
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {docs.map((doc) => (
          <div key={doc.name} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-background-secondary/50">
            {doc.has ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-red-500 shrink-0" />
            )}
            <span className={`text-sm font-medium truncate ${doc.has ? 'text-text-primary' : 'text-text-secondary'}`}>
              {doc.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
