import fs from 'fs';
import path from 'path';
import type { Finding } from '@repo-guardian/shared';
import { IGNORED_DIRS } from '@repo-guardian/shared';
import { logger } from '../utils/logger';

/**
 * Agent 4 — Bug Detection Agent
 * Purpose: Detect potential logical bugs and risky patterns.
 * Uses static heuristics and pattern matching.
 */
export class BugDetectionAgent {
  private readonly patterns: Array<{
    regex: RegExp;
    title: string;
    severity: Finding['severity'];
    description: string;
    recommendation: string;
    fix: (line: string) => string;
    extensions: string[];
  }> = [
    {
      regex: /==\s*(null|undefined)\b/g,
      title: 'Loose Null Comparison',
      severity: 'low',
      description: 'Using == instead of === for null/undefined comparison causes unexpected type coercion.',
      recommendation: 'Use strict equality (=== or !==) for null/undefined checks.',
      fix: (line) => line.trim().replace(/==(\s*(?:null|undefined))/, '===$1'),
      extensions: ['.js', '.ts', '.jsx', '.tsx'],
    },
    {
      regex: /catch\s*\(\s*\w*\s*\)\s*\{\s*\}/g,
      title: 'Empty Catch Block',
      severity: 'medium',
      description: 'Empty catch block silently swallows errors, making debugging very difficult.',
      recommendation: 'Log the error or rethrow with context.',
      fix: (_line) => `} catch (err) { console.error('Unexpected error:', err); }`,
      extensions: ['.js', '.ts', '.jsx', '.tsx', '.java', '.go'],
    },
    {
      regex: /(?:^|\s)var\s+/g,
      title: 'Use of var Declaration',
      severity: 'low',
      description: 'var has function scope and hoisting issues. Prefer let or const.',
      recommendation: 'Replace var with let or const.',
      fix: (line) => line.trim().replace(/\bvar\b/, 'const'),
      extensions: ['.js', '.jsx'],
    },
    {
      regex: /setTimeout\s*\(\s*function|setInterval\s*\(\s*function/g,
      title: 'Timer with Function Expression',
      severity: 'info',
      description: 'Using function expressions in timers can lead to unexpected this binding.',
      recommendation: 'Use arrow functions in setTimeout/setInterval callbacks.',
      fix: (line) => line.trim().replace(/function\s*\(/, '() => {').replace(/\}\)/, '}),'),
      extensions: ['.js', '.ts', '.jsx', '.tsx'],
    },
    {
      regex: /\.forEach\(.*\.push\(/g,
      title: 'forEach with push Pattern',
      severity: 'info',
      description: 'Using forEach with push can be replaced with map for cleaner, functional code.',
      recommendation: 'Use Array.map() instead of forEach+push.',
      fix: (_line) => `const result = items.map(item => transform(item));`,
      extensions: ['.js', '.ts', '.jsx', '.tsx'],
    },
    {
      regex: /addEventListener\s*\(/g,
      title: 'Event Listener Without Cleanup',
      severity: 'info',
      description: 'Event listeners must be removed to prevent memory leaks.',
      recommendation: 'Add a corresponding removeEventListener call.',
      fix: (_line) => `// In cleanup: element.removeEventListener('event', handler);`,
      extensions: ['.js', '.ts', '.jsx', '.tsx'],
    },
    {
      regex: /`.*\$\{.*\}.*`.*(?:query|exec|execute|sql)/gi,
      title: 'Potential SQL Injection',
      severity: 'high',
      description: 'Template literals in SQL queries are vulnerable to SQL injection.',
      recommendation: 'Use parameterized queries or prepared statements.',
      fix: (_line) => `db.query('SELECT * FROM table WHERE id = $1', [userId])`,
      extensions: ['.js', '.ts', '.jsx', '.tsx', '.py'],
    },
    {
      regex: /(?:password|secret|api_key|apikey|token)\s*[:=]\s*["'][^"']{8,}["']/gi,
      title: 'Potential Hardcoded Credential',
      severity: 'high',
      description: 'Hardcoded credentials in source code pose a critical security risk.',
      recommendation: 'Use environment variables or a secrets manager.',
      fix: (_line) => `const secret = process.env.SECRET_KEY; // load from env`,
      extensions: ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.go', '.rb', '.env'],
    },
  ];

  async run(repoDir: string): Promise<Finding[]> {
    const findings: Finding[] = [];

    try {
      this.walkFiles(repoDir, (filePath: string) => {
        const ext = path.extname(filePath).toLowerCase();
        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        const relativePath = path.relative(repoDir, filePath);

        for (const pattern of this.patterns) {
          if (!pattern.extensions.includes(ext)) continue;

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
            if (regex.test(line)) {
              findings.push({
                category: 'bug',
                severity: pattern.severity,
                title: pattern.title,
                description: pattern.description,
                file_path: relativePath,
                start_line: i + 1,
                end_line: i + 1,
                tool: 'heuristic',
                code_snippet: line.trim(),
                recommendation: `${pattern.recommendation}\n❌ Bad:  ${line.trim()}\n✅ Fix:  ${pattern.fix(line)}`,
              });
            }
          }
        }
      });
    } catch (err) {
      logger.warn('Bug detection analysis warning:', err);
    }

    return findings.slice(0, 100);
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
}
