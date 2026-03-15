'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase, apiFetch, getApiBaseUrl } from '@/lib/supabase';
import { MetricsOverview } from '@/components/repo/MetricsOverview';
import { VulnerabilityChart } from '@/components/repo/VulnerabilityChart';
import { DocCoverage } from '@/components/repo/DocCoverage';
import { FindingCard } from '@/components/repo/FindingCard';
import { ArrowLeft, Play, Download, FileJson, Bell, Shield, Brain, Bug, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export default function RepoDetailPage() {
  const router = useRouter();
  const params = useParams();
  const repoId = params.id as string;

  const [repo, setRepo] = useState<any>(null);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [enablingWebhook, setEnablingWebhook] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'summary' | 'findings' | 'ai'>('summary');
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = useCallback(async () => {
    try {
      const reposData = await apiFetch('/repos');
      const currentRepo = (reposData.repos || []).find((r: any) => r.id === repoId);
      if (!currentRepo) { router.push('/dashboard'); return; }
      setRepo(currentRepo);
      try {
        const reportData = await apiFetch(`/repos/${repoId}/reports/latest`);
        setReport(reportData.scan);
      } catch { /* No report yet */ }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [repoId, router]);

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/'); return; }
      await loadData();
    };
    init();
  }, [router, loadData]);

  // Auto-refresh while scanning
  useEffect(() => {
    if (!repo?.latest_scan || !['queued', 'running'].includes(repo.latest_scan.status)) return;
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, [repo?.latest_scan?.status, loadData]);

  const handleRunScan = async () => {
    setScanning(true);
    setError('');
    try {
      await apiFetch(`/repos/${repoId}/scans`, { method: 'POST' });
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  };

  const handleEnableMonitoring = async () => {
    setEnablingWebhook(true);
    setError('');
    try {
      await apiFetch(`/repos/${repoId}/webhook`, { method: 'POST' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to enable monitoring');
    } finally {
      setEnablingWebhook(false);
    }
  };

  const handleDownloadMD = async () => {
    if (!report) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${getApiBaseUrl()}/scans/${report.id}/download?format=md`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `repo-guardian-${repo?.name || 'report'}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) { setError(err.message); }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-20">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const reportData = report?.report_json;
  const metrics = report?.metrics || reportData?.metrics;
  const score = report?.score ?? reportData?.health_score;
  const allFindings = reportData?.findings || [];
  const aiInsights = reportData?.ai_insights;
  const docReport = reportData?.documentation_report;

  const filteredFindings = allFindings.filter((f: any) => 
    f.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    f.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.severity.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="px-8 max-w-[1400px] mx-auto pb-12">
      <style jsx global>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; color: black !important; }
          .glass-card { border: 1px solid #e2e8f0; background: white; box-shadow: none; }
        }
      `}</style>

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 no-print">
        <div className="flex items-center gap-4">
          <button onClick={() => router.push('/dashboard')} className="p-2 rounded-lg hover:bg-background-secondary text-text-secondary transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-text-primary mb-1">{repo?.full_name || `${repo?.owner}/${repo?.name}`}</h1>
            <p className="text-sm text-text-secondary flex items-center gap-2">
              GitHub Repository
              {repo?.webhook_id && <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 border border-green-500/20">Monitored</span>}
            </p>
          </div>
        </div>
        
        <div className="flex gap-3">
          {!repo?.webhook_id && (
            <button
              onClick={handleEnableMonitoring}
              disabled={enablingWebhook}
              className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-background-card hover:bg-background-secondary border border-border transition-colors text-text-primary disabled:opacity-50 font-medium"
            >
              {enablingWebhook ? <span className="w-4 h-4 border-2 border-text-primary border-t-transparent rounded-full animate-spin" /> : <Bell className="w-4 h-4" />}
              Enable Monitoring
            </button>
          )}
          <button
            onClick={handleRunScan}
            disabled={scanning}
            className="flex items-center gap-2 glow-btn text-sm px-6 py-2 disabled:opacity-50 text-white"
          >
            {scanning ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Play className="w-4 h-4" />}
            {scanning ? 'Scanning...' : 'Run Scan'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-xl mb-6 flex items-center gap-3 no-print">
          <Shield className="w-5 h-5" />
          <p className="font-medium text-sm">{error}</p>
        </div>
      )}

      {repo?.latest_scan?.status === 'queued' && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-600 dark:text-yellow-400 p-4 rounded-xl mb-6 flex items-center gap-3 no-print">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Scan queued — worker will pick it up momentarily...</span>
        </div>
      )}

      {repo?.latest_scan?.status === 'running' && (
        <div className="bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 p-4 rounded-xl mb-6 flex items-center gap-3 no-print">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Scan in progress... Page auto-refreshes automatically.</span>
        </div>
      )}

      {!report ? (
        <div className="glass-card p-20 text-center flex flex-col items-center mt-12">
          <div className="w-20 h-20 bg-background-secondary rounded-full flex items-center justify-center mb-6 border border-border">
            <Shield className="w-10 h-10 text-text-secondary" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-2">No scans available</h2>
          <p className="text-text-secondary mb-8 max-w-md">Run your first autonomous scan to analyze this repository for security, code smells, and architecture quality.</p>
          <button onClick={handleRunScan} className="glow-btn px-8 py-3 text-base flex items-center gap-2 text-white">
            <Play className="w-5 h-5 fill-current" /> Initialize First Scan
          </button>
        </div>
      ) : (
        <>
          <MetricsOverview score={score} metrics={metrics} />

          {/* Action Bar & Tabs */}
          <div className="flex flex-col md:flex-row justify-between gap-4 mb-6 no-print sticky top-[72px] z-30 bg-background/80 backdrop-blur-md py-4 border-b border-border">
            <div className="flex gap-1 bg-background-card p-1 rounded-xl border border-border overflow-x-auto">
              {[
                { id: 'summary', label: 'Summary', icon: <Shield className="w-4 h-4" /> },
                { id: 'findings', label: `Findings (${allFindings.length})`, icon: <Bug className="w-4 h-4" /> },
                { id: 'ai', label: 'AI Insights', icon: <Brain className="w-4 h-4" /> },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap",
                    activeTab === tab.id 
                      ? "bg-purple-500/10 text-purple-600 dark:text-purple-400" 
                      : "text-text-secondary hover:text-text-primary hover:bg-background-secondary"
                  )}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button onClick={handleDownloadMD} className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg bg-background-card hover:bg-background-secondary border border-border transition-colors text-text-primary font-medium">
                <Download className="w-4 h-4" /> PDF / MD
              </button>
            </div>
          </div>

          <div className="mt-8">
            {activeTab === 'summary' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <VulnerabilityChart metrics={metrics} />
                <DocCoverage docReport={docReport} />
              </motion.div>
            )}

            {activeTab === 'findings' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="mb-6 relative max-w-md w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                  <input 
                    type="text" 
                    placeholder="Search findings (e.g. 'SQL injection' or 'critical')" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-background-card border border-border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors text-text-primary"
                  />
                </div>

                <div className="space-y-4">
                  {filteredFindings.length === 0 ? (
                    <div className="text-center p-12 glass-card">
                      <p className="text-text-secondary">No findings matched your search.</p>
                    </div>
                  ) : (
                    filteredFindings.map((finding: any, i: number) => (
                      <FindingCard key={i} finding={finding} />
                    ))
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'ai' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                {aiInsights ? (
                  <>
                    <div className="glass-card p-6 md:p-8">
                      <h3 className="text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
                        <Brain className="w-6 h-6 text-purple-500" /> Executive Summary
                      </h3>
                      <p className="text-text-secondary leading-relaxed text-base">{aiInsights.executive_summary}</p>
                    </div>
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {aiInsights.top_risks?.length > 0 && (
                        <div className="glass-card p-6 border-t-4 border-t-orange-500">
                          <h3 className="text-lg font-bold text-text-primary mb-4">Top Risks Detected</h3>
                          <ul className="space-y-3">
                            {aiInsights.top_risks.map((risk: string, i: number) => (
                              <li key={i} className="flex items-start gap-3">
                                <span className="w-5 h-5 rounded-full bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">{i+1}</span>
                                <span className="text-text-secondary text-sm leading-relaxed">{risk}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {aiInsights.recommendations?.length > 0 && (
                        <div className="glass-card p-6 border-t-4 border-t-emerald-500">
                          <h3 className="text-lg font-bold text-text-primary mb-4">Strategic Recommendations</h3>
                          <ul className="space-y-3">
                            {aiInsights.recommendations.map((rec: string, i: number) => (
                              <li key={i} className="flex items-start gap-3">
                                <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">{i+1}</span>
                                <span className="text-text-secondary text-sm leading-relaxed">{rec}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                    
                    {aiInsights.code_improvement_suggestions?.length > 0 && (
                      <div className="glass-card p-6 border-t-4 border-t-blue-500">
                        <h3 className="text-lg font-bold text-text-primary mb-4">Code Architecture Improvements</h3>
                        <ul className="space-y-3">
                          {aiInsights.code_improvement_suggestions.map((sug: string, i: number) => (
                            <li key={i} className="flex items-start gap-3 p-3 rounded-lg bg-background-secondary/50">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></span>
                              <span className="text-text-primary text-sm leading-relaxed font-medium">{sug}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="glass-card p-16 text-center">
                    <div className="w-16 h-16 bg-background-secondary rounded-2xl flex items-center justify-center mx-auto mb-4 border border-border">
                      <Brain className="w-8 h-8 text-text-secondary" />
                    </div>
                    <h3 className="text-lg font-bold text-text-primary mb-2">AI Insights Pending</h3>
                    <p className="text-text-secondary">Enable GROK integration to get high-level executive summaries and strategic recommendations.</p>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
