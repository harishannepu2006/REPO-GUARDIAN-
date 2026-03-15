import fs from 'fs';
import path from 'path';
import type { Finding } from '@repo-guardian/shared';
import { IGNORED_DIRS } from '@repo-guardian/shared';
import { runScanner, isScannerAvailable, buildExcludeArgs } from '../utils/scanner-runner';
import { logger } from '../utils/logger';

/**
 * Agent 3 — Code Quality Agent
 * Detects maintainability issues, code smells, and insecure coding patterns.
 * Uses Semgrep (if available) + heuristic analysis.
 */
export class CodeQualityAgent {
  async run(repoDir: string): Promise<Finding[]> {
    const heuristicFindings = this.runHeuristicAnalysis(repoDir);

    if (!isScannerAvailable('semgrep')) {
      logger.warn('Semgrep not available — using heuristic analysis only');
      return heuristicFindings;
    }

    const excludeArgs = buildExcludeArgs('semgrep');
    const result = runScanner(
      `semgrep --json --config=auto ${excludeArgs} "${repoDir}"`,
      repoDir,
      180000,
    );

    const semgrepFindings = this.parseSemgrepOutput(result.stdout, 'code_quality');
    return [...semgrepFindings, ...heuristicFindings];
  }

  parseSemgrepOutput(output: string, category: Finding['category']): Finding[] {
    try {
      if (!output.trim()) return [];
      const report = JSON.parse(output);
      const results = report.results || [];

      return results.map((item: any) => ({
        category,
        severity: this.mapSemgrepSeverity(item.extra?.severity || 'WARNING'),
        title: item.check_id || 'Code Quality Issue',
        description: item.extra?.message || 'Potential code quality issue detected',
        file_path: item.path || '',
        start_line: item.start?.line || 0,
        end_line: item.end?.line || 0,
        tool: 'semgrep',
        rule_id: item.check_id || '',
        code_snippet: item.extra?.lines?.trim() || '',
        recommendation: item.extra?.fix || 'Review and address this code quality issue.',
        reference_url: item.extra?.metadata?.references?.[0] || '',
      }));
    } catch {
      logger.debug('No Semgrep findings to parse');
      return [];
    }
  }

  private runHeuristicAnalysis(repoDir: string): Finding[] {
    const findings: Finding[] = [];

    // Each pattern has a fix() function that generates a concrete recommendation
    // with the bad code and corrected version shown inline
    const patterns: Array<{
      pattern: RegExp;
      title: string;
      severity: Finding['severity'];
      desc: string;
      fix: (line: string) => string;
    }> = [
      {
        pattern: /console\.(log|debug|warn|error)\(/g,
        title: 'Console Statement',
        severity: 'info',
        desc: 'Console statement left in code. Use a structured logging framework instead.',
        fix: (line) =>
          `Remove or replace the console call:\n` +
          `❌ Bad:  ${line.trim()}\n` +
          `✅ Fix:  logger.info('your message here') // import a proper logger`,
      },
      {
        pattern: /TODO|FIXME|HACK|XXX/g,
        title: 'Unresolved TODO/FIXME Comment',
        severity: 'low',
        desc: 'Code comment indicates unfinished or problematic code.',
        fix: (line) =>
          `Resolve or remove this comment before shipping:\n` +
          `❌ Bad:  ${line.trim()}\n` +
          `✅ Fix:  Implement the missing logic or open a tracked issue`,
      },
      {
        pattern: /eval\s*\(/g,
        title: 'Use of eval()',
        severity: 'high',
        desc: 'eval() executes arbitrary code and can enable code injection attacks.',
        fix: (line) =>
          `Replace eval() with a safer alternative:\n` +
          `❌ Bad:  ${line.trim()}\n` +
          `✅ Fix:  JSON.parse(str)  // if parsing JSON\n` +
          `         new Function('return ' + expr)()  // if dynamic expression is truly needed`,
      },
      {
        pattern: /innerHTML\s*=/g,
        title: 'Direct innerHTML Assignment',
        severity: 'medium',
        desc: 'Directly assigning to innerHTML can introduce XSS vulnerabilities.',
        fix: (line) =>
          `Use textContent or sanitize your HTML:\n` +
          `❌ Bad:  ${line.trim()}\n` +
          `✅ Fix:  element.textContent = value  // for plain text\n` +
          `         element.innerHTML = DOMPurify.sanitize(html)  // for trusted HTML`,
      },
      {
        pattern: /var\s+\w/g,
        title: 'Use of var Declaration',
        severity: 'low',
        desc: 'var has function scope and hoisting issues. Prefer let or const.',
        fix: (line) => {
          const fixed = line.trim().replace(/\bvar\b/, 'const');
          return (
            `Replace var with const (or let if reassigned):\n` +
            `❌ Bad:  ${line.trim()}\n` +
            `✅ Fix:  ${fixed}`
          );
        },
      },
    ];

    try {
      this.walkFiles(repoDir, (filePath: string) => {
        const ext = path.extname(filePath).toLowerCase();
        if (!['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.go', '.rb'].includes(ext)) return;

        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        const relativePath = path.relative(repoDir, filePath);

        for (const { pattern, title, severity, desc, fix } of patterns) {
          const regex = new RegExp(pattern.source, pattern.flags);
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (regex.test(line)) {
              findings.push({
                category: 'code_quality',
                severity,
                title,
                description: desc,
                file_path: relativePath,
                start_line: i + 1,
                end_line: i + 1,
                tool: 'heuristic',
                code_snippet: line.trim(),
                recommendation: fix(line),
              });
            }
          }
        }
      });
    } catch (err) {
      logger.warn('Heuristic analysis warning:', err);
    }

    return findings.slice(0, 50);
  }

  private walkFiles(dir: string, callback: (filePath: string) => void): void {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (IGNORED_DIRS.includes(entry.name)) continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          this.walkFiles(fullPath, callback);
        } else if (entry.isFile()) {
          callback(fullPath);
        }
      }
    } catch {
      // Skip unreadable directories
    }
  }

  private mapSemgrepSeverity(severity: string): Finding['severity'] {
    switch (severity?.toUpperCase()) {
      case 'ERROR': return 'high';
      case 'WARNING': return 'medium';
      case 'INFO': return 'low';
      default: return 'info';
    }
  }
}
