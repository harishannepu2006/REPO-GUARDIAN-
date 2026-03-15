import type { Finding } from '@repo-guardian/shared';
import { runScanner, isScannerAvailable, buildExcludeArgs } from '../utils/scanner-runner';
import { logger } from '../utils/logger';

/**
 * Agent 2 — Security Agent
 * Purpose: Detect security vulnerabilities and exposed secrets.
 * Tools: Gitleaks (secret detection), Trivy (dependency/container/IaC scanning)
 */
export class SecurityAgent {
  async run(repoDir: string): Promise<Finding[]> {
    const findings: Finding[] = [];

    // Run Gitleaks
    const gitleaksFindings = await this.runGitleaks(repoDir);
    findings.push(...gitleaksFindings);

    // Run Trivy
    const trivyFindings = await this.runTrivy(repoDir);
    findings.push(...trivyFindings);

    return findings;
  }

  private async runGitleaks(repoDir: string): Promise<Finding[]> {
    if (!isScannerAvailable('gitleaks')) {
      logger.warn('Gitleaks not available — skipping secret detection');
      return [];
    }

    const result = runScanner(
      `gitleaks detect --source="${repoDir}" --report-format json --report-path /dev/stdout --no-git`,
      repoDir,
    );

    return this.parseGitleaksOutput(result.stdout);
  }

  private parseGitleaksOutput(output: string): Finding[] {
    try {
      if (!output.trim()) return [];
      const results = JSON.parse(output);
      if (!Array.isArray(results)) return [];

      return results.map((item: any) => ({
        category: 'security' as const,
        severity: 'high' as const,
        title: `Exposed Secret: ${item.RuleID || 'unknown'}`,
        description: item.Description || `Secret or credential detected matching rule: ${item.RuleID}`,
        file_path: item.File || '',
        start_line: item.StartLine || 0,
        end_line: item.EndLine || 0,
        tool: 'gitleaks',
        rule_id: item.RuleID || '',
        recommendation: 'Remove the secret from the repository and rotate the credential immediately. Use environment variables or a secrets manager instead.',
        reference_url: 'https://github.com/gitleaks/gitleaks',
      }));
    } catch {
      logger.debug('No Gitleaks findings to parse');
      return [];
    }
  }

  private async runTrivy(repoDir: string): Promise<Finding[]> {
    if (!isScannerAvailable('trivy')) {
      logger.warn('Trivy not available — skipping vulnerability scanning');
      return [];
    }

    const excludeArgs = buildExcludeArgs('trivy');
    const result = runScanner(
      `trivy fs --format json --security-checks vuln,secret,config ${excludeArgs} "${repoDir}"`,
      repoDir,
    );

    return this.parseTrivyOutput(result.stdout);
  }

  private parseTrivyOutput(output: string): Finding[] {
    try {
      if (!output.trim()) return [];
      const report = JSON.parse(output);
      const findings: Finding[] = [];

      const results = report.Results || [];
      for (const target of results) {
        // Vulnerability findings
        const vulns = target.Vulnerabilities || [];
        for (const vuln of vulns) {
          findings.push({
            category: 'security',
            severity: this.mapTrivySeverity(vuln.Severity),
            title: `${vuln.VulnerabilityID}: ${vuln.Title || vuln.PkgName}`,
            description: vuln.Description || `Vulnerability in ${vuln.PkgName}@${vuln.InstalledVersion}`,
            file_path: target.Target || '',
            tool: 'trivy',
            rule_id: vuln.VulnerabilityID,
            recommendation: vuln.FixedVersion
              ? `Upgrade ${vuln.PkgName} to version ${vuln.FixedVersion}`
              : 'No fix available yet. Consider using an alternative package.',
            reference_url: vuln.PrimaryURL || '',
          });
        }

        // Misconfig findings
        const misconfigs = target.Misconfigurations || [];
        for (const mc of misconfigs) {
          findings.push({
            category: 'infrastructure',
            severity: this.mapTrivySeverity(mc.Severity),
            title: mc.Title || mc.ID,
            description: mc.Description || mc.Message || '',
            file_path: target.Target || '',
            tool: 'trivy',
            rule_id: mc.ID || '',
            recommendation: mc.Resolution || 'Review and fix the infrastructure configuration.',
            reference_url: mc.PrimaryURL || '',
          });
        }

        // Secret findings from Trivy
        const secrets = target.Secrets || [];
        for (const secret of secrets) {
          findings.push({
            category: 'security',
            severity: 'high',
            title: `Secret Detected: ${secret.RuleID || secret.Category}`,
            description: secret.Title || 'Potential secret or credential exposed',
            file_path: target.Target || '',
            start_line: secret.StartLine || 0,
            end_line: secret.EndLine || 0,
            tool: 'trivy',
            rule_id: secret.RuleID || '',
            recommendation: 'Remove the secret and rotate credentials.',
          });
        }
      }

      return findings;
    } catch {
      logger.debug('No Trivy findings to parse');
      return [];
    }
  }

  private mapTrivySeverity(severity: string): Finding['severity'] {
    switch (severity?.toUpperCase()) {
      case 'CRITICAL': return 'critical';
      case 'HIGH': return 'high';
      case 'MEDIUM': return 'medium';
      case 'LOW': return 'low';
      default: return 'info';
    }
  }
}
