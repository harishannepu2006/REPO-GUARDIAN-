import { Router, Response } from 'express';
import { supabase } from '../utils/supabase';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = Router();

// ─── POST /repos — Add a repository ────────────────────────
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { repo_url } = req.body;

    if (!repo_url) {
      return res.status(400).json({ error: 'repo_url is required' });
    }

    // Parse GitHub URL: https://github.com/owner/name
    const match = repo_url.match(/github\.com\/([^\/]+)\/([^\/\?#]+)/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid GitHub repository URL' });
    }

    const owner = match[1];
    const name = match[2].replace(/\.git$/, '');

    // Check if repo already exists
    const { data: existing } = await supabase
      .from('repos')
      .select('id')
      .eq('owner', owner)
      .eq('name', name)
      .single();

    let repoId: string;

    if (existing) {
      repoId = existing.id;

      // Check if user is already a member
      const { data: membership } = await supabase
        .from('repo_members')
        .select('repo_id')
        .eq('repo_id', repoId)
        .eq('user_id', req.userId!)
        .single();

      if (!membership) {
        await supabase.from('repo_members').insert({
          repo_id: repoId,
          user_id: req.userId!,
          role: 'member',
        });
      }
    } else {
      // Create new repo
      const { data: newRepo, error: repoError } = await supabase
        .from('repos')
        .insert({
          owner,
          name,
          html_url: `https://github.com/${owner}/${name}`,
          default_branch: 'main',
        })
        .select()
        .single();

      if (repoError) {
        logger.error('Failed to create repo:', repoError);
        return res.status(500).json({ error: 'Failed to create repository' });
      }

      repoId = newRepo.id;

      // Add user as owner
      await supabase.from('repo_members').insert({
        repo_id: repoId,
        user_id: req.userId!,
        role: 'owner',
      });
    }

    // Fetch full repo
    const { data: repo } = await supabase
      .from('repos')
      .select('*')
      .eq('id', repoId)
      .single();

    res.status(201).json({ repo });
  } catch (err) {
    logger.error('POST /repos error:', err);
    res.status(500).json({ error: 'Failed to add repository' });
  }
});

// ─── GET /repos — List user's repositories ─────────────────
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    // Get repos user is a member of
    const { data: memberships, error: memError } = await supabase
      .from('repo_members')
      .select('repo_id')
      .eq('user_id', req.userId!);

    if (memError) {
      return res.status(500).json({ error: 'Failed to fetch repos' });
    }

    const repoIds = (memberships || []).map((m: any) => m.repo_id);
    if (repoIds.length === 0) {
      return res.json({ repos: [] });
    }

    const { data: repos, error: repoError } = await supabase
      .from('repos')
      .select('*')
      .in('id', repoIds)
      .order('created_at', { ascending: false });

    if (repoError) {
      return res.status(500).json({ error: 'Failed to fetch repos' });
    }

    // Fetch latest scan for each repo
    const reposWithScans = await Promise.all(
      (repos || []).map(async (repo: any) => {
        const { data: latestScan } = await supabase
          .from('scans')
          .select('id, status, score, metrics, created_at, completed_at')
          .eq('repo_id', repo.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        return { ...repo, latest_scan: latestScan || null };
      })
    );

    res.json({ repos: reposWithScans });
  } catch (err) {
    logger.error('GET /repos error:', err);
    res.status(500).json({ error: 'Failed to fetch repos' });
  }
});

// ─── POST /repos/:id/webhook — Enable webhook monitoring ───
router.post('/:id/webhook', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Verify user is a member
    const { data: membership } = await supabase
      .from('repo_members')
      .select('role')
      .eq('repo_id', id)
      .eq('user_id', req.userId!)
      .single();

    if (!membership) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Get repo details
    const { data: repo } = await supabase
      .from('repos')
      .select('owner, name')
      .eq('id', id)
      .single();

    if (!repo) {
      return res.status(404).json({ error: 'Repository not found' });
    }

    // ── Get the user's own GitHub token from their profile ──
    // Each user logs in with their own GitHub account, so we use THEIR
    // OAuth token. This allows webhook creation on repos from multiple
    // different GitHub accounts. Falls back to the server-level token.
    const { data: profile } = await supabase
      .from('profiles')
      .select('github_token')
      .eq('id', req.userId!)
      .single();

    const githubToken = profile?.github_token || process.env.GITHUB_TOKEN;
    const webhookSecret = process.env.WEBHOOK_SECRET;
    const apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:4000';

    if (!githubToken) {
      return res.status(500).json({
        error: 'No GitHub token available',
        hint: 'Sign out and sign back in with GitHub to refresh your token, or configure GITHUB_TOKEN in the server .env.',
      });
    }

    const webhookUrl = `${apiBaseUrl}/webhooks/github`;


    const ghRes = await fetch(`https://api.github.com/repos/${repo.owner}/${repo.name}/hooks`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'web',
        active: true,
        events: ['push', 'pull_request'],
        config: {
          url: webhookUrl,
          content_type: 'json',
          secret: webhookSecret,
          insecure_ssl: '0',
        },
      }),
    });

    if (!ghRes.ok) {
      const errBody = await ghRes.text();
      let parsedErr: any = {};
      try { parsedErr = JSON.parse(errBody); } catch { /* ignore */ }

      // Handle "422 Webhook Already Exists" by fetching the existing ID
      if (ghRes.status === 422 && parsedErr.errors?.[0]?.message === 'Hook already exists on this repository') {
        const hooksRes = await fetch(`https://api.github.com/repos/${repo.owner}/${repo.name}/hooks`, {
          headers: { Authorization: `Bearer ${githubToken}`, Accept: 'application/vnd.github+json' }
        });
        if (hooksRes.ok) {
          const hooks = await hooksRes.json() as any[];
          const existingHook = hooks.find(h => h.config.url === webhookUrl);
          if (existingHook) {
            await supabase.from('repos').update({ webhook_id: existingHook.id }).eq('id', id);
            return res.json({ message: 'Webhook was already enabled', webhook_id: existingHook.id, recovered: true });
          }
        }
      }

      logger.error('GitHub webhook creation failed:', errBody);

      // Return a user-friendly error explaining what went wrong
      let reason = parsedErr.message || 'Unknown error';
      let hint = '';

      if (ghRes.status === 401) {
        hint = 'Your GITHUB_TOKEN is invalid or expired. Regenerate it at github.com/settings/tokens.';
      } else if (ghRes.status === 403) {
        hint = 'Your GITHUB_TOKEN lacks the required "admin:repo_hook" permission. Create a new token with that scope.';
      } else if (ghRes.status === 404) {
        hint = 'Repository not found or your token does not have access to it.';
      } else if (ghRes.status === 422) {
        hint = 'Webhook already exists or the webhook URL is invalid. GitHub cannot reach localhost URLs — use a public URL or a tunnel like ngrok.';
      }

      return res.status(500).json({
        error: `GitHub Webhook Error: ${reason}`,
        hint,
        status: ghRes.status,
      });
    }

    const hookData = await ghRes.json() as { id: number };

    // Update repo with webhook ID
    await supabase
      .from('repos')
      .update({ webhook_id: hookData.id })
      .eq('id', id);

    res.json({ message: 'Webhook enabled', webhook_id: hookData.id });
  } catch (err) {
    logger.error('POST /repos/:id/webhook error:', err);
    res.status(500).json({ error: 'Failed to enable webhook' });
  }
});

// ─── POST /repos/:id/scans — Trigger a scan ────────────────
router.post('/:id/scans', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { target_sha } = req.body;

    // Verify membership
    const { data: membership } = await supabase
      .from('repo_members')
      .select('role')
      .eq('repo_id', id)
      .eq('user_id', req.userId!)
      .single();

    if (!membership) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Create scan
    const { data: scan, error: scanError } = await supabase
      .from('scans')
      .insert({
        repo_id: id,
        requested_by: req.userId!,
        target_sha: target_sha || null,
        status: 'queued',
      })
      .select()
      .single();

    if (scanError) {
      logger.error('Failed to create scan:', scanError);
      return res.status(500).json({ error: 'Failed to create scan' });
    }

    res.status(201).json({ scan });
  } catch (err) {
    logger.error('POST /repos/:id/scans error:', err);
    res.status(500).json({ error: 'Failed to trigger scan' });
  }
});

// ─── GET /repos/:id/reports/latest — Get latest report ─────
router.get('/:id/reports/latest', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Verify membership
    const { data: membership } = await supabase
      .from('repo_members')
      .select('role')
      .eq('repo_id', id)
      .eq('user_id', req.userId!)
      .single();

    if (!membership) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const { data: scan, error } = await supabase
      .from('scans')
      .select('*')
      .eq('repo_id', id)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !scan) {
      return res.status(404).json({ error: 'No completed scans found' });
    }

    res.json({ scan });
  } catch (err) {
    logger.error('GET /repos/:id/reports/latest error:', err);
    res.status(500).json({ error: 'Failed to fetch report' });
  }
});

// ─── DELETE /repos/:id — Delete repository ─────────────────
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Verify user is owner or admin
    const { data: membership } = await supabase
      .from('repo_members')
      .select('role')
      .eq('repo_id', id)
      .eq('user_id', req.userId!)
      .single();

    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized to delete this repository' });
    }

    // Since Supabase might not have ON DELETE CASCADE configured, 
    // we explicitly delete child records first to avoid foreign key violations.

    // 1. Delete all webhook events
    await supabase.from('webhook_events').delete().eq('repo_id', id);

    // 2. Delete all scans and their reports
    await supabase.from('scans').delete().eq('repo_id', id);

    // 3. Delete all memberships
    await supabase.from('repo_members').delete().eq('repo_id', id);

    // 4. Delete the repository itself
    const { error: repoError } = await supabase
      .from('repos')
      .delete()
      .eq('id', id);

    if (repoError) throw repoError;

    res.json({ message: 'Repository deleted successfully' });
  } catch (err) {
    logger.error('DELETE /repos/:id error:', err);
    res.status(500).json({ error: 'Failed to delete repository' });
  }
});

export { router as repoRoutes };
