import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { WORKER_POLL_INTERVAL_MS } from '@repo-guardian/shared';
import { logger } from './utils/logger';
import { processScan } from './pipeline';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  logger.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});

let isProcessing = false;

async function pollForScans(): Promise<void> {
  if (isProcessing) return;

  try {
    // Pick the oldest queued scan
    const { data: scans, error } = await supabase
      .from('scans')
      .select('*, repos(*)')
      .eq('status', 'queued')
      .order('created_at', { ascending: true })
      .limit(1);

    if (error) {
      logger.error('Poll error:', error);
      return;
    }

    if (!scans || scans.length === 0) return;

    const scan = scans[0];
    isProcessing = true;

    logger.info(`📋 Processing scan ${scan.id} for repo ${scan.repos?.full_name || scan.repo_id}`);

    // Lock: mark as running
    await supabase
      .from('scans')
      .update({ status: 'running', started_at: new Date().toISOString() })
      .eq('id', scan.id);

    try {
      await processScan(supabase, scan);
    } catch (err: any) {
      logger.error(`Scan ${scan.id} failed:`, err);
      await supabase
        .from('scans')
        .update({
          status: 'failed',
          error_message: err.message || 'Unknown error',
          completed_at: new Date().toISOString(),
        })
        .eq('id', scan.id);
    }
  } catch (err) {
    logger.error('Worker poll error:', err);
  } finally {
    isProcessing = false;
  }
}

// ─── Main Loop ──────────────────────────────────────────────
async function main(): Promise<void> {
  logger.info('🛡️  REPO-GUARDIAN Worker starting...');
  logger.info(`Poll interval: ${WORKER_POLL_INTERVAL_MS}ms`);

  // Poll loop
  setInterval(pollForScans, WORKER_POLL_INTERVAL_MS);

  // Initial poll
  pollForScans();

  // Graceful shutdown
  process.on('SIGTERM', () => {
    logger.info('Worker shutting down...');
    process.exit(0);
  });

  process.on('SIGINT', () => {
    logger.info('Worker interrupted...');
    process.exit(0);
  });
}

main().catch((err) => {
  logger.error('Worker fatal error:', err);
  process.exit(1);
});
