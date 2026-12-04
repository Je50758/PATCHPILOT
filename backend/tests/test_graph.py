"""Tests for graph analysis engine."""
from __future__ import annotations

import pytest
from app.services.graph import (
    build_graph, get_graph_data, find_circular_dependencies,
    compute_impact, find_dependency_path, compute_risk_score,
    get_architecture_insights,
)
from app.models.schemas import FileInfo, FileType, ModuleCategory


def _make_file(file_id: str, imports=None, is_test=False, category=ModuleCategory.service) -> FileInfo:
    return FileInfo(
        id=file_id,
        name=file_id.split("/")[-1],
        path=file_id,
        file_type=FileType.typescript,
        category=category,
        imports=imports or [],
        exports=[],
        is_test=is_test,
    )


class TestBuildGraph:
    def test_builds_nodes(self):
        files = {
            "src/A.ts": _make_file("src/A.ts"),
            "src/B.ts": _make_file("src/B.ts"),
        }
        G = build_graph(files)
        assert "src/A.ts" in G.nodes
        assert "src/B.ts" in G.nodes

    def test_builds_edges(self):
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts"),
        }
        G = build_graph(files)
        assert G.has_edge("src/A.ts", "src/B.ts")

    def test_ignores_missing_imports(self):
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/NonExistent.ts"]),
        }
        G = build_graph(files)
        assert not G.has_edge("src/A.ts", "src/NonExistent.ts")


class TestCircularDependencies:
    def test_detects_cycle(self):
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/A.ts"]),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) >= 1

    def test_no_cycle(self):
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/C.ts": _make_file("src/C.ts"),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) == 0

    def test_simple_cycle(self):
        """A -> B -> A forms a simple 2-node cycle."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/A.ts"]),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) == 1
        cycle = cycles[0]
        assert len(cycle) == 2
        assert set(cycle) == {"src/A.ts", "src/B.ts"}

    def test_complex_cycle(self):
        """A -> B -> C -> A forms a 3-node cycle."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/C.ts": _make_file("src/C.ts", imports=["src/A.ts"]),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) == 1
        assert len(cycles[0]) == 3
        assert set(cycles[0]) == {"src/A.ts", "src/B.ts", "src/C.ts"}

    def test_self_reference(self):
        """A imports itself — a 1-node cycle."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/A.ts"]),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) == 1
        assert cycles[0] == ["src/A.ts"]

    def test_no_cycle_linear(self):
        """A -> B -> C -> D — a linear chain, no cycle."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/C.ts": _make_file("src/C.ts", imports=["src/D.ts"]),
            "src/D.ts": _make_file("src/D.ts"),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) == 0

    def test_multiple_independent_cycles(self):
        """A <-> B and C <-> D are two separate cycles."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/A.ts"]),
            "src/C.ts": _make_file("src/C.ts", imports=["src/D.ts"]),
            "src/D.ts": _make_file("src/D.ts", imports=["src/C.ts"]),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        assert len(cycles) == 2
        cycle_sets = [frozenset(c) for c in cycles]
        assert frozenset({"src/A.ts", "src/B.ts"}) in cycle_sets
        assert frozenset({"src/C.ts", "src/D.ts"}) in cycle_sets

    def test_deterministic_cycle_order(self):
        """find_circular_dependencies returns the same result on repeated calls."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/C.ts": _make_file("src/C.ts", imports=["src/A.ts"]),
            "src/D.ts": _make_file("src/D.ts", imports=["src/E.ts"]),
            "src/E.ts": _make_file("src/E.ts", imports=["src/D.ts"]),
        }
        G = build_graph(files)
        cycles_first = find_circular_dependencies(G)
        cycles_second = find_circular_dependencies(G)
        # Same number and same content on each call
        assert len(cycles_first) == len(cycles_second)
        for c1, c2 in zip(cycles_first, cycles_second):
            assert set(c1) == set(c2)


class TestComputeImpact:
    def setup_chain(self):
        """C is changed. B imports C (direct). A imports B (indirect)."""
        files = {
            "src/C.ts": _make_file("src/C.ts"),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
        }
        return build_graph(files)

    def test_direct_impact(self):
        G = self.setup_chain()
        direct, transitive = compute_impact(G, "src/C.ts")
        assert "src/B.ts" in direct

    def test_transitive_impact(self):
        G = self.setup_chain()
        direct, transitive = compute_impact(G, "src/C.ts")
        assert "src/A.ts" in transitive

    def test_changed_file_not_in_affected(self):
        G = self.setup_chain()
        direct, transitive = compute_impact(G, "src/C.ts")
        assert "src/C.ts" not in direct
        assert "src/C.ts" not in transitive

    def test_leaf_has_no_impact(self):
        """Changing a file nobody imports affects nobody."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts"),
        }
        G = build_graph(files)
        direct, transitive = compute_impact(G, "src/A.ts")
        assert len(direct) == 0
        assert len(transitive) == 0

    def test_nonexistent_file(self):
        files = {"src/A.ts": _make_file("src/A.ts")}
        G = build_graph(files)
        direct, transitive = compute_impact(G, "src/NonExistent.ts")
        assert direct == {}
        assert transitive == {}

    def test_depth_1_direct(self):
        """Direct dependency should have depth 1."""
        files = {
            "src/C.ts": _make_file("src/C.ts"),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
        }
        G = build_graph(files)
        direct, indirect = compute_impact(G, "src/C.ts")
        assert "src/B.ts" in direct
        assert direct["src/B.ts"] == 1

    def test_depth_2_transitive(self):
        """C <- B <- A. Changing C: B depth 1, A depth 2."""
        files = {
            "src/C.ts": _make_file("src/C.ts"),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
        }
        G = build_graph(files)
        direct, indirect = compute_impact(G, "src/C.ts")
        assert direct["src/B.ts"] == 1
        assert "src/A.ts" in indirect
        assert indirect["src/A.ts"] == 2

    def test_depth_3_chain(self):
        """D <- C <- B <- A. Changing D: C=1, B=2, A=3."""
        files = {
            "src/D.ts": _make_file("src/D.ts"),
            "src/C.ts": _make_file("src/C.ts", imports=["src/D.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
        }
        G = build_graph(files)
        direct, indirect = compute_impact(G, "src/D.ts")
        assert direct["src/C.ts"] == 1
        assert indirect["src/B.ts"] == 2
        assert indirect["src/A.ts"] == 3

    def test_multiple_paths_shortest(self):
        """C <- B <- A and C <- A. A has two paths to C, shortest is 1."""
        files = {
            "src/C.ts": _make_file("src/C.ts"),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts", "src/C.ts"]),
        }
        G = build_graph(files)
        direct, indirect = compute_impact(G, "src/C.ts")
        # A imports C directly, so it's direct depth 1
        assert direct["src/A.ts"] == 1
        assert direct["src/B.ts"] == 1

    def test_cycle_no_infinite_loop(self):
        """A <-> B circular. Changing A: B is direct depth 1, no infinite loop."""
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/A.ts"]),
        }
        G = build_graph(files)
        direct, indirect = compute_impact(G, "src/A.ts")
        assert "src/B.ts" in direct
        assert direct["src/B.ts"] == 1
        # A is not in its own affected set
        assert "src/A.ts" not in direct
        assert "src/A.ts" not in indirect


class TestDependencyPath:
    def test_finds_path(self):
        files = {
            "src/C.ts": _make_file("src/C.ts"),
            "src/B.ts": _make_file("src/B.ts", imports=["src/C.ts"]),
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
        }
        G = build_graph(files)
        path = find_dependency_path(G, "src/A.ts", "src/C.ts")
        assert path == ["src/A.ts", "src/B.ts", "src/C.ts"]

    def test_no_path_returns_empty(self):
        files = {
            "src/A.ts": _make_file("src/A.ts"),
            "src/B.ts": _make_file("src/B.ts"),
        }
        G = build_graph(files)
        path = find_dependency_path(G, "src/A.ts", "src/B.ts")
        assert path == []


class TestRiskScore:
    def test_low_risk_isolated(self):
        files = {
            "src/A.ts": _make_file("src/A.ts"),
        }
        G = build_graph(files)
        score, explanation = compute_risk_score(G, "src/A.ts", set(), set(), set(), [])
        assert score < 20

    def test_higher_risk_many_dependents(self):
        # Create many files that import A
        files = {
            "src/A.ts": _make_file("src/A.ts"),
        }
        for i in range(8):
            fid = f"src/B{i}.ts"
            files[fid] = _make_file(fid, imports=["src/A.ts"])
        G = build_graph(files)
        direct, transitive = compute_impact(G, "src/A.ts")
        score, explanation = compute_risk_score(G, "src/A.ts", direct, transitive, set(), [])
        assert score >= 20  # Should be at least medium

    def test_cycle_increases_risk(self):
        files = {
            "src/A.ts": _make_file("src/A.ts", imports=["src/B.ts"]),
            "src/B.ts": _make_file("src/B.ts", imports=["src/A.ts"]),
        }
        G = build_graph(files)
        cycles = find_circular_dependencies(G)
        direct, transitive = compute_impact(G, "src/A.ts")
        score_with_cycle, _ = compute_risk_score(G, "src/A.ts", direct, transitive, set(), cycles)
        score_without, _ = compute_risk_score(G, "src/A.ts", direct, transitive, set(), [])
        assert score_with_cycle > score_without
