import React, { useEffect } from 'react';
import { TopNav } from './components/layout/TopNav';
import { OverviewPage } from './pages/OverviewPage';
import { GraphPage } from './pages/GraphPage';
import { InspectorPage } from './pages/InspectorPage';
import { ImpactPage } from './pages/ImpactPage';
import { InsightsPage } from './pages/InsightsPage';
import { ReportPage } from './pages/ReportPage';
import { useAppStore } from './store/appStore';
import { api } from './services/api';

export default function App() {
  const { activeView, setRepositories } = useAppStore();

  useEffect(() => {
    api.listRepositories()
      .then(setRepositories)
      .catch(() => { /* backend may not be running yet */ });
  }, [setRepositories]);

  const isOverview = activeView === 'overview';

  const renderView = () => {
    switch (activeView) {
      case 'overview':  return <OverviewPage />;
      case 'graph':     return <GraphPage />;
      case 'inspector': return <InspectorPage />;
      case 'impact':    return <ImpactPage />;
      case 'insights':  return <InsightsPage />;
      case 'report':    return <ReportPage />;
      default:          return <OverviewPage />;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-dark-surface-container-lowest text-dark-on-surface overflow-hidden">
      {/*
        On the overview/hero page the TopNav floats inside the full-bleed
        background image, so we render it INSIDE OverviewPage (z-30 absolute).
        On every other page we render it here as a normal in-flow header.
      */}
      {!isOverview && <TopNav />}

      {/* Views swap directly: an opacity animation here previously left the
          incoming view stuck at opacity 0 (blank screen) after navigation. */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {renderView()}
      </div>
    </div>
  );
}
