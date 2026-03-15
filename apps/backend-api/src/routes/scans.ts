import { Router, Response } from 'express';
import { supabase } from '../utils/supabase';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';
import type { ScanReport } from '@repo-guardian/shared';

const router = Router();

// ─── GET /scans — List all scans for user's repos ─────────────
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    // 1. Get repos user is a member of
    const { data: memberships } = await supabase
      .from('repo_members')
      .select('repo_id')
      .eq('user_id', req.userId!);

    const repoIds = (memberships || []).map((m: any) => m.repo_id);
    if (repoIds.length === 0) {
      return res.json({ scans: [] });
    }

    // 2. Fetch scans for those repos, joined with repo info
    const { data: scans, error } = await supabase
      .from('scans')
      .select('*, repos(name, owner, full_name)')
      .in('repo_id', repoIds)
      .order('created_at', { ascending: false })
      .limit(50); // limit to recent 50 for performance

    if (error) throw error;

    res.json({ scans: scans || [] });
  } catch (err) {
    logger.error('GET /scans error:', err);
    res.status(500).json({ error: 'Failed to fetch scan history' });
  }
});

// ─── GET /scans/:id/download — Download report ─────────────
router.get('/:id/download', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const format = (req.query.format as string) || 'json';

    const { data: scan, error } = await supabase
      .from('scans')
      .select('*, repos(*)')
      .eq('id', id)
      .single();

    if (error || !scan) {
      return res.status(404).json({ error: 'Scan not found' });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from('repo_members')
      .select('role')
      .eq('repo_id', scan.repo_id)
      .eq('user_id', req.userId!)
      .single();

    if (!membership) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    if (scan.status !== 'completed' || !scan.report_json) {
      return res.status(400).json({ error: 'Report not available' });
    }

    // The worker wraps the report data inside a 'report' key
    const rawReport = scan.report_json as any;
    const reportData = rawReport.report ? (rawReport.report as ScanReport) : (rawReport as ScanReport);

    if (format === 'md') {
      const markdown = generateMarkdownReport(scan.repos, reportData);
      res.setHeader('Content-Type', 'text/markdown');
      res.setHeader('Content-Disposition', `attachment; filename="repo-guardian-report-${id}.md"`);
      return res.send(markdown);
    }

    // Default: JSON
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="repo-guardian-report-${id}.json"`);
    return res.json(reportData);
  } catch (err) {
    logger.error('GET /scans/:id/download error:', err);
    res.status(500).json({ error: 'Failed to download report' });
  }
});

function generateMarkdownReport(repo: any, report: ScanReport): string {
  const lines: string[] = [];
  lines.push(`# 🛡️ REPO-GUARDIAN Health Report`);
  lines.push('');
  lines.push(`**Repository:** ${repo?.full_name || 'Unknown'}`);
  lines.push(`**Health Score:** ${report.health_score}/100`);
  lines.push(`**Scanned at:** ${report.scanned_at}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  // Metrics
  lines.push('## 📊 Metrics');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Total Findings | ${report.metrics.total_findings} |`);
  lines.push(`| Critical | ${report.metrics.critical_count} |`);
  lines.push(`| High | ${report.metrics.high_count} |`);
  lines.push(`| Medium | ${report.metrics.medium_count} |`);
  lines.push(`| Low | ${report.metrics.low_count} |`);
  lines.push(`| Security Issues | ${report.metrics.security_issues} |`);
  lines.push(`| Code Smells | ${report.metrics.code_smells} |`);
  lines.push(`| Bug Risks | ${report.metrics.bug_risks} |`);
  lines.push(`| Doc Coverage | ${report.metrics.documentation_coverage}% |`);
  lines.push('');

  // AI Insights
  if (report.ai_insights) {
    lines.push('## 🤖 AI Insights');
    lines.push('');
    lines.push(`### Executive Summary`);
    lines.push(report.ai_insights.executive_summary);
    lines.push('');

    if (report.ai_insights.top_risks.length > 0) {
      lines.push('### ⚠️ Top Risks');
      report.ai_insights.top_risks.forEach((risk) => lines.push(`- ${risk}`));
      lines.push('');
    }

    if (report.ai_insights.recommendations.length > 0) {
      lines.push('### 💡 Recommendations');
      report.ai_insights.recommendations.forEach((rec) => lines.push(`- ${rec}`));
      lines.push('');
    }
  }

  // Findings
  if (report.findings.length > 0) {
    lines.push('## 🔍 Findings');
    lines.push('');
    report.findings.forEach((f, i) => {
      lines.push(`### ${i + 1}. [${f.severity.toUpperCase()}] ${f.title}`);
      lines.push(`- **Category:** ${f.category}`);
      lines.push(`- **Tool:** ${f.tool}`);
      if (f.file_path) lines.push(`- **File:** \`${f.file_path}\`${f.start_line ? `:${f.start_line}` : ''}`);
      lines.push(`- **Description:** ${f.description}`);
      if (f.recommendation) lines.push(`- **Recommendation:** ${f.recommendation}`);
      lines.push('');
    });
  }

  return lines.join('\n');
}

// ─── DELETE /scans/:id — Delete a specific scan/report ─────
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Fetch the scan to get repo_id
    const { data: scan, error: fetchError } = await supabase
      .from('scans')
      .select('repo_id')
      .eq('id', id)
      .single();

    if (fetchError || !scan) {
      return res.status(404).json({ error: 'Scan not found' });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from('repo_members')
      .select('role')
      .eq('repo_id', scan.repo_id)
      .eq('user_id', req.userId!)
      .single();

    if (!membership) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Delete the scan
    const { error: deleteError } = await supabase
      .from('scans')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    res.json({ message: 'Scan deleted successfully' });
  } catch (err) {
    logger.error('DELETE /scans/:id error:', err);
    res.status(500).json({ error: 'Failed to delete scan' });
  }
});

export { router as scanRoutes };
