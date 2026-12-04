import React from 'react';
import { useAppStore } from '../../store/appStore';

export function GraphLegend() {
  const { impactMode } = useAppStore();

  if (!impactMode) {
    return (
      <div className="absolute bottom-4 left-4 z-20 px-3 py-2 rounded-xl bg-dark-surface-container-high/80 backdrop-blur-md border border-dark-outline-variant/50">
        <div className="text-dark-outline font-mono text-[10px] mb-1.5 uppercase tracking-wider">Node Types</div>
        <div className="flex flex-col gap-1">
          {[
            { color: '#4CD7F6', label: 'Component' },
            { color: '#8B5CF6', label: 'Service' },
            { color: '#D2BBFF', label: 'Hook' },
            { color: '#F59E0B', label: 'Utility' },
            { color: '#03B5D3', label: 'API' },
            { color: '#10B981', label: 'Test' },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <span className="font-label text-[11px] text-dark-on-surface-variant">{label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="absolute bottom-16 left-gutter-md z-20 px-gutter-md py-gutter-sm rounded-xl bg-dark-surface-container-high/80 backdrop-blur-md border border-dark-outline-variant/50 flex flex-wrap items-center gap-gutter-md">
      {[
        { color: '#8B5CF6', label: 'Changed' },
        { color: '#F97316', label: 'Direct' },
        { color: '#F59E0B', label: 'Indirect' },
        { color: '#4CD7F6', label: 'Tests' },
        { color: '#4A4455', label: 'Safe' },
      ].map(({ color, label }) => (
        <div key={label} className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="font-label text-[11px] text-dark-on-surface">{label}</span>
        </div>
      ))}
    </div>
  );
}
