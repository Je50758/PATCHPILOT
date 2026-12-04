"""
Repository scanner: extracts files, parses imports, classifies modules.
Supports .ts, .tsx, .js, .jsx, .py files.
Never executes uploaded code.
"""
from __future__ import annotations

import ast
import json
import os
import re
import zipfile
import io
import logging
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

from ..models.schemas import FileInfo, FileType, ModuleCategory

logger = logging.getLogger(__name__)

# Directories to always exclude
EXCLUDED_DIRS: Set[str] = {
    "node_modules", ".git", "dist", "build", ".venv", "__pycache__",
    "vendor", "coverage", ".next", ".nuxt", "out", ".cache", "tmp",
    ".idea", ".vscode",
}

MAX_FILE_SIZE = 2 * 1024 * 1024   # 2 MB per file
MAX_FILE_COUNT = 2000
MAX_ARCHIVE_SIZE = 100 * 1024 * 1024  # 100 MB


# ---- TypeScript/JavaScript import extraction (regex-based, safe) ----

TS_IMPORT_RE = re.compile(
    r"""(?:^|\n)\s*(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+|)['"]([^'"]+)['"]""",
    re.MULTILINE,
)
TS_DYNAMIC_IMPORT_RE = re.compile(r"""import\s*\(\s*['"]([^'"]+)['"]\s*\)""")
TS_REQUIRE_RE = re.compile(r"""require\s*\(\s*['"]([^'"]+)['"]\s*\)""")
TS_EXPORT_DECL_RE = re.compile(
    r"""export\s+(?:default\s+)?(?:class|function|const|let|var|interface|type|enum)\s+(\w+)""",
    re.MULTILINE,
)
TS_EXPORT_DEFAULT_RE = re.compile(r"""export\s+default\s+(\w+)""", re.MULTILINE)


def extract_ts_imports(source: str) -> List[str]:
    found: List[str] = []
    for m in TS_IMPORT_RE.finditer(source):
        found.append(m.group(1))
    for m in TS_DYNAMIC_IMPORT_RE.finditer(source):
        found.append(m.group(1))
    for m in TS_REQUIRE_RE.finditer(source):
        found.append(m.group(1))
    return list(dict.fromkeys(found))  # deduplicate, preserve order


def extract_ts_exports(source: str) -> List[str]:
    found: List[str] = []
    for m in TS_EXPORT_DECL_RE.finditer(source):
        found.append(m.group(1))
    for m in TS_EXPORT_DEFAULT_RE.finditer(source):
        s = m.group(1)
        if s not in found:
            found.append(s)
    return found


# ---- Python import extraction (AST-based, never executes code) ----

def extract_py_imports(source: str) -> List[str]:
    """Extract import paths from Python source using AST (read-only)."""
    imports: List[str] = []
    try:
        tree = ast.parse(source, mode="exec")
    except SyntaxError:
        return imports
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(alias.name)
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                prefix = "." * (node.level or 0)
                imports.append(prefix + node.module)
            elif node.level:
                imports.append("." * node.level)
    return list(dict.fromkeys(imports))


def extract_py_exports(source: str) -> List[str]:
    """Extract top-level class and function names as exports."""
    exports: List[str] = []
    try:
        tree = ast.parse(source, mode="exec")
    except SyntaxError:
        return exports
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            exports.append(node.name)
    # Respect __all__ if present
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "__all__":
                    if isinstance(node.value, ast.List):
                        for elt in node.value.elts:
                            if isinstance(elt, ast.Constant) and isinstance(elt.value, str):
                                if elt.value not in exports:
                                    exports.append(elt.value)
    return exports


# ---- File type and category classification ----

EXTENSION_TO_TYPE: Dict[str, FileType] = {
    ".ts": FileType.typescript,
    ".tsx": FileType.tsx,
    ".js": FileType.javascript,
    ".jsx": FileType.jsx,
    ".py": FileType.python,
}

TEST_PATTERNS = re.compile(
    r"(\.test\.|\.spec\.|_test\.|test_|spec_|__tests?__)",
    re.IGNORECASE,
)
COMPONENT_PATTERNS = re.compile(r"(component|page|view|screen|widget|card|modal|dialog|form|button|input|table|list|panel)", re.IGNORECASE)
SERVICE_PATTERNS = re.compile(r"(service|provider|manager|handler|processor)", re.IGNORECASE)
HOOK_PATTERNS = re.compile(r"^use[A-Z]|/hooks?/", re.IGNORECASE)
API_PATTERNS = re.compile(r"(client|endpoint|route|router|api|request|fetcher|graphql)", re.IGNORECASE)
UTILITY_PATTERNS = re.compile(r"(util|helper|format|parse|transform|convert|config|constant|common|shared|lib|tool)", re.IGNORECASE)
MODEL_PATTERNS = re.compile(r"(model|schema|type|interface|entity|dto|struct)", re.IGNORECASE)
REPO_PATTERNS = re.compile(r"(repository|repo|store|dao|storage)", re.IGNORECASE)
CONTROLLER_PATTERNS = re.compile(r"(controller|handler|middleware|resolver|dispatcher)", re.IGNORECASE)
DATA_PATTERNS = re.compile(r"(database|db|migration|seed|fixture|data)", re.IGNORECASE)
ENTRY_FILES = {"main.ts", "main.tsx", "main.js", "index.ts", "index.tsx", "app.ts", "app.tsx", "app.js", "main.py", "run.py", "server.py"}


def classify_category(name: str, path: str) -> ModuleCategory:
    lower_name = name.lower()
    lower_path = path.lower()
    combined = lower_name + " " + lower_path

    if TEST_PATTERNS.search(combined):
        return ModuleCategory.test
    if lower_name in ENTRY_FILES:
        return ModuleCategory.entry
    if HOOK_PATTERNS.search(combined):
        return ModuleCategory.hook
    if COMPONENT_PATTERNS.search(combined):
        return ModuleCategory.component
    if CONTROLLER_PATTERNS.search(combined):
        return ModuleCategory.controller
    if REPO_PATTERNS.search(combined):
        return ModuleCategory.repository
    if SERVICE_PATTERNS.search(combined):
        return ModuleCategory.service
    if API_PATTERNS.search(combined):
        return ModuleCategory.api
    if DATA_PATTERNS.search(combined):
        return ModuleCategory.data
    if MODEL_PATTERNS.search(combined):
        return ModuleCategory.model
    if UTILITY_PATTERNS.search(combined):
        return ModuleCategory.utility
    return ModuleCategory.unknown


# ---- TypeScript path alias resolution ----

def load_ts_path_aliases(
    raw_sources: Dict[str, str],
) -> Dict[str, str]:
    """
    Read tsconfig.json from the scanned source map and return a mapping of
    alias prefix -> resolved prefix relative to the repo root.

    For example, {"@/*": ["src/*"]} in compilerOptions.paths with
    baseUrl "." produces {"@/": "src/"}.

    Returns an empty dict if tsconfig.json is absent, invalid JSON, or has
    no usable path mappings.  Never raises.
    """
    aliases: Dict[str, str] = {}
    tsconfig_content: Optional[str] = None

    # Accept tsconfig.json at any depth; prefer the shallowest one
    candidates = sorted(
        (p for p in raw_sources if Path(p).name == "tsconfig.json"),
        key=lambda p: p.count("/"),
    )
    if not candidates:
        return aliases

    tsconfig_content = raw_sources[candidates[0]]
    tsconfig_dir = str(Path(candidates[0]).parent).replace("\\", "/")
    if tsconfig_dir == ".":
        tsconfig_dir = ""

    try:
        config = json.loads(tsconfig_content)
    except (json.JSONDecodeError, ValueError):
        logger.warning("tsconfig.json is not valid JSON — skipping alias resolution")
        return aliases

    compiler_options = config.get("compilerOptions", {})
    if not isinstance(compiler_options, dict):
        return aliases

    base_url = compiler_options.get("baseUrl", ".")
    if not isinstance(base_url, str):
        base_url = "."

    # Resolve baseUrl relative to tsconfig location
    if tsconfig_dir:
        base_prefix = tsconfig_dir.rstrip("/") + "/" + base_url.strip("./")
    else:
        base_prefix = base_url.strip("./")
    # Normalize: remove trailing slash, then add one
    base_prefix = base_prefix.strip("/")
    if base_prefix:
        base_prefix = base_prefix + "/"
    # base_prefix is e.g. "src/" or "" when baseUrl points to repo root

    paths = compiler_options.get("paths", {})
    if not isinstance(paths, dict):
        return aliases

    for alias_pattern, targets in paths.items():
        if not isinstance(alias_pattern, str):
            continue
        if not isinstance(targets, list) or not targets:
            continue
        first_target = targets[0]
        if not isinstance(first_target, str):
            continue

        # Strip the glob wildcard suffix (*) to get the prefix
        alias_prefix = alias_pattern.rstrip("*")  # e.g. "@/" from "@/*"
        target_prefix = first_target.rstrip("*")   # e.g. "src/" from "src/*"

        # Resolve target relative to baseUrl
        if not Path(target_prefix).is_absolute():
            resolved_target = (base_prefix + target_prefix).replace("//", "/")
        else:
            resolved_target = target_prefix

        # Normalise separators
        alias_prefix = alias_prefix.replace("\\", "/")
        resolved_target = resolved_target.replace("\\", "/")

        if alias_prefix:
            aliases[alias_prefix] = resolved_target

    return aliases


def load_ts_path_aliases_from_file(tsconfig_path: str) -> Dict[str, str]:
    """
    Read tsconfig.json from a filesystem path and return alias mappings.
    Used by scan_directory().  Never raises.
    """
    aliases: Dict[str, str] = {}
    try:
        with open(tsconfig_path, encoding="utf-8", errors="replace") as fh:
            content = fh.read()
    except OSError:
        return aliases

    tsconfig_dir = str(Path(tsconfig_path).parent).replace("\\", "/")

    try:
        config = json.loads(content)
    except (json.JSONDecodeError, ValueError):
        logger.warning("tsconfig.json is not valid JSON — skipping alias resolution")
        return aliases

    compiler_options = config.get("compilerOptions", {})
    if not isinstance(compiler_options, dict):
        return aliases

    base_url = compiler_options.get("baseUrl", ".")
    if not isinstance(base_url, str):
        base_url = "."

    if tsconfig_dir:
        base_prefix = tsconfig_dir.rstrip("/") + "/" + base_url.strip("./")
    else:
        base_prefix = base_url.strip("./")
    base_prefix = base_prefix.strip("/")
    if base_prefix:
        base_prefix = base_prefix + "/"

    paths = compiler_options.get("paths", {})
    if not isinstance(paths, dict):
        return aliases

    for alias_pattern, targets in paths.items():
        if not isinstance(alias_pattern, str):
            continue
        if not isinstance(targets, list) or not targets:
            continue
        first_target = targets[0]
        if not isinstance(first_target, str):
            continue

        alias_prefix = alias_pattern.rstrip("*")
        target_prefix = first_target.rstrip("*")

        if not Path(target_prefix).is_absolute():
            resolved_target = (base_prefix + target_prefix).replace("//", "/")
        else:
            resolved_target = target_prefix

        alias_prefix = alias_prefix.replace("\\", "/")
        resolved_target = resolved_target.replace("\\", "/")

        if alias_prefix:
            aliases[alias_prefix] = resolved_target

    return aliases


# ---- Relative import resolver ----

def _normalize_posix_path(path_str: str) -> str:
    """
    Normalize a POSIX-style path, resolving . and .. segments without
    filesystem access.
    """
    parts = path_str.split("/")
    result: List[str] = []
    for part in parts:
        if part == "..":
            if result and result[-1] != "..":
                result.pop()
            else:
                result.append(part)
        elif part == "." or part == "":
            pass
        else:
            result.append(part)
    return "/".join(result)


def resolve_import(
    import_path: str,
    source_file_path: str,
    all_file_paths: Set[str],
    aliases: Optional[Dict[str, str]] = None,
) -> Optional[str]:
    """
    Resolve an import string to an absolute repo-relative file path.

    Handles:
    - Relative imports starting with "." (unchanged behaviour)
    - TypeScript path alias imports (e.g. "@/components/Foo") when ``aliases``
      is provided.
    - Python absolute imports (e.g. "mypackage.module" -> "mypackage/module.py")

    Returns None if the import is an external package or cannot be resolved.
    """
    # Build a set for O(1) lookup with normalised separators
    all_paths_norm: Set[str] = {fp.replace("\\", "/") for fp in all_file_paths}
    # Map normalised path -> original path in all_file_paths
    norm_to_orig: Dict[str, str] = {fp.replace("\\", "/"): fp for fp in all_file_paths}

    extensions = [".ts", ".tsx", ".js", ".jsx", ".py", ""]
    index_names = ["index.ts", "index.tsx", "index.js", "index.jsx", "__init__.py"]

    def _try_path(candidate_base_norm: str) -> Optional[str]:
        """Try candidate path with extensions and index fallbacks."""
        for ext in extensions:
            full = candidate_base_norm + ext
            if full in all_paths_norm:
                return norm_to_orig[full]
        for idx in index_names:
            full = candidate_base_norm.rstrip("/") + "/" + idx
            if full in all_paths_norm:
                return norm_to_orig[full]
        return None

    # --- Relative import ---
    if import_path.startswith("."):
        source_dir = str(Path(source_file_path.replace("\\", "/")).parent).replace("\\", "/")
        
        # Detect format: TypeScript uses "./path" or "../path" (slash after dots)
        # Python uses ".module" or "..utils" or "...pkg.sub" (no slash after dots)
        is_ts_style = "/" in import_path
        
        if is_ts_style:
            # TypeScript-style: "./module" or "../utils/Validation"
            candidate_raw = source_dir + "/" + import_path
            candidate_norm = _normalize_posix_path(candidate_raw)
        else:
            # Python-style: ".module", "..utils", "...common.base"
            # Count leading dots
            dot_count = 0
            for char in import_path:
                if char == ".":
                    dot_count += 1
                else:
                    break
            
            # Extract the module path after dots (dots in module name -> slashes)
            module_part = import_path[dot_count:].replace(".", "/")
            
            # First dot = current directory; each additional dot = one level up
            parent_levels = max(0, dot_count - 1)
            parts = source_dir.split("/")
            for _ in range(parent_levels):
                if parts:
                    parts.pop()
            base_dir = "/".join(parts) if parts else ""
            
            if module_part:
                candidate_raw = base_dir + "/" + module_part if base_dir else module_part
            else:
                # bare dots only (e.g., "." means current package)
                candidate_raw = base_dir
            
            candidate_norm = _normalize_posix_path(candidate_raw)
        
        return _try_path(candidate_norm)

    # --- Alias import ---
    if aliases:
        for alias_prefix, target_prefix in aliases.items():
            if import_path.startswith(alias_prefix):
                remainder = import_path[len(alias_prefix):]
                candidate_raw = target_prefix.rstrip("/") + "/" + remainder
                candidate_norm = _normalize_posix_path(candidate_raw)
                result = _try_path(candidate_norm)
                if result is not None:
                    return result

    # --- Python absolute import ---
    # Try converting dotted path to file path (e.g., "mypackage.module" -> "mypackage/module.py")
    # Also try bare package names (e.g., "mypackage" -> "mypackage/__init__.py")
    if not import_path.startswith("/"):
        # Only try if it looks like a local module (letters/digits/dots/underscores)
        if import_path.replace(".", "").replace("_", "").isalnum():
            candidate_path = import_path.replace(".", "/")
            candidate_norm = _normalize_posix_path(candidate_path)
            result = _try_path(candidate_norm)
            if result is not None:
                return result

    # External package — not a local file
    return None


# ---- ZIP scanner ----

def scan_zip_archive(zip_bytes: bytes) -> Dict[str, FileInfo]:
    """
    Scan a ZIP archive and return a mapping of file_id -> FileInfo.
    Security: validates paths, enforces size limits, never executes code.
    """
    if len(zip_bytes) > MAX_ARCHIVE_SIZE:
        raise ValueError(f"Archive exceeds maximum size of {MAX_ARCHIVE_SIZE // (1024*1024)} MB")

    file_infos: Dict[str, FileInfo] = {}
    raw_sources: Dict[str, str] = {}

    try:
        with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
            # Collect the entries we can actually analyse first. The file-count
            # limit applies to source files only: a normal repo zip carries
            # thousands of node_modules/.git/build entries that we skip anyway,
            # and counting them rejected valid uploads.
            candidates: List[zipfile.ZipInfo] = []
            tsconfig_entries: List[zipfile.ZipInfo] = []
            for entry in zf.infolist():
                if entry.is_dir():
                    continue

                # Security: reject absolute paths or path traversal
                entry_path = entry.filename
                if entry_path.startswith("/") or ".." in entry_path.split("/"):
                    logger.warning(f"Skipping suspicious path: {entry_path}")
                    continue

                path = Path(entry_path)
                parts = path.parts

                # Skip excluded directories
                if any(part in EXCLUDED_DIRS for part in parts):
                    continue

                # Collect tsconfig.json separately (not a source file, but needed for aliases)
                if path.name == "tsconfig.json":
                    tsconfig_entries.append(entry)
                    continue

                # Only process known source files
                suffix = path.suffix.lower()
                if suffix not in EXTENSION_TO_TYPE:
                    continue

                if entry.file_size > MAX_FILE_SIZE:
                    logger.warning(f"Skipping oversized file: {entry_path}")
                    continue

                candidates.append(entry)

            if len(candidates) > MAX_FILE_COUNT:
                raise ValueError(
                    f"Archive has {len(candidates)} analysable source files, "
                    f"more than the limit of {MAX_FILE_COUNT}. "
                    "Zip the project without node_modules, .git or build output."
                )

            # Read tsconfig files for alias resolution
            for entry in tsconfig_entries:
                try:
                    raw = zf.read(entry.filename)
                    raw_sources[entry.filename] = raw.decode("utf-8", errors="replace")
                except Exception as e:
                    logger.warning(f"Cannot read {entry.filename}: {e}")

            for entry in candidates:
                entry_path = entry.filename
                try:
                    raw = zf.read(entry.filename)
                    source = raw.decode("utf-8", errors="replace")
                except Exception as e:
                    logger.warning(f"Cannot read {entry_path}: {e}")
                    continue

                raw_sources[entry_path] = source

    except zipfile.BadZipFile as e:
        raise ValueError(f"Invalid ZIP archive: {e}")

    # Load TypeScript path aliases from tsconfig.json if present
    aliases = load_ts_path_aliases(raw_sources)

    # Build the set of actual source file paths (exclude tsconfig.json entries)
    all_paths = {
        p for p in raw_sources
        if Path(p).suffix.lower() in EXTENSION_TO_TYPE
    }

    for file_path, source in raw_sources.items():
        path = Path(file_path)
        suffix = path.suffix.lower()
        if suffix not in EXTENSION_TO_TYPE:
            # Skip tsconfig.json and other non-source files
            continue

        name = path.name
        file_type = EXTENSION_TO_TYPE.get(suffix, FileType.unknown)

        # Extract imports and exports based on file type
        if file_type == FileType.python:
            raw_imports = extract_py_imports(source)
            exports = extract_py_exports(source)
        else:
            raw_imports = extract_ts_imports(source)
            exports = extract_ts_exports(source)

        # Resolve imports to actual file paths
        resolved_imports: List[str] = []
        for imp in raw_imports:
            if imp.startswith("."):
                resolved = resolve_import(imp, file_path, all_paths)
                if resolved:
                    resolved_imports.append(resolved)
                # else: skip unresolved
            elif aliases:
                # Attempt alias resolution
                resolved = resolve_import(imp, file_path, all_paths, aliases)
                if resolved:
                    resolved_imports.append(resolved)
            # else: skip external packages

        category = classify_category(name, file_path)
        is_test = category == ModuleCategory.test

        file_id = file_path.replace("\\", "/")
        lines = source.count("\n") + 1

        file_infos[file_id] = FileInfo(
            id=file_id,
            name=name,
            path=file_id,
            file_type=file_type,
            category=category,
            imports=resolved_imports,
            exports=exports,
            is_test=is_test,
            size_bytes=len(source.encode("utf-8")),
            line_count=lines,
        )

    return file_infos


def scan_directory(directory: str) -> Dict[str, FileInfo]:
    """
    Scan a local directory (used for demo repo loading only).
    Security: never executes scanned files.
    """
    file_infos: Dict[str, FileInfo] = {}
    raw_sources: Dict[str, str] = {}
    base = Path(directory).resolve()

    # Load TypeScript path aliases from the shallowest tsconfig.json if present
    aliases: Dict[str, str] = {}
    for root, dirs, files in os.walk(base):
        dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]
        if "tsconfig.json" in files:
            tsconfig_path = str(Path(root) / "tsconfig.json")
            aliases = load_ts_path_aliases_from_file(tsconfig_path)
            break  # use the first (shallowest) tsconfig.json

    for root, dirs, files in os.walk(base):
        # In-place filter excluded dirs
        dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]

        for fname in files:
            full_path = Path(root) / fname
            suffix = full_path.suffix.lower()
            if suffix not in EXTENSION_TO_TYPE:
                continue

            rel_path = str(full_path.relative_to(base)).replace("\\", "/")

            try:
                content = full_path.read_text(encoding="utf-8", errors="replace")
            except Exception as e:
                logger.warning(f"Cannot read {full_path}: {e}")
                continue

            if len(content) > MAX_FILE_SIZE:
                logger.warning(f"Skipping oversized file: {rel_path}")
                continue

            raw_sources[rel_path] = content

    all_paths = set(raw_sources.keys())

    for rel_path, source in raw_sources.items():
        path = Path(rel_path)
        name = path.name
        suffix = path.suffix.lower()
        file_type = EXTENSION_TO_TYPE.get(suffix, FileType.unknown)

        if file_type == FileType.python:
            raw_imports = extract_py_imports(source)
            exports = extract_py_exports(source)
        else:
            raw_imports = extract_ts_imports(source)
            exports = extract_ts_exports(source)

        resolved_imports: List[str] = []
        for imp in raw_imports:
            if imp.startswith("."):
                resolved = resolve_import(imp, rel_path, all_paths)
                if resolved:
                    resolved_imports.append(resolved)
            elif aliases:
                resolved = resolve_import(imp, rel_path, all_paths, aliases)
                if resolved:
                    resolved_imports.append(resolved)

        category = classify_category(name, rel_path)
        is_test = category == ModuleCategory.test
        lines = source.count("\n") + 1

        file_infos[rel_path] = FileInfo(
            id=rel_path,
            name=name,
            path=rel_path,
            file_type=file_type,
            category=category,
            imports=resolved_imports,
            exports=exports,
            is_test=is_test,
            size_bytes=len(source.encode("utf-8")),
            line_count=lines,
        )

    return file_infos
