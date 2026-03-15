import fs from 'fs';
import path from 'path';
import type { Finding, DocumentationReport } from '@repo-guardian/shared';
import { logger } from '../utils/logger';

/**
 * Agent 5 — Documentation Agent
 * Purpose: Analyze repository documentation quality.
 */
export class DocumentationAgent {
  private readonly requiredDocs = [
    { name: 'README', patterns: ['README.md', 'README', 'README.txt', 'README.rst', 'readme.md'] },
    { name: 'CONTRIBUTING', patterns: ['CONTRIBUTING.md', 'CONTRIBUTING', 'CONTRIBUTING.txt', 'contributing.md'] },
    { name: 'LICENSE', patterns: ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'LICENCE.md', 'license', 'license.md'] },
    { name: 'CODE_OF_CONDUCT', patterns: ['CODE_OF_CONDUCT.md', 'CODE_OF_CONDUCT', 'code_of_conduct.md'] },
    { name: 'SECURITY', patterns: ['SECURITY.md', 'SECURITY', 'security.md'] },
    { name: 'CHANGELOG', patterns: ['CHANGELOG.md', 'CHANGELOG', 'CHANGES.md', 'HISTORY.md', 'changelog.md'] },
  ];

  async run(repoDir: string): Promise<DocumentationReport> {
    const report: DocumentationReport = {
      has_readme: false,
      has_contributing: false,
      has_license: false,
      has_code_of_conduct: false,
      has_security_md: false,
      has_changelog: false,
      coverage_percentage: 0,
      missing_docs: [],
    };

    try {
      const files = fs.readdirSync(repoDir).map(f => f.toLowerCase());
      // Also check .github directory
      let githubFiles: string[] = [];
      const githubDir = path.join(repoDir, '.github');
      if (fs.existsSync(githubDir)) {
        githubFiles = fs.readdirSync(githubDir).map(f => f.toLowerCase());
      }

      const allFiles = [...files, ...githubFiles];

      for (const doc of this.requiredDocs) {
        const found = doc.patterns.some(p => allFiles.includes(p.toLowerCase()));
        switch (doc.name) {
          case 'README':
            report.has_readme = found;
            break;
          case 'CONTRIBUTING':
            report.has_contributing = found;
            break;
          case 'LICENSE':
            report.has_license = found;
            break;
          case 'CODE_OF_CONDUCT':
            report.has_code_of_conduct = found;
            break;
          case 'SECURITY':
            report.has_security_md = found;
            break;
          case 'CHANGELOG':
            report.has_changelog = found;
            break;
        }

        if (!found) {
          report.missing_docs.push(doc.name);
        }
      }

      // Compute coverage
      const totalDocs = this.requiredDocs.length;
      const foundDocs = totalDocs - report.missing_docs.length;
      report.coverage_percentage = Math.round((foundDocs / totalDocs) * 100);
    } catch (err) {
      logger.warn('Documentation analysis warning:', err);
    }

    return report;
  }

  getFindings(report: DocumentationReport): Finding[] {
    const findings: Finding[] = [];

    for (const missingDoc of report.missing_docs) {
      findings.push({
        category: 'documentation',
        severity: missingDoc === 'README' || missingDoc === 'LICENSE' ? 'high' : 'medium',
        title: `Missing ${missingDoc}`,
        description: `Repository is missing a ${missingDoc} file. This is important for project documentation and community standards.`,
        tool: 'documentation-agent',
        recommendation: `Add a ${missingDoc} file to the root of the repository.`,
      });
    }

    if (report.coverage_percentage < 50) {
      findings.push({
        category: 'documentation',
        severity: 'medium',
        title: 'Low Documentation Coverage',
        description: `Documentation coverage is only ${report.coverage_percentage}%. Consider adding essential documentation files.`,
        tool: 'documentation-agent',
        recommendation: 'Add README, LICENSE, CONTRIBUTING, and SECURITY files at minimum.',
      });
    }

    return findings;
  }
}
