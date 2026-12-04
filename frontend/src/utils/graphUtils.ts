import type { ModuleCategory, FileType, ImpactSummary } from '../types/api';

export const CATEGORY_COLORS: Record<ModuleCategory, string> = {
  Component: '#4CD7F6',   // cyan
  Service: '#8B5CF6',     // violet
  Hook: '#D2BBFF',        // lavender
  Utility: '#F59E0B',     // amber
  API: '#03B5D3',         // teal
  Model: '#C0C1FF',       // indigo
  Test: '#10B981',        // green
  Entry: '#F97316',       // orange
  Controller: '#EF4444',  // red
  Repository: '#957DF6',  // purple
  Data: '#6B7280',        // gray
  Unknown: '#4A4455',     // muted
};

export const CATEGORY_SHAPES: Record<ModuleCategory, string> = {
  Component: 'roundrectangle',
  Service: 'hexagon',
  Hook: 'diamond',
  Utility: 'rectangle',
  API: 'octagon',
  Model: 'ellipse',
  Test: 'triangle',
  Entry: 'star',
  Controller: 'pentagon',
  Repository: 'hexagon',
  Data: 'barrel',
  Unknown: 'rectangle',
};

export const FILE_TYPE_BADGE: Record<FileType, string> = {
  typescript: 'TS',
  javascript: 'JS',
  tsx: 'TSX',
  jsx: 'JSX',
  python: 'PY',
  unknown: '??',
};

export const IMPACT_COLORS = {
  changed: '#8B5CF6',
  direct: '#F97316',
  indirect: '#F59E0B',
  test: '#4CD7F6',
  unaffected: '#4A4455',
};

export function getImpactNodeColor(
  nodeId: string,
  impact: ImpactSummary | null,
  impactMode: boolean,
  defaultColor: string,
): string {
  if (!impactMode || !impact) return defaultColor;
  if (nodeId === impact.changed_file_id) return IMPACT_COLORS.changed;
  if (impact.directly_affected.some((f) => f.file_id === nodeId)) return IMPACT_COLORS.direct;
  if (impact.indirectly_affected.some((f) => f.file_id === nodeId)) return IMPACT_COLORS.indirect;
  if (impact.related_tests.some((f) => f.file_id === nodeId)) return IMPACT_COLORS.test;
  return IMPACT_COLORS.unaffected;
}

export function formatTimestamp(ts: string | null): string {
  if (!ts) return 'Never';
  const d = new Date(ts);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function getRiskBadgeClasses(level: string): string {
  switch (level) {
    case 'Critical': return 'bg-dark-error-container text-dark-error border-dark-error/50';
    case 'High': return 'bg-impact-broken/10 text-impact-broken border-impact-broken/50';
    case 'Medium': return 'bg-impact-indirect/10 text-impact-indirect border-impact-indirect/50';
    case 'Low': return 'bg-status-success/10 text-status-success border-status-success/50';
    default: return 'bg-dark-surface-container text-dark-on-surface-variant border-dark-outline-variant/40';
  }
}

export function getSeverityBadge(severity: string): string {
  switch (severity) {
    case 'critical': return 'bg-dark-error-container/20 text-dark-error border-dark-error/40';
    case 'warning': return 'bg-impact-indirect/10 text-impact-indirect border-impact-indirect/40';
    default: return 'bg-dark-surface-container text-dark-outline border-dark-outline-variant/40';
  }
}

export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadHtml(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
