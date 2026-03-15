'use client';

import { useState, useEffect, useCallback, Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase, apiFetch } from '@/lib/supabase';
import { RepoCard } from '@/components/dashboard/RepoCard';
import { Search, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [repos, setRepos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [addingRepo, setAddingRepo] = useState(false);
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');

  const loadRepos = useCallback(async () => {
    try {
      const data = await apiFetch('/repos');
      setRepos(data.repos || []);
    } catch (err: any) {
      console.error('Failed to load repos:', err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/');
        return;
      }
      await loadRepos();
      setLoading(false);

      const addUrl = searchParams.get('add');
      if (addUrl) {
        setRepoUrl(decodeURIComponent(addUrl));
      }
    };
    init();
  }, [router, searchParams, loadRepos]);

  const handleAddRepo = async () => {
    if (!repoUrl.trim()) return;
    setAddingRepo(true);
    setError('');

    try {
      await apiFetch('/repos', {
        method: 'POST',
        body: JSON.stringify({ repo_url: repoUrl }),
      });
      setRepoUrl('');
      await loadRepos();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setAddingRepo(false);
    }
  };

  const handleTriggerScan = async (repoId: string) => {
    try {
      await apiFetch(`/repos/${repoId}/scans`, { method: 'POST' });
      await loadRepos();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteRepo = async (repoId: string) => {
    try {
      await apiFetch(`/repos/${repoId}`, { method: 'DELETE' });
      setRepos(current => current.filter(r => r.id !== repoId));
    } catch (err: any) {
      setError('Failed to delete repository: ' + err.message);
    }
  };

  const filteredRepos = useMemo(() => {
    if (!searchQuery) return repos;
    return repos.filter(r => 
      (r.full_name || r.name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [repos, searchQuery]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-text-secondary text-sm font-medium">Loading repositories...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-8">
      {/* Page Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-text-primary mb-2">Dashboard</h1>
          <p className="text-text-secondary">Monitor your active projects and their health history</p>
        </div>
        
        {/* Repo Search */}
        {repos.length > 0 && (
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
            <input 
              type="text" 
              placeholder="Find a repository..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-background-card border border-border rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors text-text-primary"
            />
          </div>
        )}
      </div>

      {/* Add Repository Quick Bar */}
      <div className="glass-card p-2 pl-4 mb-8 flex items-center gap-3">
        <input
          type="text"
          placeholder="Paste GitHub URL (e.g. https://github.com/owner/repo)"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddRepo()}
          className="flex-1 bg-transparent border-none text-text-primary placeholder:text-text-secondary focus:outline-none text-sm"
        />
        <button
          onClick={handleAddRepo}
          disabled={addingRepo || !repoUrl.trim()}
          className="glow-btn px-4 py-2 rounded-lg text-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-white"
        >
          {addingRepo ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
          Add Repo
        </button>
      </div>
      
      {error && <p className="text-red-500 text-sm mb-6 bg-red-500/10 px-4 py-2 rounded-lg border border-red-500/20">{error}</p>}

      {/* Grid */}
      {repos.length === 0 ? (
        <div className="glass-card p-16 text-center mt-12">
          <div className="w-16 h-16 mx-auto bg-background-secondary rounded-2xl flex items-center justify-center mb-6 border border-border">
            <Plus className="w-8 h-8 text-text-secondary" />
          </div>
          <h3 className="text-xl font-bold text-text-primary mb-2">No repositories yet</h3>
          <p className="text-text-secondary max-w-sm mx-auto">Add a GitHub repository URL above to start answering and monitoring its code health.</p>
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="text-center p-12">
          <p className="text-text-secondary">No repositories match that name.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          <AnimatePresence>
            {filteredRepos.map((repo) => (
              <motion.div
                key={repo.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
              >
                <RepoCard repo={repo} onRunScan={handleTriggerScan} onDelete={handleDeleteRepo} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-20 flex justify-center"><div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" /></div>}>
      <DashboardContent />
    </Suspense>
  );
}
