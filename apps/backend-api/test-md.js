require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

function generateMarkdownReport(repo, report) {
  const lines = [];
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
  
  if (!report.metrics) {
      lines.push('| Error | Metrics object is missing! |');
  } else {
    lines.push(`| Total Findings | ${report.metrics.total_findings} |`);
    lines.push(`| Critical | ${report.metrics.critical_count} |`);
    lines.push(`| High | ${report.metrics.high_count} |`);
    lines.push(`| Medium | ${report.metrics.medium_count} |`);
    lines.push(`| Low | ${report.metrics.low_count} |`);
    lines.push(`| Security Issues | ${report.metrics.security_issues} |`);
    lines.push(`| Code Smells | ${report.metrics.code_smells} |`);
    lines.push(`| Bug Risks | ${report.metrics.bug_risks} |`);
    lines.push(`| Doc Coverage | ${report.metrics.documentation_coverage}% |`);
  }
  lines.push('');

  // AI Insights
  if (report.ai_insights) {
    lines.push('## 🤖 AI Insights');
    lines.push('');
    lines.push(`### Executive Summary`);
    lines.push(report.ai_insights.executive_summary);
    lines.push('');

    if (report.ai_insights.top_risks && report.ai_insights.top_risks.length > 0) {
      lines.push('### ⚠️ Top Risks');
      report.ai_insights.top_risks.forEach(risk => lines.push(`- ${risk}`));
      lines.push('');
    }

    if (report.ai_insights.recommendations && report.ai_insights.recommendations.length > 0) {
      lines.push('### 💡 Recommendations');
      report.ai_insights.recommendations.forEach(rec => lines.push(`- ${rec}`));
      lines.push('');
    }
  }

  // Findings
  if (report.findings && report.findings.length > 0) {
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

async function test() {
  const { data: scans, error } = await supabase
    .from('scans')
    .select('*, repos(*)')
    .eq('status', 'completed')
    .not('report_json', 'is', null)
    .limit(1);

  if (error || !scans.length) {
    console.error('Fetch error:', error);
    return;
  }

  const scan = scans[0];
  const rawReport = scan.report_json;
  const reportData = rawReport.report ? rawReport.report : rawReport;

  const md = generateMarkdownReport(scan.repos, reportData);
  fs.writeFileSync('C:/tmp/test-output.md', md, 'utf8');
  console.log('Wrote markdown to C:/tmp/test-output.md');
}

test();
