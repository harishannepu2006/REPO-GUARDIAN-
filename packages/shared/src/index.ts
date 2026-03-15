// ─── Database Types ──────────────────────────────────────────────
export interface Profile {
  id: string;
  github_username: string;
  avatar_url?: string;
  created_at?: string;
}

export interface Repo {
  id: string;
  owner: string;
  name: string;
  full_name: string;
  html_url: string;
  default_branch: string;
  webhook_id?: number | null;
  updated: boolean;
  latest_sha?: string | null;
  last_scanned_sha?: string | null;
  last_scan_at?: string | null;
  created_at?: string;
}

export interface RepoMember {
  repo_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
}

export type ScanStatus = 'queued' | 'running' | 'completed' | 'failed' | 'timeout';

export interface Scan {
  id: string;
  repo_id: string;
  requested_by: string;
  target_sha?: string | null;
  status: ScanStatus;
  report_json?: ScanReport | null;
  score?: number | null;
  metrics?: ScanMetrics | null;
  error_message?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string;
}

export interface WebhookEvent {
  id: string;
  repo_id: string;
  delivery_id: string;
  event_type: string;
  payload: Record<string, any>;
  created_at?: string;
}

// ─── Finding Types ──────────────────────────────────────────────
export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type FindingCategory = 'security' | 'code_quality' | 'bug' | 'documentation' | 'dependency' | 'infrastructure';

export interface Finding {
  category: FindingCategory;
  severity: FindingSeverity;
  title: string;
  description: string;
  file_path?: string;
  start_line?: number;
  end_line?: number;
  tool: string;
  rule_id?: string;
  code_snippet?: string;        // The actual problematic code line
  recommendation?: string;      // Fix guidance with ❌/✅ examples
  reference_url?: string;
}

// ─── Report Types ──────────────────────────────────────────────
export interface ScanMetrics {
  total_findings: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
  security_issues: number;
  code_smells: number;
  bug_risks: number;
  dependency_vulnerabilities: number;
  documentation_coverage: number;
  infrastructure_issues: number;
}

export interface ScanReport {
  findings: Finding[];
  metrics: ScanMetrics;
  health_score: number;
  ai_insights?: AIInsights | null;
  documentation_report?: DocumentationReport | null;
  scan_duration_ms?: number;
  scanned_at: string;
}

export interface AIInsights {
  executive_summary: string;
  top_risks: string[];
  recommendations: string[];
  code_improvement_suggestions?: string[];
}

export interface DocumentationReport {
  has_readme: boolean;
  has_contributing: boolean;
  has_license: boolean;
  has_code_of_conduct: boolean;
  has_security_md: boolean;
  has_changelog: boolean;
  coverage_percentage: number;
  missing_docs: string[];
}

// ─── API Types ──────────────────────────────────────────────────
export interface AddRepoRequest {
  repo_url: string;
}

export interface AddRepoResponse {
  repo: Repo;
}

export interface TriggerScanRequest {
  target_sha?: string;
}

export interface ApiError {
  error: string;
  details?: string;
}

// ─── Constants ──────────────────────────────────────────────────
export const SCAN_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
export const WORKER_POLL_INTERVAL_MS = 5000;    // 5 seconds
export const IGNORED_DIRS = ['node_modules', 'dist', '.git', 'vendor', '__pycache__', '.next', 'build'];

export const SEVERITY_WEIGHTS: Record<FindingSeverity, number> = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
  info: 1,
};

export const HEALTH_SCORE_WEIGHTS = {
  security: 0.30,
  code_quality: 0.20,
  bugs: 0.15,
  dependencies: 0.15,
  documentation: 0.10,
  infrastructure: 0.10,
};
