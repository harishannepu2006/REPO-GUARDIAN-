'use client';

import { useState, useEffect } from 'react';
import { supabase, apiFetch, getApiBaseUrl } from '@/lib/supabase';
import { FileText, Download } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function ReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const data = await apiFetch('/scans');
        // Filter out incomplete scans, we only want actual generated reports
        setReports((data.scans || []).filter((s: any) => s.status === 'completed' && s.report_json));
      } catch (err) {
        console.error('Failed to load reports:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  const handleDownload = async (scanId: string, format: 'json' | 'md' = 'json') => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const res = await fetch(`${getApiBaseUrl()}/scans/${scanId}/download?format=${format}`, {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      });
      
      if (!res.ok) throw new Error('Failed to download report');
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-${scanId}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Error downloading:', err);
      alert('Failed to download report. Please try again.');
    }
  };

  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const handleDeleteReport = async (scanId: string) => {
    try {
      await apiFetch(`/scans/${scanId}`, { method: 'DELETE' });
      setReports(current => current.filter(s => s.id !== scanId));
      setConfirmingDelete(null);
    } catch (err: any) {
      alert('Failed to delete report: ' + err.message);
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
        <FileText className="w-8 h-8 text-pink-500" />
        <h1 className="text-3xl font-bold text-text-primary">Global Reports</h1>
      </div>
      <p className="text-text-secondary mb-10">Generate executive summaries and compliance reports across all repositories</p>

      {reports.length === 0 ? (
        <div className="glass-card p-16 text-center">
          <div className="w-20 h-20 bg-background-secondary rounded-full flex items-center justify-center mx-auto mb-6">
            <FileText className="w-10 h-10 text-text-secondary opacity-50" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-2">No Reports Available</h2>
          <p className="text-text-secondary max-w-md mx-auto">
            You don't have any completed scan reports yet. Run some scans on your repositories to generate reports!
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {reports.map((report) => (
            <div key={report.id} className="relative glass-card p-6 flex flex-col h-full border hover:border-pink-500/50 transition-colors">
              {confirmingDelete === report.id ? (
                <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-background shadow-md shadow-black/20 p-1.5 rounded-lg border border-red-500/20 z-10">
                  <button
                    onClick={() => setConfirmingDelete(null)}
                    className="text-[10px] px-2 py-1 bg-background-secondary text-text-secondary hover:text-text-primary rounded transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDeleteReport(report.id)}
                    className="text-[10px] px-2 py-1 bg-red-500 text-white hover:bg-red-600 rounded transition-colors font-medium shadow-sm"
                  >
                    Confirm
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmingDelete(report.id)}
                  className="absolute top-4 right-4 p-1.5 text-text-secondary hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                  title="Delete Report"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                </button>
              )}
              
              <div className="flex items-center gap-3 mb-4 pr-8">
                <div className="w-10 h-10 rounded-lg bg-pink-500/10 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-pink-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-text-primary break-all line-clamp-1" title={report.repos?.full_name}>
                    {report.repos?.full_name || 'Unknown'}
                  </h3>
                  <p className="text-xs text-text-secondary">
                    {formatDistanceToNow(new Date(report.completed_at || report.created_at), { addSuffix: true })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-6 text-sm text-text-secondary">
                <div className="bg-background-secondary rounded p-2">
                  <span className="block text-xs uppercase opacity-70 mb-1">Score</span>
                  <span className={`font-semibold text-lg ${report.score >= 80 ? 'text-green-500' : report.score >= 50 ? 'text-yellow-500' : 'text-red-500'}`}>
                    {report.score}/100
                  </span>
                </div>
                <div className="bg-background-secondary rounded p-2">
                  <span className="block text-xs uppercase opacity-70 mb-1">Issues</span>
                  <span className="font-semibold text-lg text-text-primary">
                    {report.metrics?.total_findings || 0}
                  </span>
                </div>
              </div>

              <div className="mt-auto pt-4 border-t border-border">
                <button 
                  onClick={() => handleDownload(report.id, 'md')}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded text-sm bg-background-secondary hover:bg-white/10 text-text-primary transition-colors"
                >
                  <Download className="w-4 h-4" /> PDF / MD
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
