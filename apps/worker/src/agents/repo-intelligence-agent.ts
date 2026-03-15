import type { Finding, ScanMetrics, AIInsights, FindingSeverity } from '@repo-guardian/shared';
import { SEVERITY_WEIGHTS, HEALTH_SCORE_WEIGHTS } from '@repo-guardian/shared';
import { logger } from '../utils/logger';
import Groq from 'groq-sdk';

/**
 * Agent 7 — Repo Intelligence Agent
 * Purpose: Aggregate all findings and generate insights.
 * Computes health score and generates AI-powered recommendations via Groq API.
 */
export class RepoIntelligenceAgent {

  computeMetrics(findings: Finding[], docsCoverage: number): ScanMetrics {
    const metrics: ScanMetrics = {
      total_findings: findings.length,
      critical_count: 0,
      high_count: 0,
      medium_count: 0,
      low_count: 0,
      info_count: 0,
      security_issues: 0,
      code_smells: 0,
      bug_risks: 0,
      dependency_vulnerabilities: 0,
      documentation_coverage: docsCoverage,
      infrastructure_issues: 0,
    };

    for (const finding of findings) {
      // Severity counts
      switch (finding.severity) {
        case 'critical': metrics.critical_count++; break;
        case 'high': metrics.high_count++; break;
        case 'medium': metrics.medium_count++; break;
        case 'low': metrics.low_count++; break;
        case 'info': metrics.info_count++; break;
      }

      // Category counts
      switch (finding.category) {
        case 'security': metrics.security_issues++; break;
        case 'code_quality': metrics.code_smells++; break;
        case 'bug': metrics.bug_risks++; break;
        case 'dependency': metrics.dependency_vulnerabilities++; break;
        case 'infrastructure': metrics.infrastructure_issues++; break;
      }
    }

    return metrics;
  }

  computeHealthScore(metrics: ScanMetrics): number {
    // We use a progressive/exponential decay model.
    // Instead of linearly subtracting points (where 4 criticals = 0 score),
    // each issue applies a percentage penalty to the remaining score.
    const criticalPenalty = 0.85; // 15% drop per critical
    const highPenalty = 0.90;     // 10% drop per high
    const mediumPenalty = 0.95;   // 5% drop per medium
    const lowPenalty = 0.98;      // 2% drop per low
    const infoPenalty = 0.99;     // 1% drop per info

    let score = 100;

    // Apply penalties multiplicatively
    score *= Math.pow(criticalPenalty, metrics.critical_count);
    score *= Math.pow(highPenalty, metrics.high_count);
    score *= Math.pow(mediumPenalty, metrics.medium_count);
    score *= Math.pow(lowPenalty, metrics.low_count);
    score *= Math.pow(infoPenalty, metrics.info_count);

    // Apply documentation coverage as a flat 5 point bonus if >= 80%,
    // or as a multiplier if extremely poor.
    if (metrics.documentation_coverage >= 80) {
      score += 5; 
    } else if (metrics.documentation_coverage < 20) {
      score *= 0.90; // 10% penalty for near-zero docs
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  async generateAIInsights(
    repoName: string,
    metrics: ScanMetrics,
    healthScore: number,
    topFindings: Finding[]
  ): Promise<AIInsights | null> {
    const groqApiKey = process.env.GROK_API_KEY;
    if (!groqApiKey) {
      logger.warn('GROK_API_KEY not set — skipping AI insights');
      return this.generateBasicInsights(repoName, metrics, healthScore, topFindings);
    }

    try {
      const groq = new Groq({ apiKey: groqApiKey });

      const findingsSummary = topFindings.map(f =>
        `[${f.severity.toUpperCase()}] ${f.category}: ${f.title} - ${f.description}${f.file_path ? ` (${f.file_path})` : ''}`
      ).join('\n');

      const prompt = `You are a senior software engineer reviewing a repository health scan for "${repoName}".

Health Score: ${healthScore}/100

Metrics:
- Total Findings: ${metrics.total_findings}
- Critical: ${metrics.critical_count}
- High: ${metrics.high_count}
- Medium: ${metrics.medium_count}
- Security Issues: ${metrics.security_issues}
- Code Smells: ${metrics.code_smells}
- Bug Risks: ${metrics.bug_risks}
- Documentation Coverage: ${metrics.documentation_coverage}%

Top Findings:
${findingsSummary}

Provide a JSON response with:
1. "executive_summary": A concise 2-3 sentence summary of the repository health.
2. "top_risks": Array of 3-5 top risks as short strings.
3. "recommendations": Array of 3-5 actionable improvement recommendations.
4. "code_improvement_suggestions": Array of 2-3 specific code improvement suggestions.

Respond ONLY with valid JSON, no markdown.`;

      const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: 'llama-3.3-70b-versatile',
        temperature: 0.3,
        max_tokens: 1024,
      });

      const content = completion.choices[0]?.message?.content || '';

      // Parse JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const insights = JSON.parse(jsonMatch[0]) as AIInsights;
        return insights;
      }

      return this.generateBasicInsights(repoName, metrics, healthScore, topFindings);
    } catch (err) {
      logger.warn('AI insights generation failed:', err);
      return this.generateBasicInsights(repoName, metrics, healthScore, topFindings);
    }
  }

  private generateBasicInsights(
    repoName: string,
    metrics: ScanMetrics,
    healthScore: number,
    topFindings: Finding[]
  ): AIInsights {
    const status = healthScore >= 80 ? 'good' : healthScore >= 50 ? 'fair' : 'poor';

    const topRisks: string[] = [];
    if (metrics.critical_count > 0) topRisks.push(`${metrics.critical_count} critical severity issues require immediate attention`);
    if (metrics.security_issues > 0) topRisks.push(`${metrics.security_issues} security vulnerabilities detected`);
    if (metrics.bug_risks > 0) topRisks.push(`${metrics.bug_risks} potential bug risks identified`);
    if (metrics.documentation_coverage < 50) topRisks.push(`Low documentation coverage (${metrics.documentation_coverage}%)`);
    if (metrics.code_smells > 10) topRisks.push(`${metrics.code_smells} code quality issues affect maintainability`);

    const recommendations: string[] = [];
    if (metrics.critical_count > 0) recommendations.push('Prioritize fixing critical severity issues immediately');
    if (metrics.security_issues > 0) recommendations.push('Address security vulnerabilities and rotate any exposed credentials');
    if (metrics.documentation_coverage < 80) recommendations.push('Improve documentation coverage with README, CONTRIBUTING, and SECURITY files');
    if (metrics.code_smells > 5) recommendations.push('Refactor code to reduce code smells and improve maintainability');
    if (metrics.bug_risks > 0) recommendations.push('Review and fix potential bug risks to improve code reliability');

    return {
      executive_summary: `Repository "${repoName}" has a health score of ${healthScore}/100, indicating ${status} overall health. ${metrics.total_findings} findings were detected across security, code quality, and documentation categories.`,
      top_risks: topRisks.length > 0 ? topRisks : ['No critical risks identified'],
      recommendations: recommendations.length > 0 ? recommendations : ['Continue maintaining current quality standards'],
    };
  }
}
