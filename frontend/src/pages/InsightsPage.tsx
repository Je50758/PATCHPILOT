import React, { useEffect, useState } from 'react';
import {
  AlertCircle, AlertTriangle, Info, ChevronDown,
  ChevronUp, Network, Lightbulb, Shield, CheckCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/appStore';
import { api } from '../services/api';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { getSeverityBadge } from '../utils/graphUtils';
import type { ArchitectureInsight } from '../types/api';

function InsightCard({ insight, index }: { insight: ArchitectureInsight; index: number }) {
  const [expanded, setExpanded] = useState(false);

  const icon = insight.severity === 'critical' ? <AlertTriangle size={16} className="text-dark-error shrink-0 mt-0.5" />
    : insight.severity === 'warning' ? <AlertCircle size={16} className="text-impact-indirect shrink-0 mt-0.5" />
    : <Info size={16} className="text-dark-secondary shrink-0 mt-0.5" />;

  const badgeCls = getSeverityBadge(insight.severity);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`rounded-xl border overflow-hidden ${
        insight.severity === 'critical' ? 'border-dark-error/30 bg-dark-error-container/[0.07]'
        : insight.severity === 'warning' ? 'border-impact-indirect/25 bg-impact-indirect/[0.04]'
        : 'border-dark-outline-variant/30 bg-dark-surface-container'
      }`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start gap-3 p-4 text-left"
      >
        {icon}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-title font-semibold text-[13px] text-dark-on-surface">{insight.title}</span>
            <span className={`px-2 py-0.5 rounded-full border font-label text-[10px] ${badgeCls}`}>
              {insight.severity}
            </span>
            <span className="font-label text-[10px] text-dark-outline/60">{insight.type}</span>
          </div>
          {!expanded && (
            <p className="font-body text-[12px] text-dark-outline mt-1 line-clamp-2">{insight.description}</p>
          )}
        </div>
        {expanded ? <ChevronUp size={14} className="text-dark-outline shrink-0 mt-0.5" /> : <ChevronDown size={14} className="text-dark-outline shrink-0 mt-0.5" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3">
          <p className="font-body text-[13px] text-dark-on-surface-variant leading-relaxed">{insight.description}</p>

          {insight.affected_files.length > 0 && (
            <div>
              <div className="font-label text-[11px] uppercase tracking-wider text-dark-outline mb-2">Affected Files</div>
              <div className="flex flex-wrap gap-1">
                {insight.affected_files.slice(0, 10).map(f => (
                  <span key={f} className="px-2 py-0.5 rounded bg-dark-surface-container-high border border-dark-outline-variant/30 font-mono text-[10px] text-dark-on-surface-variant">
                    {f.split('/').pop()}
                  </span>
                ))}
                {insight.affected_files.length > 10 && (
                  <span className="px-2 py-0.5 rounded bg-dark-surface-container border border-dark-outline-variant/20 font-mono text-[10px] text-dark-outline">
                    +{insight.affected_files.length - 10} more
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 p-3 rounded-lg bg-dark-surface-container border border-dark-outline-variant/30">
            <Lightbulb size={13} className="text-dark-secondary shrink-0 mt-0.5" />
            <div>
              <div className="font-label text-[11px] text-dark-secondary mb-0.5">Recommendation</div>
              <p className="font-body text-[12px] text-dark-on-surface-variant">{insight.recommendation}</p>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export function InsightsPage() {
  const { currentRepo, insights, setInsights, setActiveView, setError } = useAppStore();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentRepo || insights) return;
    setLoading(true);
    api.getInsights(currentRepo.id)
      .then(setInsights)
      .catch(e => setError(e instanceof Error ? e.message : 'Failed to load insights'))
      .finally(() => setLoading(false));
  }, [currentRepo, insights, setInsights, setError]);

  if (!currentRepo) {
    return (
      <div className="flex-1 flex items-center justify-center atmospheric-bg">
        <EmptyState
          icon={<Shield size={48} />}
          title="No repository loaded"
          description="Import a repository first to view architecture insights."
          action={<button onClick={() => setActiveView('overview')} className="px-4 py-2 rounded-full bg-dark-secondary text-dark-on-secondary font-label text-[12px] font-semibold">Go to Overview</button>}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto atmospheric-bg">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-6">
          <h1 className="font-headline font-semibold text-[24px] text-dark-on-surface mb-2">Architecture Insights</h1>
          <p className="font-body text-[13px] text-dark-on-surface-variant">Deterministic analysis of your codebase structure and potential risks.</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" label="Analyzing architecture..." />
          </div>
        ) : !insights ? (
          <EmptyState icon={<Network size={40} />} title="No insights available" description="Analysis produced no results." />
        ) : (
          <>
            {/* Summary */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="p-4 rounded-xl bg-dark-surface-container border border-dark-outline-variant/30">
                <div className="font-label text-[11px] text-dark-outline mb-1">Total Issues</div>
                <div className="font-mono text-[24px] text-dark-on-surface font-semibold">{insights.total_issues}</div>
              </div>
              <div className="p-4 rounded-xl bg-dark-error-container/[0.1] border border-dark-error/30">
                <div className="font-label text-[11px] text-dark-error/80 mb-1">Critical</div>
                <div className="font-mono text-[24px] text-dark-error font-semibold">{insights.critical_count}</div>
              </div>
              <div className="p-4 rounded-xl bg-impact-indirect/[0.08] border border-impact-indirect/25">
                <div className="font-label text-[11px] text-impact-indirect/80 mb-1">Warnings</div>
                <div className="font-mono text-[24px] text-impact-indirect font-semibold">{insights.warning_count}</div>
              </div>
            </div>
            <div className="mb-6 p-4 rounded-xl bg-dark-surface-container border border-dark-outline-variant/30">
              <p className="font-body text-[13px] text-dark-on-surface-variant">{insights.summary}</p>
            </div>

            <div className="space-y-3">
              {insights.insights.length === 0 ? (
                <div className="p-8 text-center">
                  <CheckCircle size={40} className="text-status-success mx-auto mb-3" />
                  <p className="font-title font-semibold text-dark-on-surface text-[14px]">No architecture issues detected</p>
                  <p className="font-body text-[12px] text-dark-outline mt-1">Your codebase looks clean!</p>
                </div>
              ) : (
                insights.insights.map((insight, i) => (
                  <InsightCard key={insight.id} insight={insight} index={i} />
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
