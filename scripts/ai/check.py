"""Agent rehberi, skiller ve dokümanların kodla uyumunu denetler.

Kullanım (depo kökünden): npm run ai:check
HATA varsa çıkış kodu 1 olur. UYARI çıkış kodunu değiştirmez.
"""
from __future__ import annotations

import os
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKILLS = ROOT / ".agents" / "skills"
CHANGELOG = ROOT / "docs/ai/99-ai-changelog.md"
AGENTS_MAX_BYTES = 12_000  # Codex toplam sınırı 32 KiB; her oturumda yüklendiği için küçük tutulur.
HISTORICAL = re.compile(r"FAZ2_|implementation-plan|99-ai-changelog|abonelik-sozlesme-|/qa/|ENVIRONMENT_SECRETS|rancher-|web-sitesi/(PLAN|README)")
EXTERNAL_SKILLS = {
    "vue-testing-best-practices", "vercel-react-best-practices",
    "frontend-design", "emil-design-eng", "improve-animations",
}
CODE_DIRS = ("backend/", "web_panels/src/", "web_panels_v2/src/", "web_panels_v2/arac/", "kiosk_edge/api-node/src/", "kiosk_edge/ui/src/", "web_site/src/")
CODE_EXT = {".py", ".js", ".mjs", ".ts", ".tsx", ".vue", ".svelte"}
REMOVED = re.compile(r"kaldır|artık yok|silindi", re.I)

errors: list[str] = []
warnings: list[str] = []


def git(*args: str) -> list[str]:
    out = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, check=True)
    return [x for x in out.stdout.decode("utf8").split("\0") if x]


def rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def check_skills() -> None:
    guide = (ROOT / "AGENTS.md").read_text(encoding="utf8")
    size = (ROOT / "AGENTS.md").stat().st_size
    if size > AGENTS_MAX_BYTES:
        errors.append(f"AGENTS.md {size} bayt; sınır {AGENTS_MAX_BYTES}. Ayrıntıyı ilgili skille taşıyın.")
    for folder in sorted(p for p in SKILLS.iterdir() if p.is_dir()):
        skill = folder / "SKILL.md"
        if not skill.is_file():
            errors.append(f"{rel(folder)}: SKILL.md yok")
            continue
        header = re.match(r"---\n(.*?)\n---\n", skill.read_text(encoding="utf8"), re.S)
        fields = dict(re.findall(r"^(\w[\w-]*):[ \t]*(.*)$", header.group(1), re.M)) if header else {}
        name, description = fields.get("name", ""), fields.get("description", "")
        if name != folder.name or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name) or len(name) > 64:
            errors.append(f"{rel(skill)}: name '{name}' klasör adıyla aynı ve geçerli olmalı")
        if not 1 <= len(description) <= 1024:
            errors.append(f"{rel(skill)}: description 1-1024 karakter olmalı")
        if f"`{folder.name}`" not in guide:
            errors.append(f"AGENTS.md tablosunda yok: {folder.name}")
    for other in (".github/skills", ".claude/skills", ".codex/skills", ".github/copilot-instructions.md", "AGENTS.override.md"):
        if (ROOT / other).exists():
            errors.append(f"{other}: ikinci talimat kaynağı. İçeriği AGENTS.md veya .agents/skills içine taşıyın.")


def documents() -> list[Path]:
    docs = [ROOT / "AGENTS.md", *(ROOT / "docs").rglob("*.md")]
    docs += [p for p in SKILLS.rglob("*.md") if p.relative_to(SKILLS).parts[0] not in EXTERNAL_SKILLS]
    return [d for d in docs if not HISTORICAL.search("/" + rel(d))]


def check_paths(docs: list[Path], files: list[str]) -> None:
    by_name = defaultdict(list)
    for f in files:
        by_name[f.rsplit("/", 1)[-1]].append("/" + f)
    ext = r"(?:py|js|mjs|ts|tsx|vue|svelte|md|sql|sh|css)"
    for doc in docs:
        for no, line in enumerate(doc.read_text(encoding="utf8").splitlines(), 1):
            for target in re.findall(r"\]\((?!https?:|#|mailto:)([^)#\s]+)", line):
                if not (doc.parent / target).exists():
                    errors.append(f"{rel(doc)}:{no}: kırık bağlantı {target}")
            if REMOVED.search(line):
                continue
            for ref in re.findall(r"`([\w./\[\]()-]+\." + ext + r")`", line):
                name = ref.rsplit("/", 1)[-1]
                if ref in {"Node.js", "Next.js"} or ref.startswith("/") or name.startswith("."):
                    continue
                tail = "/" + ref.removeprefix("./")
                if not any(f.endswith(tail) for f in by_name[name]):
                    errors.append(f"{rel(doc)}:{no}: dosya bulunamadı {ref}")


def django_routes() -> list[str]:
    sys.path.insert(0, str(ROOT / "backend"))
    os.environ["DJANGO_SETTINGS_MODULE"] = "core_api.test_settings"
    os.chdir(ROOT / "backend")
    import django
    from django.urls import get_resolver

    django.setup()

    def walk(patterns, prefix=""):
        for p in patterns:
            current = prefix + str(p.pattern)
            if hasattr(p, "url_patterns"):
                yield from walk(p.url_patterns, current)
            else:
                yield current

    return list(walk(get_resolver().url_patterns))


def check_endpoints(docs: list[Path]) -> None:
    routes = django_routes()
    for f in (ROOT / "kiosk_edge/api-node/src").glob("*.js"):
        routes += re.findall(r"\.(?:get|post|put|patch|delete)\(\s*['\"`](/[^'\"`]+)", f.read_text(encoding="utf8"))
    app = ROOT / "web_site/src/app"
    routes += ["/" + f.parent.relative_to(app).as_posix() for f in app.rglob("route.ts")]

    known = set()
    for r in routes:
        r = re.sub(r"<path:\w+>", "{*}", r)
        r = re.sub(r"\(\?P<\w+>[^)]*\)|<[^>]+>|:\w+|\[[^\]]+\]", "{}", r)
        known.add(tuple(re.sub(r"[\^$\\?]", "", r).strip("/").split("/")))

    def matches(doc: tuple[str, ...], route: tuple[str, ...]) -> bool:
        for i, part in enumerate(doc):
            if i >= len(route):
                return False
            if route[i] == "{*}":
                return True
            variable = part == "{}" or part.isdigit()
            if part != route[i] and not (route[i] == "{}" and variable):
                return False
        return True

    for doc in docs:
        seen = set()
        for no, line in enumerate(doc.read_text(encoding="utf8").splitlines(), 1):
            if REMOVED.search(line):
                continue
            for raw in re.findall(r"(?<![\w/.])/api/[\w\-/{}<>:.]+", line):
                if "..." in raw:
                    continue
                path = re.sub(r"\{[^}]*\}|<[^>]*>|:\w+", "{}", raw).rstrip(":.")
                parts = tuple(path.strip("/").split("/"))
                if parts in seen or any(matches(parts, r) for r in known):
                    continue
                seen.add(parts)
                errors.append(f"{rel(doc)}:{no}: kodda olmayan adres {raw}")


def check_freshness() -> None:
    entries = git("status", "--porcelain", "-z", "--untracked-files=all", "--no-renames")
    changed = [ROOT / e[3:] for e in entries]
    stamp = CHANGELOG.stat().st_mtime
    newer = [
        rel(p) for p in changed
        if p.is_file() and p.suffix in CODE_EXT and rel(p).startswith(CODE_DIRS)
        and not re.search(r"/tests?/|__tests__|\.test\.|/_tmp", rel(p)) and p.stat().st_mtime > stamp
    ]
    if newer:
        warnings.append("Changelog bu dosyalardan eski: " + ", ".join(newer[:8]) + (" ..." if len(newer) > 8 else ""))


def check_panel_v2() -> None:
    """Yeni panelin tek tip tasarım kuralı ve eski panelden alınan kopyaları."""
    panel = ROOT / "web_panels_v2"
    if not (panel / "node_modules").is_dir():
        warnings.append("Yeni panel tasarımı denetlenemedi. Önce: npm --prefix web_panels_v2 ci")
        return

    def node(script: str) -> list[str]:
        out = subprocess.run(["node", f"arac/{script}"], cwd=panel, capture_output=True)
        lines = out.stdout.decode("utf8").splitlines()
        if not lines:
            errors.append(f"web_panels_v2/arac/{script} çalışmadı: {out.stderr.decode('utf8', 'replace')[-300:]}")
        return lines

    errors.extend(f"web_panels_v2/{x[4:].strip()}" for x in node("denetle.mjs") if x.startswith("HATA"))
    stale = [x[7:].strip() for x in node("esle.mjs") if x.startswith("DEGISTI")]
    if stale:
        warnings.append("Eski panelde değişen, yeni panelde eski kalan kopyalar: " + ", ".join(stale) + ". Çözüm: npm --prefix web_panels_v2 run esle -- al")


def main() -> int:
    sys.stdout.reconfigure(encoding="utf8")
    files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    files = [f for f in files if "/.next" not in f and (ROOT / f).is_file()]
    docs = documents()
    check_skills()
    check_paths(docs, files)
    check_freshness()
    check_panel_v2()
    check_endpoints(docs)
    for item in errors:
        print("HATA ", item)
    for item in warnings:
        print("UYARI", item)
    print(f"{len(docs)} doküman denetlendi: {len(errors)} hata, {len(warnings)} uyarı")
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
