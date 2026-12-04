import React, { useEffect, useRef, useState, useCallback } from 'react';
import cytoscape, { Core } from 'cytoscape';
import { X, Zap, Network, ChevronRight } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { api } from '../services/api';
import { FileInspector } from '../components/inspector/FileInspector';
import { GraphLegend } from '../components/graph/GraphLegend';
import { GraphControls } from '../components/graph/GraphControls';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { CATEGORY_COLORS, CATEGORY_SHAPES, IMPACT_COLORS } from '../utils/graphUtils';
import type { GraphData, ImpactSummary } from '../types/api';

/** Blend two hex colours: t = share of `a` (0..1). */
function mixHex(a: string, b: string, t: number): string {
  const ai = parseInt(a.replace('#', ''), 16);
  const bi = parseInt(b.replace('#', ''), 16);
  const ch = (shift: number) => {
    const av = (ai >> shift) & 255;
    const bv = (bi >> shift) & 255;
    return Math.round(av * t + bv * (1 - t));
  };
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

/** Push overlapping node cards apart after a force layout. */
function separateOverlaps(cy: Core) {
  const nodes = cy.nodes().toArray() as cytoscape.NodeSingular[];
  const halfW = 150 / 2 + 10;
  const halfH = 44 / 2 + 8;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i].position();
      const b = nodes[j].position();
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const ox = halfW * 2 - Math.abs(dx);
      const oy = halfH * 2 - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      if (oy < ox) nodes[j].position('y', b.y + (dy >= 0 ? oy : -oy));
      else nodes[j].position('x', b.x + (dx >= 0 ? ox : -ox));
    }
  }
}

function buildCyElements(
  graphData: GraphData,
  categoryFilter: string,
  impactMode: boolean,
  impactSummary: ImpactSummary | null,
  searchQuery: string,
) {
  const els: cytoscape.ElementDefinition[] = [];
  const directSet = new Set(impactSummary?.directly_affected.map(f => f.file_id) ?? []);
  const indirectSet = new Set(impactSummary?.indirectly_affected.map(f => f.file_id) ?? []);
  const testSet = new Set(impactSummary?.related_tests.map(f => f.file_id) ?? []);
  const changedId = impactSummary?.changed_file_id ?? '';

  for (const node of graphData.nodes) {
    if (categoryFilter !== 'all' && node.category !== categoryFilter) continue;
    const baseColor = CATEGORY_COLORS[node.category] ?? '#4A4455';
    // Card-style nodes: the card body carries a solid tint of the category
    // colour (a border alone was nearly invisible on the dark canvas).
    let bgColor = mixHex(baseColor, '#10141C', 0.42);
    let borderColor = baseColor;
    let glowColor = baseColor;
    let glowOpacity = 0;
    let opacity = 1;
    let borderW = 2;

    if (impactMode && impactSummary) {
      if (node.id === changedId) {
        bgColor = mixHex(IMPACT_COLORS.changed, '#10141C', 0.62); borderColor = IMPACT_COLORS.changed; glowColor = IMPACT_COLORS.changed;
        glowOpacity = 0.4; borderW = 2.5;
      } else if (directSet.has(node.id)) {
        bgColor = mixHex(IMPACT_COLORS.direct, '#10141C', 0.55); borderColor = IMPACT_COLORS.direct; glowColor = IMPACT_COLORS.direct;
        glowOpacity = 0.34; borderW = 2.5;
      } else if (indirectSet.has(node.id)) {
        bgColor = mixHex(IMPACT_COLORS.indirect, '#10141C', 0.5); borderColor = IMPACT_COLORS.indirect; glowColor = IMPACT_COLORS.indirect;
        glowOpacity = 0.3;
      } else if (testSet.has(node.id)) {
        bgColor = mixHex(IMPACT_COLORS.test, '#10141C', 0.42); borderColor = IMPACT_COLORS.test; glowColor = IMPACT_COLORS.test;
        glowOpacity = 0.24;
      } else {
        bgColor = '#161B24'; borderColor = '#3A3540'; glowColor = '#4A4455'; opacity = 0.4; borderW = 1;
      }
    }

    const isMatch = !searchQuery || node.label.toLowerCase().includes(searchQuery.toLowerCase());
    if (searchQuery && !isMatch) opacity = Math.min(opacity, 0.15);

    els.push({
      group: 'nodes',
      data: {
        id: node.id,
        label: node.label,
        category: node.category,
        path: node.path,
        file_type: node.file_type,
        exports: node.exports,
        in_count: node.incoming_count,
        out_count: node.outgoing_count,
        bgColor,
        borderColor,
        glowColor,
        glowOpacity,
        opacity,
        borderW,
      },
    });
  }

  for (const edge of graphData.edges) {
    const hasS = els.some(e => e.group === 'nodes' && e.data.id === edge.source);
    const hasT = els.some(e => e.group === 'nodes' && e.data.id === edge.target);
    if (!hasS || !hasT) continue;

    let lc = '#4A4455', lo = 0.4, lw = 1.5;
    if (impactMode && impactSummary) {
      const srcD = directSet.has(edge.source) || edge.source === changedId;
      const tgtD = directSet.has(edge.target) || edge.target === changedId;
      if (edge.source === changedId || edge.target === changedId) { lc = IMPACT_COLORS.changed; lo = 0.9; lw = 2.2; }
      else if (srcD || tgtD) { lc = IMPACT_COLORS.direct; lo = 0.8; lw = 2; }
      else if (indirectSet.has(edge.source) || indirectSet.has(edge.target)) { lc = IMPACT_COLORS.indirect; lo = 0.65; lw = 1.8; }
      else if (testSet.has(edge.source) || testSet.has(edge.target)) { lc = IMPACT_COLORS.test; lo = 0.65; }
      else { lo = 0.08; }
    }

    els.push({
      group: 'edges',
      data: {
        id: `${edge.source}--${edge.target}`,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        lc, lo, lw,
      },
    });
  }
  return els;
}

const CATEGORY_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'Component', label: 'Components' },
  { value: 'Service', label: 'Services' },
  { value: 'Utility', label: 'Utilities' },
  { value: 'Hook', label: 'Hooks' },
  { value: 'API', label: 'API' },
  { value: 'Test', label: 'Tests' },
];

type CyStyle = { selector: string; style: Record<string, unknown> };
const CY_STYLE: CyStyle[] = [
  {
    selector: 'node',
    style: {
      'shape': 'round-rectangle',
      'width': 150,
      'height': 44,
      'background-color': 'data(bgColor)',
      'background-opacity': 1,
      'border-color': 'data(borderColor)',
      'border-width': 'data(borderW)',
      'border-opacity': 1,
      'underlay-color': 'data(glowColor)',
      'underlay-opacity': 'data(glowOpacity)',
      'underlay-padding': 6,
      'label': 'data(label)',
      'font-family': '"Source Code Pro", monospace',
      'font-size': 9.5,
      'font-weight': 500,
      'color': '#F2F0FA',
      'text-outline-color': '#0A0E16',
      'text-outline-width': 1,
      'text-valign': 'center',
      'text-halign': 'center',
      'text-max-width': '132px',
      'text-wrap': 'ellipsis',
      'opacity': 'data(opacity)',
      'z-index': 10,
    },
  },
  {
    selector: 'node:selected',
    style: {
      'border-color': '#4CD7F6',
      'border-width': 2,
      'underlay-color': '#4CD7F6',
      'underlay-opacity': 0.3,
      'z-index': 100,
    },
  },
  {
    selector: 'edge',
    style: {
      'width': 'data(lw)',
      'line-color': 'data(lc)',
      'line-opacity': 'data(lo)',
      'target-arrow-color': 'data(lc)',
      'target-arrow-shape': 'triangle',
      'arrow-scale': 0.8,
      'curve-style': 'bezier',
      'opacity': 'data(lo)',
    },
  },
  {
    selector: 'edge:selected',
    style: { 'line-color': '#4CD7F6', 'target-arrow-color': '#4CD7F6', 'width': 2.5, 'opacity': 1 },
  },
];

export function GraphPage() {
  const {
    graphData, currentRepo, selectedFileId,
    setSelectedFileId, setSelectedFileInfo,
    categoryFilter, impactMode, impactSummary,
    showLabels, graphLayout, searchQuery, setSearchQuery,
    setCategoryFilter,
    setImpactMode, setImpactSummary, setImpactTarget,
    setActiveView, setLoading, setError,
    showMinimap,
  } = useAppStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const layoutRef = useRef<cytoscape.Layouts | null>(null);
  const [mini, setMini] = useState<{ nodes: { x: number; y: number; color: string }[]; box: { x1: number; y1: number; x2: number; y2: number } } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [layoutRunning, setLayoutRunning] = useState(false);
  const folderCount = graphData
    ? new Set(graphData.nodes.map(n => n.path.split('/').slice(0, -1).join('/'))).size
    : 0;
  const [tooltip, setTooltip] = useState<{ x: number; y: number; node: { label: string; category: string; path: string; in_count: number; out_count: number } } | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  const refreshMini = useCallback((cy: Core) => {
    if (cy.destroyed()) return;
    const ns = cy.nodes().filter(n => n.visible());
    if (!ns.length) { setMini(null); return; }
    const bb = ns.boundingBox();
    setMini({
      nodes: ns.map((n) => {
        const node = n as cytoscape.NodeSingular;
        return {
          x: node.position('x'),
          y: node.position('y'),
          color: (node.data('bgColor') as string) ?? '#4A4455',
        };
      }),
      box: { x1: bb.x1, y1: bb.y1, x2: bb.x2, y2: bb.y2 },
    });
  }, []);

  const runLayout = useCallback((cy: Core) => {
    setLayoutRunning(true);
    const name = graphLayout === 'cose' ? 'cose'
      : graphLayout === 'breadthfirst' ? 'breadthfirst'
      : graphLayout === 'circle' ? 'circle'
      : 'grid';

    // animate:false keeps the layout synchronous. An animated layout keeps a
    // requestAnimationFrame loop alive on the core; if the view unmounts during
    // that animation cytoscape throws "Cannot read properties of null".
    const cfg: cytoscape.LayoutOptions = name === 'cose' ? {
      name: 'cose',
      animate: false,
      padding: 40,
      // Card nodes are 150x44: keep them from overlapping and start from a
      // randomised spread (a preset start collapses every node onto 0,0).
      nodeOverlap: 48,
      nodeRepulsion: () => 12000,
      idealEdgeLength: () => 110,
      edgeElasticity: () => 120,
      gravity: 1.1,
      numIter: 1500,
      randomize: true,
      fit: true,
    } as cytoscape.LayoutOptions : name === 'breadthfirst' ? {
      name: 'breadthfirst',
      directed: true,
      padding: 50,
      spacingFactor: 1.5,
      animate: false,
    } as cytoscape.LayoutOptions : {
      name,
      padding: 50,
      animate: false,
    } as cytoscape.LayoutOptions;

    const l = cy.layout(cfg);
    layoutRef.current = l;
    l.on('layoutstop', () => {
      // The instance may already be torn down (fast view switches / StrictMode).
      if (cy.destroyed()) return;
      setLayoutRunning(false);
      separateOverlaps(cy);
      // Centre the laid-out graph in the viewport instead of leaving
      // nodes scattered outside the visible canvas. Large graphs would fit
      // at an unreadable zoom, so keep a readable floor and let the user pan.
      cy.fit(undefined, 60);
      const fitted = cy.zoom();
      if (fitted < 0.75) {
        cy.zoom(0.75);
        cy.center();
      } else if (fitted > 1.2) {
        // A filtered graph of 2-3 nodes would otherwise jump to 300%.
        cy.zoom(1.2);
        cy.center();
      }
      refreshMini(cy);
    });
    l.run();
  }, [graphLayout, refreshMini]);

  // Build / rebuild Cytoscape instance
  useEffect(() => {
    if (!containerRef.current || !graphData) return;

    const elements = buildCyElements(graphData, categoryFilter, impactMode, impactSummary, searchQuery);

    if (cyRef.current) { cyRef.current.destroy(); cyRef.current = null; }

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: CY_STYLE as unknown as cytoscape.StylesheetCSS[],
      layout: { name: 'preset' },
      minZoom: 0.08,
      maxZoom: 5,
      boxSelectionEnabled: false,
    });
    cyRef.current = cy;

    cy.on('zoom', () => { if (!cy.destroyed()) setZoom(cy.zoom()); });

    cy.on('tap', 'node', async (evt) => {
      const nodeId = evt.target.id() as string;
      setSelectedFileId(nodeId);
      if (currentRepo) {
        try {
          const info = await api.getFile(currentRepo.id, nodeId);
          setSelectedFileInfo(info);
        } catch { /* ignore */ }
      }
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) { setSelectedFileId(null); setSelectedFileInfo(null); }
    });

    cy.on('mouseover', 'node', (evt) => {
      const n = evt.target;
      const pos = n.renderedPosition();
      setTooltip({ x: pos.x, y: pos.y, node: { label: n.data('label'), category: n.data('category'), path: n.data('path'), in_count: n.data('in_count'), out_count: n.data('out_count') } });
    });
    cy.on('mouseout', 'node', () => setTooltip(null));
    cy.on('pan zoom drag', () => setTooltip(null));

    runLayout(cy);
    return () => {
      // Stop the running layout and its animation frame loop before destroying
      // the instance, otherwise cytoscape keeps notifying a dead core and throws.
      layoutRef.current?.stop();
      layoutRef.current = null;
      cy.stop();
      cy.destroy();
      cyRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphData, categoryFilter, graphLayout]);

  // Update styles without rebuild
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || cy.destroyed() || !graphData) return;
    const elements = buildCyElements(graphData, categoryFilter, impactMode, impactSummary, searchQuery);
    cy.batch(() => {
      elements.forEach(el => {
        if (!el.data?.id) return;
        const ele = cy.getElementById(el.data.id as string);
        if (!ele.length) return;
        if (el.group === 'nodes') {
          ele.data('bgColor', el.data.bgColor);
          ele.data('borderColor', el.data.borderColor);
          ele.data('glowColor', el.data.glowColor);
          ele.data('glowOpacity', el.data.glowOpacity);
          ele.data('opacity', el.data.opacity);
          ele.data('borderW', el.data.borderW);
        }
        if (el.group === 'edges') {
          ele.data('lc', el.data.lc);
          ele.data('lo', el.data.lo);
        }
      });
    });
    cy.style().update();
    refreshMini(cy);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [impactMode, impactSummary, searchQuery]);

  // Update labels
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || cy.destroyed()) return;
    cy.style().selector('node').style('label', showLabels ? 'data(label)' : '').update();
  }, [showLabels]);

  // Focus selected node
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !selectedFileId) return;
    const node = cy.getElementById(selectedFileId);
    if (node.length) {
      node.select();
      // Keep the current zoom: fitting a single node blew the graph up to 285%.
      cy.center(node);
    }
  }, [selectedFileId]);

  if (!graphData) {
    return (
      <div className="flex-1 flex items-center justify-center atmospheric-bg">
        <EmptyState
          icon={<Network size={48} />}
          title="No repository loaded"
          description="Import a repository from the Overview page to view the dependency graph."
          action={
            <button
              onClick={() => setActiveView('overview')}
              className="px-4 py-2 rounded-full bg-dark-secondary text-dark-on-secondary font-label text-[12px] font-semibold"
            >
              Go to Overview
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Left sidebar: repository explorer */}
      <aside className="w-[228px] shrink-0 bg-dark-surface-container-low/80 backdrop-blur-md border-r border-dark-outline-variant/40 flex flex-col">
        <div className="px-gutter-md pt-gutter-md pb-gutter-sm border-b border-dark-outline-variant/30">
          <div className="flex items-center justify-between gap-2 mb-gutter-sm">
            <h2 className="font-title text-title-sm text-dark-on-surface whitespace-nowrap">Repository Explorer</h2>
            <span className="font-mono text-mono-xs text-dark-outline tabular-nums whitespace-nowrap">
              {graphData.nodes.length} · {folderCount}
            </span>
          </div>

          <div className="relative flex items-center mb-gutter-sm">
            <span className="material-symbols-outlined text-[14px] text-dark-outline absolute left-2.5 pointer-events-none" aria-hidden="true">filter_list</span>
            <input
              type="search"
              placeholder="Filter files..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2 py-1 rounded-full bg-dark-surface-container-lowest border border-dark-outline-variant/40 text-dark-on-surface font-body text-body-sm placeholder:text-dark-outline focus:border-dark-secondary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORY_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => setCategoryFilter(f.value)}
                className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                  categoryFilter === f.value
                    ? 'bg-dark-secondary text-dark-on-secondary font-medium'
                    : 'bg-dark-surface-container text-dark-on-surface-variant hover:bg-dark-surface-container-high'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-gutter-sm py-gutter-sm space-y-0.5">
          {graphData.nodes
            .filter(n => categoryFilter === 'all' || n.category === categoryFilter)
            .filter(n => !searchQuery || n.label.toLowerCase().includes(searchQuery.toLowerCase()))
            .map(node => {
              const col = CATEGORY_COLORS[node.category] ?? '#4A4455';
              const isSelected = node.id === selectedFileId;
              return (
                <button
                  key={node.id}
                  onClick={async () => {
                    setSelectedFileId(node.id);
                    if (currentRepo) {
                      try {
                        const info = await api.getFile(currentRepo.id, node.id);
                        setSelectedFileInfo(info);
                      } catch { /* ignore */ }
                    }
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                    isSelected
                      ? 'bg-dark-primary-container/25 border border-dark-primary/30'
                      : 'hover:bg-dark-surface-container border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: col }} />
                  <span className="font-mono text-mono-xs text-dark-on-surface-variant truncate">{node.label}</span>
                </button>
              );
            })}
        </div>

        <div className="px-gutter-md py-gutter-sm border-t border-dark-outline-variant/30 bg-dark-surface-container/50 flex items-center justify-between text-dark-outline font-mono text-mono-xs tabular-nums">
          <span>{graphData.nodes.length} files · {folderCount} modules</span>
          <span className="text-dark-secondary">TS 5.4</span>
        </div>
      </aside>

      {/* Main graph */}
      <main className="flex-1 relative overflow-hidden graph-grid-bg">
        {/* Top bar: mode toggle + impact summary */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-3 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-full bg-dark-surface-container-high/80 backdrop-blur-md border border-dark-outline-variant/50">
            <button
              onClick={() => { setImpactMode(false); setImpactSummary(null); }}
              className={`flex items-center gap-1.5 px-gutter-md py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap ${
                !impactMode ? 'bg-dark-secondary text-dark-on-secondary font-semibold' : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">hub</span>
              <span>Dependency Graph</span>
            </button>
            <button
              onClick={() => impactSummary ? setImpactMode(true) : setActiveView('impact')}
              className={`flex items-center gap-1.5 px-gutter-md py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap ${
                impactMode ? 'bg-dark-secondary text-dark-on-secondary font-semibold' : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">bolt</span>
              <span>Change Impact</span>
            </button>
          </div>

          {impactMode && impactSummary && (
            <div className="pointer-events-auto px-4 py-2 rounded-xl bg-dark-surface-container-high/80 backdrop-blur-md border border-impact-changed/40 flex items-center gap-4">
              <div className="flex items-center gap-2 pr-4 border-r border-dark-outline-variant/40">
                <span className="w-2 h-2 rounded-full bg-impact-changed" />
                <div>
                  <div className="font-label text-[11px] text-dark-outline">Changed</div>
                  <div className="font-mono text-[12px] text-dark-on-surface font-semibold">{impactSummary.changed_file_path.split('/').pop()}</div>
                </div>
              </div>
              <div className="flex items-center gap-4 tabular-nums">
                {[
                  { label: 'Direct', val: impactSummary.directly_affected.length, color: 'text-impact-direct' },
                  { label: 'Indirect', val: impactSummary.indirectly_affected.length, color: 'text-impact-indirect' },
                  { label: 'Tests', val: impactSummary.related_tests.length, color: 'text-dark-secondary' },
                ].map(({ label, val, color }) => (
                  <div key={label}>
                    <div className="font-label text-[11px] text-dark-outline">{label}</div>
                    <div className={`font-mono text-[14px] font-semibold ${color}`}>{val}</div>
                  </div>
                ))}
                <div className="pl-3 border-l border-dark-outline-variant/40">
                  <div className="font-label text-[11px] text-dark-outline">Risk</div>
                  <span className={`font-label text-[11px] font-semibold ${
                    impactSummary.risk_level === 'Critical' ? 'text-dark-error'
                    : impactSummary.risk_level === 'High' ? 'text-impact-broken'
                    : impactSummary.risk_level === 'Medium' ? 'text-impact-indirect'
                    : 'text-status-success'
                  }`}>{impactSummary.risk_level}</span>
                </div>
              </div>
              <button
                onClick={() => setActiveView('impact')}
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-dark-secondary/20 text-dark-secondary font-label text-[11px] hover:bg-dark-secondary/30 transition-colors"
              >
                Details <ChevronRight size={11} />
              </button>
            </div>
          )}
        </div>

        {/* Graph container */}
        <div ref={containerRef} className="w-full h-full" />

        {layoutRunning && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-dark-surface-container-high/80 backdrop-blur-sm border border-dark-outline-variant/40">
            <div className="flex items-center gap-2 font-mono text-[11px] text-dark-outline">
              <span className="w-2 h-2 rounded-full bg-dark-secondary animate-pulse" />
              Computing layout...
            </div>
          </div>
        )}

        {/* Tooltip */}
        {tooltip && (
          <div
            className="absolute z-50 pointer-events-none px-3 py-2 rounded-lg bg-dark-surface-container-high/95 backdrop-blur-sm border border-dark-outline-variant/50 shadow-xl"
            style={{ left: tooltip.x + 16, top: tooltip.y - 56 }}
          >
            <div className="font-mono text-[12px] text-dark-on-surface font-semibold">{tooltip.node.label}</div>
            <div className="font-mono text-[10px] text-dark-outline mt-0.5 max-w-[200px] truncate">{tooltip.node.path}</div>
            <div className="flex items-center gap-3 mt-1">
              <span className="font-label text-[11px] text-dark-secondary">{tooltip.node.category}</span>
              <span className="font-mono text-[10px] text-dark-outline">↓{tooltip.node.in_count} ↑{tooltip.node.out_count}</span>
            </div>
          </div>
        )}

        <GraphLegend />

        {showMinimap && mini && (
          <div className="absolute bottom-gutter-md right-gutter-md z-20 w-[148px] h-[96px] rounded-xl bg-dark-surface-container-high/80 backdrop-blur-md border border-dark-outline-variant/50 overflow-hidden p-1.5">
            <div className="flex items-center justify-between mb-1 px-0.5">
              <span className="font-mono text-mono-xs text-dark-outline">MINIMAP</span>
              <span className="font-mono text-mono-xs text-dark-secondary tabular-nums">{mini.nodes.length}</span>
            </div>
            <svg
              viewBox={`${mini.box.x1 - 90} ${mini.box.y1 - 90} ${Math.max(mini.box.x2 - mini.box.x1, 10) + 180} ${Math.max(mini.box.y2 - mini.box.y1, 10) + 180}`}
              className="w-full h-[62px] bg-dark-surface-container-lowest rounded-sm"
            >
              {mini.nodes.map((n, i) => (
                <rect key={i} x={n.x - 75} y={n.y - 22} width={150} height={44} rx={8} fill={n.color} fillOpacity={0.85} />
              ))}
            </svg>
          </div>
        )}

        <GraphControls
          onZoomIn={() => { const c = cyRef.current; if (c) { c.zoom(c.zoom() * 1.25); setZoom(c.zoom()); } }}
          onZoomOut={() => { const c = cyRef.current; if (c) { c.zoom(c.zoom() / 1.25); setZoom(c.zoom()); } }}
          onFit={() => { cyRef.current?.fit(undefined, 50); }}
          onResetLayout={() => { if (cyRef.current) runLayout(cyRef.current); }}
          zoomLevel={zoom}
        />
      </main>

      {/* Right: inspector */}
      <aside className={`${inspectorOpen ? 'w-72' : 'w-0'} shrink-0 bg-dark-surface-container-low/80 backdrop-blur-md border-l border-dark-outline-variant/40 transition-all duration-150 overflow-hidden flex flex-col`}>
        <div className="flex items-center justify-between px-3 py-2 border-b border-dark-outline-variant/30">
          <span className="font-title font-semibold text-[13px] text-dark-on-surface">Inspector</span>
          <button onClick={() => setInspectorOpen(false)} className="text-dark-outline hover:text-dark-on-surface">
            <X size={14} />
          </button>
        </div>
        <div className="flex-1 overflow-hidden">
          <FileInspector />
        </div>
      </aside>

      {!inspectorOpen && (
        <button
          onClick={() => setInspectorOpen(true)}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-30 w-6 h-16 flex items-center justify-center rounded-l-lg bg-dark-surface-container-high border border-dark-outline-variant/40 text-dark-outline hover:text-dark-on-surface hover:bg-dark-surface-container-highest transition-colors"
        >
          <ChevronRight size={12} />
        </button>
      )}
    </div>
  );
}
