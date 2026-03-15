import { SupabaseClient } from '@supabase/supabase-js';
import { SCAN_TIMEOUT_MS } from '@repo-guardian/shared';
import type { ScanReport, Finding, ScanMetrics } from '@repo-guardian/shared';
import { logger } from './utils/logger';
import { downloadRepo, cleanupTempDir } from './utils/downloader';
import { SecurityAgent } from './agents/security-agent';
import { CodeQualityAgent } from './agents/code-quality-agent';
import { BugDetectionAgent } from './agents/bug-detection-agent';
import { DocumentationAgent } from './agents/documentation-agent';
import { RepoIntelligenceAgent } from './agents/repo-intelligence-agent';

export async function processScan(supabase: SupabaseClient, scan: any): Promise<void> {
  const startTime = Date.now();
  let repoDir = '';

  // Timeout protection
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Scan timeout exceeded')), SCAN_TIMEOUT_MS)
  );

  try {
    const result = await Promise.race([
      runScanPipeline(supabase, scan),
      timeoutPromise,
    ]);

    // Save completed result
    const report = result as ScanReport;
    const duration = Date.now() - startTime;
    report.scan_duration_ms = duration;

    await supabase
      .from('scans')
      .update({
        status: 'completed',
        report_json: report,
        score: report.health_score,
        metrics: report.metrics,
        completed_at: new Date().toISOString(),
      })
      .eq('id', scan.id);

    // Update repo state
    await supabase
      .from('repos')
      .update({
        updated: false,
        last_scanned_sha: scan.target_sha || scan.repos?.latest_sha,
        last_scan_at: new Date().toISOString(),
        latest_scan_id: scan.id,
      })
      .eq('id', scan.repo_id);

    logger.info(`✅ Scan ${scan.id} completed in ${duration}ms — Score: ${report.health_score}/100`);
  } catch (err: any) {
    if (err.message === 'Scan timeout exceeded') {
      await supabase
        .from('scans')
        .update({
          status: 'timeout',
          error_message: 'Scan exceeded maximum allowed time',
          completed_at: new Date().toISOString(),
        })
        .eq('id', scan.id);
      logger.warn(`⏰ Scan ${scan.id} timed out`);
    }
    throw err;
  }
}

async function runScanPipeline(supabase: SupabaseClient, scan: any): Promise<ScanReport> {
  const repo = scan.repos;
  const owner = repo.owner;
  const name = repo.name;
  const ref = scan.target_sha || repo.default_branch || 'main';

  logger.info(`📥 Downloading ${owner}/${name}@${ref}`);
  const repoDir = await downloadRepo(owner, name, ref);

  try {
    const allFindings: Finding[] = [];

    // ─── Agent 2: Security Agent ──────────────────────
    logger.info('🔒 Running Security Agent...');
    const securityAgent = new SecurityAgent();
    const securityFindings = await securityAgent.run(repoDir);
    allFindings.push(...securityFindings);
    logger.info(`   Found ${securityFindings.length} security findings`);

    // ─── Agent 3: Code Quality Agent ──────────────────
    logger.info('🧹 Running Code Quality Agent...');
    const codeQualityAgent = new CodeQualityAgent();
    const qualityFindings = await codeQualityAgent.run(repoDir);
    allFindings.push(...qualityFindings);
    logger.info(`   Found ${qualityFindings.length} code quality findings`);

    // ─── Agent 4: Bug Detection Agent ─────────────────
    logger.info('🐛 Running Bug Detection Agent...');
    const bugAgent = new BugDetectionAgent();
    const bugFindings = await bugAgent.run(repoDir);
    allFindings.push(...bugFindings);
    logger.info(`   Found ${bugFindings.length} bug risk findings`);

    // ─── Agent 5: Documentation Agent ─────────────────
    logger.info('📖 Running Documentation Agent...');
    const docAgent = new DocumentationAgent();
    const docReport = await docAgent.run(repoDir);
    // Add documentation findings
    const docFindings = docAgent.getFindings(docReport);
    allFindings.push(...docFindings);
    logger.info(`   Documentation coverage: ${docReport.coverage_percentage}%`);

    // ─── Agent 7: Repo Intelligence Agent ─────────────
    logger.info('🧠 Running Repo Intelligence Agent...');
    const intelligenceAgent = new RepoIntelligenceAgent();
    const metrics = intelligenceAgent.computeMetrics(allFindings, docReport.coverage_percentage);
    const healthScore = intelligenceAgent.computeHealthScore(metrics);
    const aiInsights = await intelligenceAgent.generateAIInsights(
      `${owner}/${name}`,
      metrics,
      healthScore,
      allFindings.slice(0, 20) // Top 20 findings for AI context
    );

    const report: ScanReport = {
      findings: allFindings,
      metrics,
      health_score: healthScore,
      ai_insights: aiInsights,
      documentation_report: docReport,
      scanned_at: new Date().toISOString(),
    };

    return report;
  } finally {
    await cleanupTempDir(repoDir);
  }
}
