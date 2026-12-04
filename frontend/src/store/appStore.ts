import { create } from 'zustand';
import type {
  RepositoryInfo, GraphData, FileInfo, ImpactSummary,
  ArchitectureInsights, RepositoryListItem,
} from '../types/api';

export type AppView = 'overview' | 'graph' | 'inspector' | 'impact' | 'insights' | 'report';

interface AppStore {
  // Repository
  repositories: RepositoryListItem[];
  currentRepo: RepositoryInfo | null;
  setCurrentRepo: (repo: RepositoryInfo | null) => void;
  setRepositories: (repos: RepositoryListItem[]) => void;

  // Graph
  graphData: GraphData | null;
  setGraphData: (data: GraphData | null) => void;

  // Selected node / file
  selectedFileId: string | null;
  setSelectedFileId: (id: string | null) => void;
  selectedFileInfo: FileInfo | null;
  setSelectedFileInfo: (info: FileInfo | null) => void;

  // Impact
  impactMode: boolean;
  setImpactMode: (on: boolean) => void;
  impactTarget: string | null;
  setImpactTarget: (id: string | null) => void;
  impactSummary: ImpactSummary | null;
  setImpactSummary: (s: ImpactSummary | null) => void;

  // Insights
  insights: ArchitectureInsights | null;
  setInsights: (i: ArchitectureInsights | null) => void;

  // UI state
  activeView: AppView;
  setActiveView: (v: AppView) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (o: boolean) => void;

  // Loading / errors
  loading: boolean;
  setLoading: (l: boolean) => void;
  error: string | null;
  setError: (e: string | null) => void;

  // Graph controls
  categoryFilter: string;
  setCategoryFilter: (f: string) => void;
  showLabels: boolean;
  setShowLabels: (s: boolean) => void;
  showMinimap: boolean;
  setShowMinimap: (s: boolean) => void;
  graphLayout: string;
  setGraphLayout: (l: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

export const useAppStore = create<AppStore>((set) => ({
  repositories: [],
  currentRepo: null,
  setCurrentRepo: (repo) => set({ currentRepo: repo }),
  setRepositories: (repos) => set({ repositories: repos }),

  graphData: null,
  setGraphData: (data) => set({ graphData: data }),

  selectedFileId: null,
  setSelectedFileId: (id) => set({ selectedFileId: id }),
  selectedFileInfo: null,
  setSelectedFileInfo: (info) => set({ selectedFileInfo: info }),

  impactMode: false,
  setImpactMode: (on) => set({ impactMode: on }),
  impactTarget: null,
  setImpactTarget: (id) => set({ impactTarget: id }),
  impactSummary: null,
  setImpactSummary: (s) => set({ impactSummary: s }),

  insights: null,
  setInsights: (i) => set({ insights: i }),

  activeView: 'overview',
  setActiveView: (v) => set({ activeView: v }),
  sidebarOpen: true,
  setSidebarOpen: (o) => set({ sidebarOpen: o }),

  loading: false,
  setLoading: (l) => set({ loading: l }),
  error: null,
  setError: (e) => set({ error: e }),

  categoryFilter: 'all',
  setCategoryFilter: (f) => set({ categoryFilter: f }),
  showLabels: true,
  setShowLabels: (s) => set({ showLabels: s }),
  showMinimap: true,
  setShowMinimap: (s) => set({ showMinimap: s }),
  graphLayout: 'cose',
  setGraphLayout: (l) => set({ graphLayout: l }),
  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),
}));
