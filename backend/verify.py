#!/usr/bin/env python
"""Quick verification script for PATCHPILOT backend."""
import urllib.request
import json
import sys

BASE = "http://localhost:8000"

def get(path):
    r = urllib.request.urlopen(f"{BASE}{path}")
    return json.loads(r.read())

def post(path, body):
    data = json.dumps(body).encode()
    req = urllib.request.Request(f"{BASE}{path}", data=data, headers={"Content-Type": "application/json"})
    r = urllib.request.urlopen(req)
    return json.loads(r.read())

# 1. Health
h = get("/api/health")
print(f"[OK] Health: {h['status']} v{h['version']}")

# 2. List repos
repos = get("/api/repositories")
print(f"[OK] Repositories: {len(repos)} found")

# 3. Demo repo
demo = next((r for r in repos if r["is_demo"]), None)
if not demo:
    print("[WARN] No demo repo found, loading it...")
    # Try loading demo
    req = urllib.request.Request(f"{BASE}/api/repositories/demo", method="POST")
    r = urllib.request.urlopen(req)
    demo = json.loads(r.read())
    print(f"[OK] Demo loaded: {demo['name']}")

demo_id = demo["id"]
print(f"[OK] Demo repo: {demo_id} ({demo['total_files']} files)")

# 4. Get graph
graph = get(f"/api/repositories/{demo_id}/graph")
print(f"[OK] Graph: {graph['total_files']} nodes, {graph['total_edges']} edges")

# 5. Find AuthService
auth = next((n for n in graph["nodes"] if "AuthService" in n["label"] and not n["is_test"]), None)
if not auth:
    print("[FAIL] AuthService not found in graph nodes")
    sys.exit(1)
print(f"[OK] AuthService: {auth['id']}")

# 6. Impact analysis
impact = post(f"/api/repositories/{demo_id}/impact", {"file_id": auth["id"]})
print(f"[OK] Impact: direct={len(impact['directly_affected'])}, indirect={len(impact['indirectly_affected'])}, tests={len(impact['related_tests'])}")
print(f"     Risk: {impact['risk_level']} (score={impact['risk_score']})")
for f in impact["directly_affected"]:
    print(f"     -> DIRECT: {f['name']}")

# 7. Insights
insights = get(f"/api/repositories/{demo_id}/insights")
print(f"[OK] Insights: {insights['total_issues']} issues ({insights['critical_count']} critical, {insights['warning_count']} warnings)")
for i in insights["insights"][:3]:
    print(f"     [{i['severity']}] {i['title']}")

# 8. Test recommendations
recs = get(f"/api/repositories/{demo_id}/tests/recommendations?file_id={auth['id']}")
print(f"[OK] Test recommendations: {len(recs['recommendations'])}")

# 9. Report
report = get(f"/api/repositories/{demo_id}/report?file_id={auth['id']}")
print(f"[OK] Report generated at: {report['generated_at']}")

print("\n[PASS] All verification checks passed!")
