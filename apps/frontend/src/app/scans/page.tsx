'use client';

import { useState, useEffect } from 'react';
import { supabase, apiFetch } from '@/lib/supabase';
import { History, Clock, CheckCircle, XCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { SeverityBadge } from '@/components/ui/SeverityBadge';

export default function ScansPage() {
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchScans = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const data = await apiFetch('/scans');
        setScans(data.scans || []);
      } catch (err) {
        console.error('Failed to load scans:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchScans();
  }, []);

  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const handleDeleteScan = async (scanId: string) => {
    try {
      await apiFetch(`/scans/${scanId}`, { method: 'DELETE' });
      setScans(current => current.filter(s => s.id !== scanId));
      setConfirmingDelete(null);
    } catch (err: any) {
      alert('Failed to delete scan: ' + err.message);
      setConfirmingDelete(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-8 py-10">
      <div className="flex items-center gap-3 mb-2">
        <History className="w-8 h-8 text-blue-500" />
        <h1 className="text-3xl font-bold text-text-primary">Scan History</h1>
      </div>
      <p className="text-text-secondary mb-10">View your previous autonomous security and code quality scans</p>

      {scans.length === 0 ? (
        <div className="glass-card p-16 text-center">
          <div className="w-20 h-20 bg-background-secondary rounded-full flex items-center justify-center mx-auto mb-6">
            <History className="w-10 h-10 text-text-secondary opacity-50" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-2">No Scans Found</h2>
          <p className="text-text-secondary max-w-md mx-auto">
            You haven't run any scans yet. Go to your Dashboard and trigger a scan on one of your repositories.
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-background-secondary/50">
                <th className="px-6 py-4 text-sm font-semibold text-text-primary">Repository</th>
                <th className="px-6 py-4 text-sm font-semibold text-text-primary">Status</th>
                <th className="px-6 py-4 text-sm font-semibold text-text-primary">Health Score</th>
                <th className="px-6 py-4 text-sm font-semibold text-text-primary">Issues Found</th>
                <th className="px-6 py-4 text-sm font-semibold text-text-primary">Time</th>
                <th className="px-6 py-4 text-sm font-semibold text-text-primary text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scans.map((scan) => (
                <tr key={scan.id} className="hover:bg-background-secondary/30 transition-colors">
                  <td className="px-6 py-4">
                    <span className="font-medium text-text-primary">{scan.repos?.full_name || 'Unknown'}</span>
                    {scan.target_sha && (
                      <div className="text-xs text-text-secondary mt-1 font-mono">
                        commit: {scan.target_sha.substring(0, 7)}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {scan.status === 'completed' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-500 border border-green-500/20">
                        <CheckCircle className="w-3.5 h-3.5" /> Completed
                      </span>
                    ) : scan.status === 'failed' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-500 border border-red-500/20">
                        <XCircle className="w-3.5 h-3.5" /> Failed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-500 border border-blue-500/20">
                        <Clock className="w-3.5 h-3.5" /> {scan.status}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {scan.score !== null ? (
                      <span className={`font-semibold ${scan.score >= 80 ? 'text-green-500' : scan.score >= 50 ? 'text-yellow-500' : 'text-red-500'}`}>
                        {scan.score}/100
                      </span>
                    ) : (
                      <span className="text-text-secondary">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {scan.metrics ? (
                      <div className="flex gap-2">
                        {scan.metrics.critical_count > 0 && (
                          <div className="flex items-center gap-1.5 bg-red-500/10 border border-red-500/20 px-2.5 py-1 rounded-full text-xs font-semibold text-red-500">
                            {scan.metrics.critical_count} CRITICAL
                          </div>
                        )}
                        {scan.metrics.high_count > 0 && (
                          <div className="flex items-center gap-1.5 bg-orange-500/10 border border-orange-500/20 px-2.5 py-1 rounded-full text-xs font-semibold text-orange-500">
                            {scan.metrics.high_count} HIGH
                          </div>
                        )}
                        {scan.metrics.critical_count === 0 && scan.metrics.high_count === 0 && (
                          <span className="text-sm text-text-secondary">0 severe</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-text-secondary">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-text-secondary">
                    {formatDistanceToNow(new Date(scan.created_at), { addSuffix: true })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <Link
                        href={`/repo/${scan.repo_id}`}
                        className="text-sm text-purple-500 hover:text-purple-400 font-medium transition-colors"
                      >
                        View details &rarr;
                      </Link>
                      {confirmingDelete === scan.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setConfirmingDelete(null)}
                            className="text-xs px-2 py-1.5 bg-background-secondary text-text-secondary hover:text-text-primary rounded-md transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleDeleteScan(scan.id)}
                            className="text-xs px-2 py-1.5 bg-red-500 text-white hover:bg-red-600 rounded-md transition-colors font-medium shadow-sm shadow-red-500/20"
                          >
                            Confirm Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmingDelete(scan.id)}
                          className="p-1.5 text-text-secondary hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                          title="Delete Scan"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
