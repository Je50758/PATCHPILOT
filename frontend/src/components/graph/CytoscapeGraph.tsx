import React, { useEffect, useRef, useCallback, useState } from 'react';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import { useAppStore } from '../../store/appStore';
import type { GraphData, ImpactSummary } from '../../types/api';
import { CATEGORY_COLORS, CATEGORY_SHAPES, IMPACT_COLORS } from '../../utils/graphUtils';

// Register elk layout if available
let elkRegistered = false;
async function registerElk() {
  if (elkRegistered) return;
  try {
    const elk = await import('cytoscape-elk');
    cytoscape.use(elk.default);
    elkRegistered = true;
  } catch {
    // elk not available, fall back to cose
  }
}

interface Props {
  graphData: GraphData;
  onNodeClick: (nodeId: string) => void;
}

function buildElements(
  graphData: GraphData,
  categoryFilter: string,
  impactMode: boolean,
  impactSummary: ImpactSummary | null,
  searchQuery: string,
): ElementDefinition[] {
  const elements: ElementDefinition[] = [];

  const affectedSet = new Set<string>();
  const directSet = new Set<string>();
  const indirectSet = new Set<string>();
  const testSet = new Set<string>();
  let changedId = '';

  if (impactMode && impactSummary) {
    changedId = impactSummary.changed_file_id;
    affectedSet.add(changedId);
    impactSummary.directly_affected.forEach((f) => { directSet.add(f.file_id); affectedSet.add(f.file_id); });
    impactSummary.indirectly_affected.forEach((f) => { indirectSet.add(f.file_id); affectedSet.add(f.file_id); });
    impactSummary.related_tests.forEach((f) => { testSet.add(f.file_id); affectedSet.add(f.file_id); });
  }

  for (const node of graphData.nodes) {
    if (categoryFilter !== 'all' && node.category !== categoryFilter) continue;

    const baseColor = CATEGORY_COLORS[node.category] ?? '#4A4455';
    let color = baseColor;
    let opacity = 1;
    let borderWidth = 1.5;
    let borderColor = baseColor + '80';

    if (impactMode && impactSummary) {
      if (node.id === changedId) {
        color = IMPACT_COLORS.changed;
        borderWidth = 2.5;
        borderColor = IMPACT_COLORS.changed;
      } else if (directSet.has(node.id)) {
        color = IMPACT_COLORS.direct;
        borderWidth = 2;
        borderColor = IMPACT_COLORS.direct;
      } else if (indirectSet.has(node.id)) {
        color = IMPACT_COLORS.indirect;
        borderWidth = 2;
        borderColor = IMPACT_COLORS.indirect;
      } else if (testSet.has(node.id)) {
        color = IMPACT_COLORS.test;
        borderWidth = 2;
        borderColor = IMPACT_COLORS.test;
      } else {
        opacity = 0.25;
        color = '#4A4455';
        borderColor = '#4A4455';
      }
    }

    const isSearchMatch = searchQuery
      ? node.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.path.toLowerCase().includes(searchQuery.toLowerCase())
      : true;

    if (searchQuery && !isSearchMatch) {
      opacity = Math.min(opacity, 0.2);
    }

    const shape = CATEGORY_SHAPES[node.category] ?? 'rectangle';

    elements.push({
      group: 'nodes',
      data: {
        id: node.id,
        label: node.label,
        category: node.category,
        path: node.path,
        file_type: node.file_type,
        is_test: node.is_test,
        in_count: node.incoming_count,
        out_count: node.outgoing_count,
        exports: node.exports,
        color,
        borderColor,
        borderWidth,
        opacity,
        shape,
      },
    });
  }

  for (const edge of graphData.edges) {
    // Only add edge if both nodes are in elements
    const hasSource = elements.some((el) => el.data.id === edge.source);
    const hasTarget = elements.some((el) => el.data.id === edge.target);
    if (!hasSource || !hasTarget) continue;

    let edgeColor = '#4A4455';
    let edgeOpacity = 0.5;
    let edgeWidth = 1.5;

    if (impactMode && impactSummary) {
      const srcIsChanged = edge.source === changedId || directSet.has(edge.source);
      const tgtIsChanged = edge.target === changedId || directSet.has(edge.target);
      if (edge.source === changedId || edge.target === changedId) {
        edgeColor = IMPACT_COLORS.changed;
        edgeOpacity = 0.9;
        edgeWidth = 2;
      } else if (directSet.has(edge.source) || directSet.has(edge.target)) {
        edgeColor = IMPACT_COLORS.direct;
        edgeOpacity = 0.8;
        edgeWidth = 1.8;
      } else if (indirectSet.has(edge.source) || indirectSet.has(edge.target)) {
        edgeColor = IMPACT_COLORS.indirect;
        edgeOpacity = 0.65;
        edgeWidth = 1.5;
      } else if (testSet.has(edge.source) || testSet.has(edge.target)) {
        edgeColor = IMPACT_COLORS.test;
        edgeOpacity = 0.65;
      } else {
        edgeOpacity = 0.1;
      }
    }

    elements.push({
      group: 'edges',
      data: {
        id: `${edge.source}--${edge.target}`,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        kind: edge.kind,
        edgeColor,
        edgeOpacity,
        edgeWidth,
      },
    });
  }

  return elements;
}

export function CytoscapeGraph({ graphData, onNodeClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const {
    categoryFilter, impactMode, impactSummary,
    showLabels, graphLayout, searchQuery,
    selectedFileId,
  } = useAppStore();

  const [layoutRunning, setLayoutRunning] = useState(false);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; label: string; path: string; category: string } | null>(null);

  const runLayout = useCallback(async (cy: Core, layout: string) => {
    setLayoutRunning(true);
    
    let layoutConfig: cytoscape.LayoutOptions;
    
    if (layout === 'breadthfirst') {
      layoutConfig = {
        name: 'breadthfirst',
        directed: true,
        padding: 40,
        spacingFactor: 1.4,
        animate: true,
        animationDuration: 500,
      } as cytoscape.LayoutOptions;
    } else if (layout === 'circle') {
      layoutConfig = {
        name: 'circle',
        padding: 40,
        animate: true,
        animationDuration: 500,
      } as cytoscape.LayoutOptions;
    } else if (layout === 'grid') {
      layoutConfig = {
        name: 'grid',
        padding: 40,
        animate: true,
        animationDuration: 500,
        rows: Math.ceil(Math.sqrt(graphData.nodes.length)),
      } as cytoscape.LayoutOptions;
    } else {
      // Default: cose (force-directed)
      layoutConfig = {
        name: 'cose',
        animate: true,
        animationDuration: 800,
        padding: 40,
        nodeRepulsion: () => 8000,
        idealEdgeLength: () => 100,
        edgeElasticity: () => 100,
        gravity: 0.3,
        numIter: 1000,
        initialTemp: 200,
        coolingFactor: 0.95,
        minTemp: 1,
        randomize: false,
      } as cytoscape.LayoutOptions;
    }

    return new Promise<void>((resolve) => {
      const l = cy.layout(layoutConfig);
      l.on('layoutstop', () => { setLayoutRunning(false); resolve(); });
      l.run();
    });
  }, [graphData.nodes.length]);

  // Initialize Cytoscape
  useEffect(() => {
    if (!containerRef.current) return;

    const elements = buildElements(graphData, categoryFilter, impactMode, impactSummary, searchQuery);

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            'background-opacity': 0.15,
            'border-color': 'data(borderColor)',
            'border-width': 'data(borderWidth)' as unknown as number,
            'border-opacity': 1,
            'shape': 'ellipse',
            'width': 36,
            'height': 36,
            'label': showLabels ? 'data(label)' : '',
            'font-family': '"Source Code Pro", monospace',
            'font-size': 10,
            'color': '#CCC3D8',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-max-width': '100px',
            'text-wrap': 'ellipsis',
            'opacity': 1,
            'z-index': 10,
          },
        },
        {
          selector: 'node:selected',
          style: {
            'border-color': '#4CD7F6',
            'border-width': 3,
            'background-opacity': 0.35,
            'z-index': 100,
          },
        },
        {
          selector: 'node:active',
          style: { 'overlay-opacity': 0.1 },
        },
        {
          selector: 'edge',
          style: {
            'width': 'data(edgeWidth)' as unknown as number,
            'line-color': 'data(edgeColor)',
            'line-opacity': 1,
            'target-arrow-color': 'data(edgeColor)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.8,
            'curve-style': 'bezier',
            'opacity': 1,
          },
        },
        {
          selector: 'edge:selected',
          style: {
            'line-color': '#4CD7F6',
            'target-arrow-color': '#4CD7F6',
            'width': 2.5,
            'opacity': 1,
          },
        },
        {
          selector: '.highlighted',
          style: {
            'background-opacity': 0.4,
            'border-width': 3,
            'z-index': 50,
          },
        },
        {
          selector: '.dimmed',
          style: { 'opacity': 0.1 },
        },
      ],
      layout: { name: 'preset' },
      minZoom: 0.1,
      maxZoom: 4,
      boxSelectionEnabled: false,
      autounselectify: false,
    });

    cyRef.current = cy;

    // Events
    cy.on('tap', 'node', (evt) => {
      const nodeId = evt.target.id() as string;
      onNodeClick(nodeId);
    });

    cy.on('mouseover', 'node', (evt) => {
      const node = evt.target;
      const pos = node.renderedPosition();
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setTooltip({
        x: pos.x,
        y: pos.y - 20,
        label: node.data('label') as string,
        path: node.data('path') as string,
        category: node.data('category') as string,
      });
    });

    cy.on('mouseout', 'node', () => setTooltip(null));
    cy.on('pan zoom', () => setTooltip(null));

    // Run layout
    runLayout(cy, graphLayout);

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphData, categoryFilter]);

  // Update styles without full rebuild when impact/labels change
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const elements = buildElements(graphData, categoryFilter, impactMode, impactSummary, searchQuery);
    cy.batch(() => {
      elements.forEach((el) => {
        if (el.group === 'nodes') {
          const node = cy.getElementById(el.data.id as string);
          if (node.length) {
            node.data('color', el.data.color);
            node.data('borderColor', el.data.borderColor);
            node.data('borderWidth', el.data.borderWidth);
            node.data('opacity', el.data.opacity);
          }
        }
        if (el.group === 'edges') {
          const edge = cy.getElementById(el.data.id as string);
          if (edge.length) {
            edge.data('edgeColor', el.data.edgeColor);
            edge.data('edgeOpacity', el.data.edgeOpacity);
          }
        }
      });
    });
    cy.style().update();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [impactMode, impactSummary, searchQuery]);

  // Update labels
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().style('label', showLabels ? 'data(label)' : '');
  }, [showLabels]);

  // Highlight selected node
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().removeClass('selected-highlight');
    if (selectedFileId) {
      const node = cy.getElementById(selectedFileId);
      if (node.length) {
        node.select();
        cy.animate({ fit: { eles: node, padding: 80 }, duration: 400 });
      }
    }
  }, [selectedFileId]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full graph-grid-bg" />
      {layoutRunning && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-dark-surface-container-high/80 backdrop-blur-sm border border-dark-outline-variant/40 text-dark-outline font-mono text-[11px] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-dark-secondary animate-pulse" />
          Computing layout...
        </div>
      )}
      {tooltip && (
        <div
          className="absolute z-50 pointer-events-none px-3 py-2 rounded-lg bg-dark-surface-container-high/95 backdrop-blur-sm border border-dark-outline-variant/50 shadow-xl max-w-xs"
          style={{ left: tooltip.x + 12, top: tooltip.y - 48 }}
        >
          <div className="font-mono text-[12px] text-dark-on-surface font-semibold">{tooltip.label}</div>
          <div className="font-mono text-[10px] text-dark-outline mt-0.5 truncate">{tooltip.path}</div>
          <div className="font-label text-[11px] text-dark-secondary mt-0.5">{tooltip.category}</div>
        </div>
      )}
    </div>
  );
}

// Expose zoom controls via a custom hook
export function useCytoscapeControls(cyRef: React.MutableRefObject<Core | null>) {
  const zoomIn = () => cyRef.current?.zoom({ level: (cyRef.current.zoom() * 1.2), renderedPosition: { x: 0, y: 0 } });
  const zoomOut = () => cyRef.current?.zoom({ level: (cyRef.current.zoom() / 1.2), renderedPosition: { x: 0, y: 0 } });
  const fit = () => cyRef.current?.fit(undefined, 40);
  const reset = () => { cyRef.current?.reset(); };
  return { zoomIn, zoomOut, fit, reset };
}
