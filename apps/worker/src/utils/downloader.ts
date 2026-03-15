import fs from 'fs';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';
import { logger } from './logger';

export async function downloadRepo(owner: string, name: string, ref: string): Promise<string> {
  const tmpDir = path.join(os.tmpdir(), `repo-guardian-${owner}-${name}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  const zipUrl = `https://github.com/${owner}/${name}/archive/${ref}.zip`;
  const zipPath = path.join(tmpDir, 'repo.zip');

  logger.info(`Downloading: ${zipUrl}`);

  // Download using curl or fetch
  try {
    const token = process.env.GITHUB_TOKEN;
    const headers = token ? `-H "Authorization: Bearer ${token}"` : '';
    execSync(`curl -sL ${headers} -o "${zipPath}" "${zipUrl}"`, {
      timeout: 60000,
    });
  } catch (err) {
    logger.error('Download failed, trying without auth...');
    execSync(`curl -sL -o "${zipPath}" "${zipUrl}"`, { timeout: 60000 });
  }

  // Extract
  const extractDir = path.join(tmpDir, 'extracted');
  fs.mkdirSync(extractDir, { recursive: true });

  try {
    // Try unzip (Linux/Mac) or PowerShell (Windows)
    if (process.platform === 'win32') {
      execSync(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`, {
        timeout: 60000,
      });
    } else {
      execSync(`unzip -q -o "${zipPath}" -d "${extractDir}"`, { timeout: 60000 });
    }
  } catch (err) {
    logger.error('Extraction failed:', err);
    throw new Error('Failed to extract repository archive');
  }

  // Find the extracted directory (GitHub creates a folder like owner-name-sha)
  const entries = fs.readdirSync(extractDir);
  const repoDir = entries.length === 1
    ? path.join(extractDir, entries[0])
    : extractDir;

  logger.info(`Repository extracted to: ${repoDir}`);
  return repoDir;
}

export async function cleanupTempDir(dir: string): Promise<void> {
  try {
    // Navigate up to the temp root and clean up
    const parentDir = path.resolve(dir, '..', '..');
    if (parentDir.includes('repo-guardian-') || dir.includes('repo-guardian-')) {
      const rootDir = dir.includes('repo-guardian-')
        ? dir.split('extracted')[0].replace(/[\/\\]$/, '')
        : parentDir;
      if (fs.existsSync(rootDir)) {
        fs.rmSync(rootDir, { recursive: true, force: true });
        logger.info(`Cleaned up temp directory: ${rootDir}`);
      }
    }
  } catch (err) {
    logger.warn('Cleanup warning:', err);
  }
}
