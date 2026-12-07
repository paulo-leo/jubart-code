"""Analyze source text passed through stdin. Never import or run it."""
import ast
import json
import sys
from collections import Counter

LIMIT = 300000
LANGUAGES = {"py": "Python", "js": "JavaScript", "mjs": "JavaScript", "cjs": "JavaScript", "jsx": "JavaScript/JSX", "ts": "TypeScript", "tsx": "TypeScript/TSX", "php": "PHP", "rb": "Ruby", "go": "Go", "rs": "Rust", "java": "Java", "kt": "Kotlin", "cs": "C#", "c": "C", "cpp": "C++", "h": "C/C++ header", "html": "HTML", "css": "CSS", "scss": "SCSS", "vue": "Vue", "svelte": "Svelte", "json": "JSON"}

def analyze(row):
    name, source = row["path"], row["content"]
    extension = name.rsplit(".", 1)[-1].lower()
    language = LANGUAGES.get(extension, "Text")
    result = {
        "path": name, "language": language,
        "lines": len(source.splitlines()),
        "nonBlankLines": sum(bool(line.strip()) for line in source.splitlines()),
        "bytes": len(source.encode("utf-8")),
        "analysis": "text_metrics",
    }
    if language == "Python":
        result["analysis"] = "python_ast"
        try:
            tree = ast.parse(source, filename="<source>", mode="exec")
            result["syntax"] = "valid"
            result["functions"] = sum(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) for n in ast.walk(tree))
            result["classes"] = sum(isinstance(n, ast.ClassDef) for n in ast.walk(tree))
            result["imports"] = sum(isinstance(n, (ast.Import, ast.ImportFrom)) for n in ast.walk(tree))
        except (SyntaxError, ValueError, RecursionError) as error:
            # No source excerpts, tracebacks, file-system paths or credentials.
            result["syntax"] = "invalid"
            result["line"] = getattr(error, "lineno", None)
            result["column"] = getattr(error, "offset", None)
            result["diagnostic"] = "Python syntax or parsing limit"
    elif language == "JSON":
        result["analysis"] = "json_parser"
        try:
            json.loads(source)
            result["syntax"] = "valid"
        except (ValueError, RecursionError) as error:
            result["syntax"] = "invalid"
            result["line"] = getattr(error, "lineno", None)
            result["column"] = getattr(error, "colno", None)
            result["diagnostic"] = "Invalid JSON or parsing limit"
    else:
        result["syntax"] = "not_verified"
    return result

def main():
    raw = sys.stdin.buffer.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("input limit")
    payload = json.loads(raw.decode("utf-8"))
    files = payload.get("files")
    if not isinstance(files, list) or len(files) > 24:
        raise ValueError("invalid files")
    results = []
    for row in files:
        if not isinstance(row, dict) or set(row) != {"path", "content"}:
            raise ValueError("invalid row")
        if not isinstance(row["path"], str) or len(row["path"]) > 400 or not isinstance(row["content"], str) or len(row["content"].encode("utf-8")) > 32768:
            raise ValueError("invalid text")
        results.append(analyze(row))
    langs = Counter(row["language"] for row in results)
    print(json.dumps({"version": 1, "files": results, "totals": {
        "files": len(results), "lines": sum(r["lines"] for r in results),
        "nonBlankLines": sum(r["nonBlankLines"] for r in results),
        "languages": dict(langs),
        "syntaxErrors": sum(r.get("syntax") == "invalid" for r in results),
        "syntaxNotVerified": sum(r.get("syntax") == "not_verified" for r in results),
    }}, ensure_ascii=False, separators=(",", ":")))

if __name__ == "__main__":
    try:
        main()
    except (ValueError, TypeError, KeyError, RecursionError, UnicodeError):
        print('{"error":"Invalid or oversized analysis input"}')
        sys.exit(2)
