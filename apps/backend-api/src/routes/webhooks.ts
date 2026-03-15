import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { supabase } from '../utils/supabase';
import { logger } from '../utils/logger';

const router = Router();

// ─── POST /webhooks/github — Handle GitHub webhook ─────────
router.post('/github', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['x-hub-signature-256'] as string;
    const event = req.headers['x-github-event'] as string;
    const deliveryId = req.headers['x-github-delivery'] as string;

    if (!signature || !event || !deliveryId) {
      return res.status(400).json({ error: 'Missing GitHub webhook headers' });
    }

    // Verify signature
    const secret = process.env.WEBHOOK_SECRET;
    if (!secret) {
      logger.error('WEBHOOK_SECRET not configured');
      return res.status(500).json({ error: 'Webhook secret not configured' });
    }

    const body = req.body as Buffer;
    const expectedSig = 'sha256=' + crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
      logger.warn('Invalid webhook signature');
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const payload = JSON.parse(body.toString());

    // Determine repo
    const repoFullName = payload.repository?.full_name;
    if (!repoFullName) {
      return res.status(400).json({ error: 'Missing repository info' });
    }

    const [owner, name] = repoFullName.split('/');

    // Find repo in database
    const { data: repo, error: repoError } = await supabase
      .from('repos')
      .select('id')
      .eq('owner', owner)
      .eq('name', name)
      .single();

    if (repoError || !repo) {
      logger.warn(`Webhook received for untracked repo: ${repoFullName}`);
      return res.status(200).json({ message: 'Repo not tracked' });
    }

    // Store webhook event
    await supabase.from('webhook_events').insert({
      repo_id: repo.id,
      delivery_id: deliveryId,
      event_type: event,
      payload,
    });

    // Process event
    if (event === 'push') {
      const commitSha = payload.after;
      await supabase
        .from('repos')
        .update({
          updated: true,
          latest_sha: commitSha,
        })
        .eq('id', repo.id);

      // Auto-queue scan
      const { data: members } = await supabase
        .from('repo_members')
        .select('user_id')
        .eq('repo_id', repo.id)
        .eq('role', 'owner')
        .limit(1);

      if (members && members.length > 0) {
        await supabase.from('scans').insert({
          repo_id: repo.id,
          requested_by: members[0].user_id,
          target_sha: commitSha,
          status: 'queued',
        });
        logger.info(`Auto-queued scan for ${repoFullName} at ${commitSha}`);
      }
    }

    if (event === 'pull_request') {
      const prNumber = payload.number;
      const prAction = payload.action;
      logger.info(`PR #${prNumber} ${prAction} on ${repoFullName}`);

      if (['opened', 'synchronize', 'reopened'].includes(prAction)) {
        const headSha = payload.pull_request?.head?.sha;
        await supabase
          .from('repos')
          .update({
            updated: true,
            latest_sha: headSha,
          })
          .eq('id', repo.id);
      }
    }

    res.status(200).json({ message: 'Webhook processed' });
  } catch (err) {
    logger.error('Webhook processing error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

export { router as webhookRoutes };
