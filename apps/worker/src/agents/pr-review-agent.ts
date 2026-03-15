import type { Finding } from '@repo-guardian/shared';
import { logger } from '../utils/logger';

/**
 * Agent 6 — PR Review Agent
 * Purpose: Review pull requests automatically.
 * Analyzes PR diffs for security risks, code smells, and improvement suggestions.
 */
export class PRReviewAgent {
  async reviewPR(diff: string, prTitle: string, prBody: string): Promise<Finding[]> {
    const findings: Finding[] = [];

    try {
      // Parse diff and analyze changes
      const changedFiles = this.parseDiff(diff);

      for (const file of changedFiles) {
        // Check for security risks in PR changes
        findings.push(...this.checkSecurityRisks(file));

        // Check for code smells
        findings.push(...this.checkCodeSmells(file));

        // Check for large file changes
        if (file.additions > 500) {
          findings.push({
            category: 'code_quality',
            severity: 'info',
            title: 'Large File Change',
            description: `File ${file.path} has ${file.additions} additions. Large changes are harder to review.`,
            file_path: file.path,
            tool: 'pr-review-agent',
            recommendation: 'Consider breaking large changes into smaller, focused PRs.',
          });
        }
      }
    } catch (err) {
      logger.warn('PR review analysis error:', err);
    }

    return findings;
  }

  private parseDiff(diff: string): Array<{
    path: string;
    additions: number;
    deletions: number;
    addedLines: Array<{ line: number; content: string }>;
  }> {
    const files: Array<{
      path: string;
      additions: number;
      deletions: number;
      addedLines: Array<{ line: number; content: string }>;
    }> = [];

    const fileSections = diff.split(/^diff --git/m);
    for (const section of fileSections) {
      if (!section.trim()) continue;

      const pathMatch = section.match(/b\/(.+?)(?:\n|$)/);
      if (!pathMatch) continue;

      const addedLines: Array<{ line: number; content: string }> = [];
      let additions = 0;
      let deletions = 0;
      let lineNum = 0;

      const lines = section.split('\n');
      for (const line of lines) {
        const hunkMatch = line.match(/^@@.*\+(\d+)/);
        if (hunkMatch) {
          lineNum = parseInt(hunkMatch[1], 10);
          continue;
        }

        if (line.startsWith('+') && !line.startsWith('+++')) {
          additions++;
          addedLines.push({ line: lineNum, content: line.substring(1) });
          lineNum++;
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          deletions++;
        } else {
          lineNum++;
        }
      }

      files.push({
        path: pathMatch[1],
        additions,
        deletions,
        addedLines,
      });
    }

    return files;
  }

  private checkSecurityRisks(file: any): Finding[] {
    const findings: Finding[] = [];
    const securityPatterns = [
      { regex: /eval\s*\(/, title: 'eval() in PR Changes', severity: 'high' as const },
      { regex: /innerHTML\s*=/, title: 'innerHTML Assignment in PR', severity: 'medium' as const },
      { regex: /(?:password|secret|api_key)\s*[:=]\s*["']/, title: 'Hardcoded Secret in PR', severity: 'critical' as const },
      { regex: /dangerouslySetInnerHTML/, title: 'dangerouslySetInnerHTML Usage', severity: 'medium' as const },
    ];

    for (const added of file.addedLines) {
      for (const pattern of securityPatterns) {
        if (pattern.regex.test(added.content)) {
          findings.push({
            category: 'security',
            severity: pattern.severity,
            title: pattern.title,
            description: `Security risk detected in PR change at line ${added.line}`,
            file_path: file.path,
            start_line: added.line,
            end_line: added.line,
            tool: 'pr-review-agent',
            recommendation: 'Review this change for potential security implications.',
          });
        }
      }
    }

    return findings;
  }

  private checkCodeSmells(file: any): Finding[] {
    const findings: Finding[] = [];

    for (const added of file.addedLines) {
      // Very long lines
      if (added.content.length > 200) {
        findings.push({
          category: 'code_quality',
          severity: 'info',
          title: 'Long Line',
          description: `Line ${added.line} has ${added.content.length} characters. Consider breaking it up.`,
          file_path: file.path,
          start_line: added.line,
          end_line: added.line,
          tool: 'pr-review-agent',
          recommendation: 'Keep lines under 120 characters for readability.',
        });
      }
    }

    return findings;
  }
}
