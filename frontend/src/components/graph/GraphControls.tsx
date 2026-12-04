import React from 'react';
import { useAppStore } from '../../store/appStore';

interface Props {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onResetLayout: () => void;
  zoomLevel: number;
}

function Icon({ name, className }: { name: string; className: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

const LAYOUTS = [
  { value: 'cose', label: 'Clustered' },
  { value: 'breadthfirst', label: 'Hierarchical' },
  { value: 'circle', label: 'Radial' },
  { value: 'grid', label: 'Grid' },
];

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'Component', label: 'Components' },
  { value: 'Service', label: 'Services' },
  { value: 'Utility', label: 'Utilities' },
  { value: 'Hook', label: 'Hooks' },
  { value: 'API', label: 'API' },
  { value: 'Test', label: 'Tests' },
];

/** Bottom-centre floating toolbar, matching the graph design's control bar. */
export function GraphControls({ onZoomIn, onZoomOut, onFit, onResetLayout, zoomLevel }: Props) {
  const {
    showLabels, setShowLabels,
    showMinimap, setShowMinimap,
    graphLayout, setGraphLayout,
    categoryFilter, setCategoryFilter,
  } = useAppStore();

  return (
    <div className="absolute bottom-gutter-md left-1/2 -translate-x-1/2 z-20 px-gutter-sm py-1 rounded-full bg-dark-surface-container-high/85 backdrop-blur-md border border-dark-outline-variant/50 flex items-center gap-1">
      <button
        onClick={onZoomOut}
        aria-label="Zoom out"
        className="w-7 h-7 rounded-full flex items-center justify-center text-dark-on-surface-variant hover:bg-dark-surface-container-highest hover:text-dark-on-surface"
      >
        <Icon name="remove" className="text-[17px]" />
      </button>
      <span className="font-mono text-mono-xs text-dark-on-surface w-10 text-center tabular-nums">
        {Math.round(zoomLevel * 100)}%
      </span>
      <button
        onClick={onZoomIn}
        aria-label="Zoom in"
        className="w-7 h-7 rounded-full flex items-center justify-center text-dark-on-surface-variant hover:bg-dark-surface-container-highest hover:text-dark-on-surface"
      >
        <Icon name="add" className="text-[17px]" />
      </button>

      <div className="w-px h-4 bg-dark-outline-variant/40 mx-1" />

      <button
        onClick={onFit}
        aria-label="Fit to screen"
        className="w-7 h-7 rounded-full flex items-center justify-center text-dark-on-surface-variant hover:bg-dark-surface-container-highest hover:text-dark-on-surface"
      >
        <Icon name="fit_screen" className="text-[17px]" />
      </button>
      <button
        onClick={onResetLayout}
        aria-label="Reset layout"
        className="w-7 h-7 rounded-full flex items-center justify-center text-dark-on-surface-variant hover:bg-dark-surface-container-highest hover:text-dark-on-surface"
      >
        <Icon name="restart_alt" className="text-[17px]" />
      </button>

      <div className="w-px h-4 bg-dark-outline-variant/40 mx-1" />

      <select
        value={graphLayout}
        onChange={(e) => setGraphLayout(e.target.value)}
        aria-label="Graph layout"
        className="h-7 pl-2 pr-6 rounded-full bg-dark-surface-container border border-dark-outline-variant/40 text-dark-on-surface font-label text-label-sm focus:border-dark-secondary focus:outline-none"
      >
        {LAYOUTS.map((l) => (
          <option key={l.value} value={l.value}>{l.label}</option>
        ))}
      </select>

      <select
        value={categoryFilter}
        onChange={(e) => setCategoryFilter(e.target.value)}
        aria-label="Filter by type"
        className="h-7 pl-2 pr-6 rounded-full bg-dark-surface-container border border-dark-outline-variant/40 text-dark-on-surface font-label text-label-sm focus:border-dark-secondary focus:outline-none"
      >
        {CATEGORIES.map((c) => (
          <option key={c.value} value={c.value}>{c.label}</option>
        ))}
      </select>

      <div className="w-px h-4 bg-dark-outline-variant/40 mx-1" />

      <button
        onClick={() => setShowLabels(!showLabels)}
        aria-label="Toggle dependency labels"
        className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
          showLabels
            ? 'bg-dark-primary-container/30 text-dark-primary border border-dark-primary/40'
            : 'text-dark-on-surface-variant hover:bg-dark-surface-container-highest'
        }`}
      >
        <Icon name="label" className="text-[16px]" />
      </button>
      <button
        onClick={() => setShowMinimap(!showMinimap)}
        aria-label="Toggle minimap"
        className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
          showMinimap
            ? 'bg-dark-primary-container/30 text-dark-primary border border-dark-primary/40'
            : 'text-dark-on-surface-variant hover:bg-dark-surface-container-highest'
        }`}
      >
        <Icon name="map" className="text-[16px]" />
      </button>
    </div>
  );
}
