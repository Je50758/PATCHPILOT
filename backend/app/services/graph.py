"""
Graph analysis engine using NetworkX.
Builds directed dependency graph, computes metrics, finds circular deps.

Edge direction: A -> B means "A imports B" (A depends on B).
For impact analysis, reverse traversal: find all files that depend on the changed file.
"""
from __future__ import annotations

import logging
from collections import deque
from typing import Dict, List, Optional, Set, Tuple

import networkx as nx

from ..models.schemas import (
    DependencyEdge, FileInfo, GraphData, GraphNode,
    ModuleCategory, FileType
)

logger = logging.getLogger(__name__)


def build_graph(file_infos: Dict[str, FileInfo]) -> nx.DiGraph:
    """
    Build a directed graph from file infos.
    Edge A -> B means: A imports B (A depends on B).
    """
    G = nx.DiGraph()
    
    # Add all nodes
    for file_id, info in file_infos.items():
        G.add_node(file_id, **{
            "name": info.name,
            "path": info.path,
            "file_type": info.file_type.value,
            "category": info.category.value,
            "is_test": info.is_test,
            "exports": info.exports,
        })

    # Add edges from imports
    for file_id, info in file_infos.items():
        for imported_path in info.imports:
            if imported_path in file_infos:
                G.add_edge(file_id, imported_path, label="imports", kind="runtime")

    # Mark test edges
    for file_id, info in file_infos.items():
        if info.is_test:
            for imported_path in info.imports:
                if imported_path in G and G.has_edge(file_id, imported_path):
                    G[file_id][imported_path]["kind"] = "test"

    return G


def get_graph_data(G: nx.DiGraph, file_infos: Dict[str, FileInfo]) -> GraphData:
    """Convert NetworkX graph to API response model."""
    nodes: List[GraphNode] = []
    edges: List[DependencyEdge] = []

    for node_id in G.nodes:
        info = file_infos.get(node_id)
        if not info:
            continue
        nodes.append(GraphNode(
            id=node_id,
            label=info.name,
            file_type=info.file_type,
            category=info.category,
            path=info.path,
            is_test=info.is_test,
            incoming_count=G.in_degree(node_id),
            outgoing_count=G.out_degree(node_id),
            exports=info.exports,
        ))

    for src, dst, data in G.edges(data=True):
        edges.append(DependencyEdge(
            source=src,
            target=dst,
            label=data.get("label", "imports"),
            kind=data.get("kind", "runtime"),
        ))

    return GraphData(
        nodes=nodes,
        edges=edges,
        total_files=len(nodes),
        total_edges=len(edges),
    )


def find_circular_dependencies(G: nx.DiGraph) -> List[List[str]]:
    """Return all simple cycles in the dependency graph."""
    try:
        cycles = list(nx.simple_cycles(G))
        return cycles
    except Exception as e:
        logger.error(f"Error finding cycles: {e}")
        return []


def compute_impact(G: nx.DiGraph, changed_file_id: str) -> Tuple[Dict[str, int], Dict[str, int]]:
    """
    Compute direct and transitive reverse dependents with shortest-path depths.

    If A imports B (edge A->B), and B changes, A is a direct dependent (depth 1).
    Uses BFS on the REVERSED graph so each node gets the shortest-path depth
    from the changed file.

    Returns:
        (directly_affected, transitively_affected)
        Each is a dict mapping file_id -> shortest-path depth (1-based).
        Neither dict includes the changed_file_id itself.
    """
    if changed_file_id not in G:
        return {}, {}

    # Reverse: edges now mean "is depended on by"
    R = G.reverse(copy=False)

    # BFS with (node, depth) tuples; first visit gives shortest path
    depths: Dict[str, int] = {}
    queue: deque = deque([(changed_file_id, 0)])
    visited: Set[str] = {changed_file_id}

    while queue:
        node, depth = queue.popleft()
        for neighbor in R.successors(node):
            if neighbor not in visited:
                visited.add(neighbor)
                depths[neighbor] = depth + 1
                queue.append((neighbor, depth + 1))

    direct = {fid: d for fid, d in depths.items() if d == 1}
    indirect = {fid: d for fid, d in depths.items() if d > 1}
    return direct, indirect


def find_dependency_path(G: nx.DiGraph, source: str, target: str) -> List[str]:
    """Find shortest dependency path from source to target using BFS."""
    try:
        path = nx.shortest_path(G, source=source, target=target)
        return path
    except (nx.NetworkXNoPath, nx.NodeNotFound):
        return []


def find_path_to_changed(G: nx.DiGraph, changed_file_id: str, dependent_file_id: str) -> List[str]:
    """Find path from dependent to changed file (reverse direction for display)."""
    path = find_dependency_path(G, dependent_file_id, changed_file_id)
    return path


def compute_risk_score(
    G: nx.DiGraph,
    changed_file_id: str,
    directly_affected: Dict[str, int],
    transitively_affected: Dict[str, int],
    related_tests: Set[str],
    cycles: List[List[str]],
) -> Tuple[float, str]:
    """
    Deterministic risk score from transparent rules.
    
    Scoring factors:
    - Number of directly affected files (weight: 2.0 per file, max 20)
    - Number of transitively affected files (weight: 0.5 per file, max 10)
    - Is the changed file part of a cycle? (+15)
    - In-degree of changed file (weight: 1.0 per dependent, max 10)
    - No test coverage for changed file? (+8)
    - Centrality of the changed file (weight: 10.0 for top-10% centrality)
    
    Score range: 0-100. Thresholds: Low <20, Medium 20-45, High 45-70, Critical >70.
    """
    score = 0.0
    reasons: List[str] = []

    direct_count = len(directly_affected)
    indirect_count = len(transitively_affected)
    in_deg = G.in_degree(changed_file_id) if changed_file_id in G else 0

    score += min(direct_count * 2.0, 20.0)
    if direct_count > 0:
        reasons.append(f"{direct_count} directly affected file(s)")

    score += min(indirect_count * 0.5, 10.0)
    if indirect_count > 5:
        reasons.append(f"{indirect_count} transitively affected files")

    score += min(in_deg * 1.0, 10.0)
    if in_deg > 3:
        reasons.append(f"high fan-in ({in_deg} dependents)")

    # Check if part of a cycle
    in_cycle = any(changed_file_id in cycle for cycle in cycles)
    if in_cycle:
        score += 15.0
        reasons.append("part of a circular dependency")

    # Check test coverage
    has_test = any(
        "test" in nid.lower() or "spec" in nid.lower()
        for nid in G.predecessors(changed_file_id)
        if changed_file_id in G
    ) if changed_file_id in G else False
    
    if not has_test and not any(t for t in related_tests):
        score += 8.0
        reasons.append("no test coverage detected")

    # Betweenness centrality (computed on a subgraph for speed)
    try:
        if len(G.nodes) > 0 and changed_file_id in G:
            centrality = nx.betweenness_centrality(G, normalized=True)
            c_val = centrality.get(changed_file_id, 0.0)
            all_vals = sorted(centrality.values(), reverse=True)
            top10_threshold = all_vals[max(0, len(all_vals) // 10)] if all_vals else 0.0
            if c_val >= top10_threshold and c_val > 0.01:
                score += 10.0
                reasons.append("high architectural centrality")
    except Exception:
        pass

    score = min(score, 100.0)

    if score < 20:
        level_str = "Low"
    elif score < 45:
        level_str = "Medium"
    elif score < 70:
        level_str = "High"
    else:
        level_str = "Critical"

    explanation = f"Risk score {score:.0f}/100. " + "; ".join(reasons) if reasons else f"Risk score {score:.0f}/100. Limited impact detected."
    return score, explanation


def get_architecture_insights(G: nx.DiGraph, file_infos: Dict[str, FileInfo], cycles: List[List[str]]) -> List[dict]:
    """Generate deterministic architecture insights from graph metrics."""
    insights = []
    idx = 0

    # 1. Circular dependencies
    for i, cycle in enumerate(cycles[:10]):  # cap at 10 for readability
        insights.append({
            "id": f"circular_{i}",
            "type": "circular_dep",
            "title": f"Circular Dependency ({len(cycle)} files)",
            "description": f"These files form a dependency cycle: {' → '.join(cycle)} → {cycle[0]}. Circular dependencies cause initialization order problems and make modules harder to test in isolation.",
            "affected_files": cycle,
            "severity": "critical" if len(cycle) > 2 else "warning",
            "recommendation": "Break the cycle by extracting shared logic into a new module that neither file imports.",
        })
        idx += 1

    # 2. High fan-out (a file imports many others)
    fan_out_threshold = max(5, len(G.nodes) // 5)
    for node_id in G.nodes:
        out_deg = G.out_degree(node_id)
        if out_deg >= fan_out_threshold:
            insights.append({
                "id": f"high_fan_out_{idx}",
                "type": "high_fan_out",
                "title": f"High Fan-Out: {file_infos[node_id].name if node_id in file_infos else node_id}",
                "description": f"This file imports {out_deg} other modules. High fan-out increases the risk that any upstream change will cascade through this file.",
                "affected_files": [node_id],
                "severity": "warning",
                "recommendation": "Consider grouping imports through a barrel/index file or splitting the module into smaller focused units.",
            })
            idx += 1

    # 3. High fan-in (many files import this one — architectural hotspot)
    fan_in_threshold = max(4, len(G.nodes) // 6)
    for node_id in G.nodes:
        in_deg = G.in_degree(node_id)
        if in_deg >= fan_in_threshold:
            info = file_infos.get(node_id)
            insights.append({
                "id": f"high_fan_in_{idx}",
                "type": "high_fan_in",
                "title": f"Architectural Hotspot: {info.name if info else node_id}",
                "description": f"{in_deg} modules depend on this file. It is a high-impact target — any change here will ripple widely.",
                "affected_files": [node_id],
                "severity": "warning",
                "recommendation": "Add comprehensive test coverage. Consider whether this module's responsibilities can be split.",
            })
            idx += 1

    # 4. Isolated files (no imports, no dependents)
    isolated = [n for n in G.nodes if G.in_degree(n) == 0 and G.out_degree(n) == 0]
    if isolated:
        info_names = [file_infos[n].name if n in file_infos else n for n in isolated[:5]]
        insights.append({
            "id": f"isolated_{idx}",
            "type": "isolated",
            "title": f"Isolated Files ({len(isolated)} found)",
            "description": f"These files have no imports and no dependents: {', '.join(info_names)}{'...' if len(isolated) > 5 else ''}. They may be dead code or entry points.",
            "affected_files": isolated[:20],
            "severity": "info",
            "recommendation": "Review whether isolated files are genuinely needed or can be removed.",
        })
        idx += 1

    # 5. Unresolved / missing imports (computed from scan)
    # (Reported indirectly via graph completeness — if file count << expected, note it)

    return insights
