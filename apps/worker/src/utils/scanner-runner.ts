import { execSync } from 'child_process';
import { IGNORED_DIRS } from '@repo-guardian/shared';
import { logger } from './logger';

export interface ScannerResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/**
 * Run a CLI scanner tool and capture its output.
 */
export function runScanner(command: string, cwd: string, timeoutMs: number = 120000): ScannerResult {
  try {
    const stdout = execSync(command, {
      cwd,
      timeout: timeoutMs,
      encoding: 'utf-8',
      maxBuffer: 50 * 1024 * 1024, // 50MB buffer
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { stdout, stderr: '', exitCode: 0 };
  } catch (err: any) {
    // Some tools use non-zero exit codes for findings
    return {
      stdout: err.stdout || '',
      stderr: err.stderr || '',
      exitCode: err.status || 1,
    };
  }
}

/**
 * Build exclude args for scanners
 */
export function buildExcludeArgs(tool: 'semgrep' | 'gitleaks' | 'trivy'): string {
  const dirs = IGNORED_DIRS;
  switch (tool) {
    case 'semgrep':
      return dirs.map(d => `--exclude='${d}'`).join(' ');
    case 'gitleaks':
      return '';  // Gitleaks uses .gitleaksignore
    case 'trivy':
      return dirs.map(d => `--skip-dirs ${d}`).join(' ');
    default:
      return '';
  }
}

/**
 * Check if a scanner tool is available
 */
export function isScannerAvailable(tool: string): boolean {
  try {
    execSync(`${tool} --version`, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] });
    return true;
  } catch {
    logger.warn(`Scanner tool '${tool}' is not available`);
    return false;
  }
}
