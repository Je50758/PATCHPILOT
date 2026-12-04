import React, { useState, useCallback } from 'react';
import {
  Zap, FileCode, ChevronRight, AlertCircle,
  TestTube, Network, Clock, ArrowRight, FlaskConical,
  Shield, AlertTriangle, CheckCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/appStore';
import { api } from '../services/api';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { getRiskBadgeClasses } from '../utils/graphUtils';
import type { ImpactedFile } from '../types/api';

function ImpactFileRow({ file, index }: { file: ImpactedFile; index: number }) {
  const colors: Record<string, string> = {
    direct: 'text-impact-direct',
    indirect: 'text-impact-indirect',
    test: 'text-dark-secondary',
    changed: 'text-impact-changed',
  };
  const dots: Record<string, string> = {
    direct: 'bg-impact-direct',
    indirect: 'bg-impact-indirect',
    test: 'bg-dark-secondary',
    changed: 'bg-impact-changed',
  };
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03, duration: 0.18 }}
      className="flex items-center gap-3 px-3 py-2 rounded-lg bg-dark-surface-container border border-dark-outline-variant/30 hover:bg-dark-surface-container-high transition-colors"
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${dots[file.impact_type] ?? 'bg-dark-outline'}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[12px] text-dark-on-surface font-medium">{file.name}</span>
          <span className="font-label text-[10px] text-dark-outline-variant">{file.category}</span>
        </div>
        <div className="font-mono text-[10px] text-dark-outline truncate">{file.path}</div>
      </div>
      {file.dependency_path.length > 2 && (
        <div className="flex items-center gap-1 text-dark-outline/60 shrink-0">
          {file.dependency_path.slice(0, 3).map((p, i) => (
            <React.Fragment key={p}>
              {i > 0 && <ArrowRight size={9} />}
              <span className="font-mono text-[9px] text-dark-outline/60">{p.split('/').pop()?.replace(/\.[^.]+$/, '')}</span>
            </React.Fragment>
          ))}
          {file.dependency_path.length > 3 && <span className="font-mono text-[9px] text-dark-outline/40">+{file.dependency_path.length - 3}</span>}
        </div>
      )}
      <span className={`font-label text-[10px] font-semibold shrink-0 ${colors[file.impact_type] ?? ''}`}>
        depth {file.depth}
      </span>
    </motion.div>
  );
}

export function ImpactPage() {
  const {
    currentRepo, graphData, impactSummary, impactMode,
    setImpactSummary, setImpactMode, setImpactTarget,
    setActiveView, setLoading, loading, setError,
  } = useAppStore();

  const [selectedFileId, setLocalFileId] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const handleAnalyze = useCallback(async (fileId?: string) => {
    const fid = fileId ?? selectedFileId;
    if (!fid || !currentRepo) return;
    setAnalyzing(true);
    setError(null);
    try {
      const result = await api.computeImpact(currentRepo.id, fid);
      setImpactSummary(result);
      setImpactMode(true);
      setImpactTarget(fid);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impact analysis failed');
    } finally {
      setAnalyzing(false);
    }
  }, [currentRepo, selectedFileId, setImpactSummary, setImpactMode, setImpactTarget, setError]);

  if (!currentRepo || !graphData) {
    return (
      <div className="flex-1 flex items-center justify-center atmospheric-bg">
        <EmptyState
          icon={<Zap size={48} />}
          title="No repository loaded"
          description="Import a repository first to run change impact analysis."
          action={
            <button onClick={() => setActiveView('overview')} className="px-4 py-2 rounded-full bg-dark-secondary text-dark-on-secondary font-label text-[12px] font-semibold">
              Go to Overview
            </button>
          }
        />
      </div>
    );
  }

  const appFiles = graphData.nodes.filter(n => !n.is_test);

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Left: file selector */}
      <aside className="w-64 shrink-0 bg-dark-surface-container-low/80 backdrop-blur-md border-r border-dark-outline-variant/40 flex flex-col">
        <div className="p-3 border-b border-dark-outline-variant/30">
          <h2 className="font-title font-semibold text-[13px] text-dark-on-surface mb-2">Select Changed File</h2>
          <p className="font-body text-[11px] text-dark-outline mb-2">Choose a file to simulate a change</p>
        </div>
        <div className="flex-1 overflow-y-auto py-1 px-2 space-y-0.5">
          {appFiles.map(node => {
            const isActive = impactSummary?.changed_file_id === node.id;
            return (
              <button
                key={node.id}
                onClick={() => { setLocalFileId(node.id); handleAnalyze(node.id); }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                  isActive
                    ? 'bg-impact-changed/15 border border-impact-changed/40 text-dark-on-surface'
                    : 'hover:bg-dark-surface-container border border-transparent text-dark-on-surface-variant'
                }`}
              >
                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-impact-changed shrink-0 animate-pulse" />}
                <div className="min-w-0">
                  <div className="font-mono text-[11px] truncate">{node.label}</div>
                  <div className="font-mono text-[9px] text-dark-outline truncate">{node.category}</div>
                </div>
                {analyzing && node.id === selectedFileId && <LoadingSpinner size="sm" />}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main: results */}
      <main className="flex-1 overflow-y-auto atmospheric-bg">
        {!impactSummary ? (
          <div className="flex-1 flex items-center justify-center h-full">
            {analyzing ? (
              <LoadingSpinner size="lg" label="Analyzing impact..." />
            ) : (
              <EmptyState
                icon={<Zap size={40} />}
                title="Select a file to analyze"
                description="Click any file on the left to compute its change impact on the codebase."
              />
            )}
          </div>
        ) : (
          <div className="max-w-4xl mx-auto px-6 py-6 space-y-6">
            {/* Summary header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="font-headline font-semibold text-[22px] text-dark-on-surface">Change Impact Analysis</h1>
                <p className="font-mono text-[12px] text-dark-outline mt-1">
                  Impact of modifying <span className="text-impact-changed">{impactSummary.changed_file_path}</span>
                </p>
              </div>
              <button
                onClick={() => setActiveView('graph')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-dark-secondary/20 text-dark-secondary border border-dark-secondary/30 font-label text-[11px] hover:bg-dark-secondary/30 transition-colors whitespace-nowrap"
              >
                <Network size={12} /> View in Graph
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: 'Changed', val: 1, color: 'text-impact-changed', dot: 'bg-impact-changed' },
                { label: 'Direct', val: impactSummary.directly_affected.length, color: 'text-impact-direct', dot: 'bg-impact-direct' },
                { label: 'Indirect', val: impactSummary.indirectly_affected.length, color: 'text-impact-indirect', dot: 'bg-impact-indirect' },
                { label: 'Tests', val: impactSummary.related_tests.length, color: 'text-dark-secondary', dot: 'bg-dark-secondary' },
                { label: 'Max Depth', val: impactSummary.max_depth, color: 'text-dark-on-surface', dot: 'bg-dark-outline' },
              ].map(({ label, val, color, dot }) => (
                <div key={label} className="p-3 rounded-xl bg-dark-surface-container border border-dark-outline-variant/30">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    <span className="font-label text-[11px] text-dark-outline">{label}</span>
                  </div>
                  <div className={`font-mono text-[22px] font-semibold tabular-nums ${color}`}>{val}</div>
                </div>
              ))}
            </div>

            {/* Risk */}
            <div className={`flex items-start gap-3 p-4 rounded-xl border ${getRiskBadgeClasses(impactSummary.risk_level)}`}>
              {impactSummary.risk_level === 'Critical' || impactSummary.risk_level === 'High'
                ? <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                : impactSummary.risk_level === 'Medium'
                ? <AlertCircle size={16} className="shrink-0 mt-0.5" />
                : <CheckCircle size={16} className="shrink-0 mt-0.5" />
              }
              <div>
                <div className="font-title font-semibold text-[13px]">
                  {impactSummary.risk_level} Risk
                  <span className="ml-2 font-mono text-[11px] opacity-70">{impactSummary.risk_score.toFixed(0)}/100</span>
                </div>
                <p className="font-body text-[12px] mt-0.5 opacity-80">{impactSummary.risk_explanation}</p>
              </div>
            </div>

            {/* Directly affected */}
            {impactSummary.directly_affected.length > 0 && (
              <section>
                <h2 className="font-title font-semibold text-[14px] text-dark-on-surface mb-3 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-impact-direct" />
                  Directly Affected ({impactSummary.directly_affected.length})
                </h2>
                <div className="space-y-2">
                  {impactSummary.directly_affected.map((f, i) => (
                    <ImpactFileRow key={f.file_id} file={f} index={i} />
                  ))}
                </div>
              </section>
            )}

            {/* Indirectly affected */}
            {impactSummary.indirectly_affected.length > 0 && (
              <section>
                <h2 className="font-title font-semibold text-[14px] text-dark-on-surface mb-3 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-impact-indirect" />
                  Transitively Affected ({impactSummary.indirectly_affected.length})
                </h2>
                <div className="space-y-2">
                  {impactSummary.indirectly_affected.map((f, i) => (
                    <ImpactFileRow key={f.file_id} file={f} index={i} />
                  ))}
                </div>
              </section>
            )}

            {/* Test recommendations */}
            {impactSummary.test_recommendations.length > 0 && (
              <section>
                <h2 className="font-title font-semibold text-[14px] text-dark-on-surface mb-3 flex items-center gap-2">
                  <FlaskConical size={14} className="text-dark-secondary" />
                  Recommended Tests ({impactSummary.test_recommendations.length})
                </h2>
                <div className="space-y-2">
                  {impactSummary.test_recommendations.map((rec, i) => (
                    <motion.div
                      key={rec.test_file_id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="flex items-start gap-3 p-3 rounded-xl bg-dark-surface-container border border-dark-outline-variant/30"
                    >
                      <FlaskConical size={14} className="text-dark-secondary shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] text-dark-on-surface font-semibold">{rec.test_name}</span>
                          <span className={`px-1.5 py-0.5 rounded font-label text-[10px] ${
                            rec.priority === 'high' ? 'bg-impact-direct/15 text-impact-direct' : 'bg-dark-surface-container-high text-dark-outline'
                          }`}>{rec.priority}</span>
                        </div>
                        <p className="font-body text-[11px] text-dark-outline mt-0.5">{rec.reason}</p>
                        <div className="font-mono text-[10px] text-dark-outline/60 mt-0.5">{rec.test_path}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {/* Clear */}
            <div className="pt-2 pb-8">
              <button
                onClick={() => { setImpactMode(false); setImpactSummary(null); setActiveView('graph'); }}
                className="px-4 py-2 rounded-full border border-dark-outline-variant/40 text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-container font-label text-[12px] transition-colors"
              >
                Clear Impact Mode
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
