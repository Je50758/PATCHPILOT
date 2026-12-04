export type FileType = 'typescript' | 'javascript' | 'tsx' | 'jsx' | 'python' | 'unknown';

export type ModuleCategory =
  | 'Component' | 'Service' | 'Hook' | 'Utility' | 'API'
  | 'Model' | 'Test' | 'Entry' | 'Controller' | 'Repository' | 'Data' | 'Unknown';

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface FileInfo {
  id: string;
  name: string;
  path: string;
  file_type: FileType;
  category: ModuleCategory;
  imports: string[];
  exports: string[];
  is_test: boolean;
  size_bytes: number;
  line_count: number;
}

export interface DependencyEdge {
  source: string;
  target: string;
  label: string;
  kind: string;
}

export interface GraphNode {
  id: string;
  label: string;
  file_type: FileType;
  category: ModuleCategory;
  path: string;
  is_test: boolean;
  incoming_count: number;
  outgoing_count: number;
  exports: string[];
}

export interface GraphData {
  nodes: GraphNode[];
  edges: DependencyEdge[];
  total_files: number;
  total_edges: number;
}

export interface RepositoryInfo {
  id: string;
  name: string;
  branch: string;
  scan_timestamp: string | null;
  total_files: number;
  total_modules: number;
  total_dependencies: number;
  test_file_count: number;
  circular_dependency_count: number;
  is_demo: boolean;
  source_type: string;
}

export interface RepositoryListItem {
  id: string;
  name: string;
  scan_timestamp: string | null;
  total_files: number;
  is_demo: boolean;
}

export interface ImpactedFile {
  file_id: string;
  path: string;
  name: string;
  category: ModuleCategory;
  impact_type: 'changed' | 'direct' | 'indirect' | 'test';
  depth: number;
  dependency_path: string[];
}

export interface TestRecommendation {
  test_file_id: string;
  test_path: string;
  test_name: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  covers_files: string[];
}

export interface ImpactSummary {
  changed_file_id: string;
  changed_file_path: string;
  directly_affected: ImpactedFile[];
  indirectly_affected: ImpactedFile[];
  related_tests: ImpactedFile[];
  test_recommendations: TestRecommendation[];
  total_affected: number;
  max_depth: number;
  risk_level: RiskLevel;
  risk_score: number;
  risk_explanation: string;
}

export interface ArchitectureInsight {
  id: string;
  type: string;
  title: string;
  description: string;
  affected_files: string[];
  severity: 'info' | 'warning' | 'critical';
  recommendation: string;
}

export interface ArchitectureInsights {
  insights: ArchitectureInsight[];
  summary: string;
  total_issues: number;
  critical_count: number;
  warning_count: number;
}

export interface HealthResponse {
  status: string;
  version: string;
  uptime_seconds: number;
}
