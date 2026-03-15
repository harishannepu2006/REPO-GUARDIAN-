'use client';

import { useState, useEffect, useCallback, Suspense, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, apiFetch } from '@/lib/supabase';
import { RepoCard } from '@/components/dashboard/RepoCard';
import { Search, Github, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function RepositoriesContent() {
  const router = useRouter();
  const [repos, setRepos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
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
    };
    init();
  }, [router, loadRepos]);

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
      // Optimitic update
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
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      <div className="flex items-center gap-3 mb-2">
        <Github className="w-8 h-8 text-purple-500" />
        <h1 className="text-3xl font-bold text-text-primary">Repositories</h1>
      </div>
      <p className="text-text-secondary mb-10">Manage and organize your synchronized GitHub repositories</p>
      
      {error && <p className="text-red-500 text-sm mb-6 bg-red-500/10 px-4 py-2 rounded-lg border border-red-500/20">{error}</p>}

      {repos.length > 0 && (
        <div className="mb-8 max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
          <input 
            type="text" 
            placeholder="Search repositories..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-background-card border border-border rounded-lg pl-9 pr-4 py-3 text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors text-text-primary"
          />
        </div>
      )}

      {repos.length === 0 ? (
        <div className="glass-card p-16 text-center mt-12">
          <div className="w-16 h-16 mx-auto bg-background-secondary rounded-2xl flex items-center justify-center mb-6 border border-border">
            <Plus className="w-8 h-8 text-text-secondary" />
          </div>
          <h3 className="text-xl font-bold text-text-primary mb-2">No repositories yet</h3>
          <p className="text-text-secondary max-w-sm mx-auto">
            You don't have any repositories yet. Go to your Dashboard to quickly add one!
          </p>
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

export default function RepositoriesPage() {
  return (
    <Suspense fallback={<div className="p-20 flex justify-center"><div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" /></div>}>
      <RepositoriesContent />
    </Suspense>
  );
}
