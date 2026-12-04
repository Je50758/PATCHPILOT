"""Pydantic models for PATCHPILOT API."""
from __future__ import annotations
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from enum import Enum


class FileType(str, Enum):
    typescript = "typescript"
    javascript = "javascript"
    tsx = "tsx"
    jsx = "jsx"
    python = "python"
    unknown = "unknown"


class ModuleCategory(str, Enum):
    component = "Component"
    service = "Service"
    hook = "Hook"
    utility = "Utility"
    api = "API"
    model = "Model"
    test = "Test"
    entry = "Entry"
    controller = "Controller"
    repository = "Repository"
    data = "Data"
    unknown = "Unknown"


class RiskLevel(str, Enum):
    low = "Low"
    medium = "Medium"
    high = "High"
    critical = "Critical"


# ---- Request Models ----

class ScanRequest(BaseModel):
    repository_id: str


class ImpactRequest(BaseModel):
    file_id: str


# ---- Response Models ----

class FileInfo(BaseModel):
    id: str
    name: str
    path: str
    file_type: FileType
    category: ModuleCategory
    imports: List[str] = Field(default_factory=list)
    exports: List[str] = Field(default_factory=list)
    is_test: bool = False
    size_bytes: int = 0
    line_count: int = 0


class DependencyEdge(BaseModel):
    source: str
    target: str
    label: str = "imports"
    kind: str = "runtime"  # runtime | test | package


class GraphNode(BaseModel):
    id: str
    label: str
    file_type: FileType
    category: ModuleCategory
    path: str
    is_test: bool = False
    incoming_count: int = 0
    outgoing_count: int = 0
    exports: List[str] = Field(default_factory=list)


class GraphData(BaseModel):
    nodes: List[GraphNode]
    edges: List[DependencyEdge]
    total_files: int
    total_edges: int


class RepositoryInfo(BaseModel):
    id: str
    name: str
    branch: str = "main"
    scan_timestamp: Optional[str] = None
    total_files: int = 0
    total_modules: int = 0
    total_dependencies: int = 0
    test_file_count: int = 0
    circular_dependency_count: int = 0
    is_demo: bool = False
    source_type: str = "zip"  # zip | demo


class RepositoryListItem(BaseModel):
    id: str
    name: str
    scan_timestamp: Optional[str] = None
    total_files: int
    is_demo: bool = False


class ImpactedFile(BaseModel):
    file_id: str
    path: str
    name: str
    category: ModuleCategory
    impact_type: str  # changed | direct | indirect | test
    depth: int = 0
    dependency_path: List[str] = Field(default_factory=list)


class TestRecommendation(BaseModel):
    test_file_id: str
    test_path: str
    test_name: str
    reason: str
    priority: str  # high | medium | low
    covers_files: List[str] = Field(default_factory=list)


class ImpactSummary(BaseModel):
    changed_file_id: str
    changed_file_path: str
    directly_affected: List[ImpactedFile]
    indirectly_affected: List[ImpactedFile]
    related_tests: List[ImpactedFile]
    test_recommendations: List[TestRecommendation]
    total_affected: int
    max_depth: int
    risk_level: RiskLevel
    risk_score: float
    risk_explanation: str


class ArchitectureInsight(BaseModel):
    id: str
    type: str  # circular_dep | high_fan_out | high_fan_in | isolated | hotspot | unresolved
    title: str
    description: str
    affected_files: List[str]
    severity: str  # info | warning | critical
    recommendation: str


class ArchitectureInsights(BaseModel):
    insights: List[ArchitectureInsight]
    summary: str
    total_issues: int
    critical_count: int
    warning_count: int


class ReportData(BaseModel):
    repository: RepositoryInfo
    graph_summary: Dict[str, Any]
    impact_summary: Optional[ImpactSummary] = None
    insights: Optional[ArchitectureInsights] = None
    generated_at: str
    version: str = "1.0.0"


class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
    version: str
    uptime_seconds: float
